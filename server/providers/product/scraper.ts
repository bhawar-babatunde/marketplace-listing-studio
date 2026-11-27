import { chromium, type Browser, type Page } from "playwright";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import {
  ProductProvider,
  ProductProviderResponse,
  ScrapedProductData,
  ScrapedReview,
  ScrapedQA,
} from "./types";
import {
  normalizeAmazonImageUrl,
  isIgnoredImageUrl,
  deduplicateStoredPhotos,
} from "../../utils/image-dedup";

// Mutex lock to strictly ensure no parallel scraping (one product at a time per scraping policy)
let isScrapingLocked = false;

// Marketplace to Amazon domain mapping
const MARKETPLACE_DOMAINS: Record<string, string> = {
  IN: "www.amazon.in",
  US: "www.amazon.com",
  UK: "www.amazon.co.uk",
  DE: "www.amazon.de",
  CA: "www.amazon.ca",
  FR: "www.amazon.fr",
  ES: "www.amazon.es",
  IT: "www.amazon.it",
  JP: "www.amazon.co.jp",
  AU: "www.amazon.com.au",
};

export class PlaywrightScraperProvider implements ProductProvider {
  name = "scraper";

  async fetch({
    identifier,
    marketplace = "IN",
    maxReviews,
    scrapeReviewsOnly = false,
  }: {
    identifier: string;
    marketplace?: string;
    maxReviews?: number;
    scrapeReviewsOnly?: boolean;
  }): Promise<ProductProviderResponse> {
    const cleanId = identifier.trim();
    if (!cleanId) {
      return {
        success: false,
        error: "Product identifier (ASIN or URL) is required",
      };
    }

    // Wait if another scrape is currently running (gentle single-task execution)
    while (isScrapingLocked) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    isScrapingLocked = true;

    try {
      // 1. Random 2-5 second delay before scraping (per scraping policy)
      const randomDelay = Math.floor(Math.random() * 3000) + 2000;
      await new Promise((resolve) => setTimeout(resolve, randomDelay));

      // 2. Resolve URL and ASIN
      const { url, asin, domain } = this.resolveUrl(cleanId, marketplace);

      const reviewLimit =
        maxReviews ||
        (process.env.MAX_REVIEWS_PER_PRODUCT
          ? parseInt(process.env.MAX_REVIEWS_PER_PRODUCT, 10)
          : 100);

      return await this.scrapeAmazonPage(url, asin, domain, marketplace, reviewLimit);
    } catch (err: any) {
      return {
        success: false,
        blocked: true,
        message: "Amazon blocked this request. Paste the details manually instead",
        error: err.message,
      };
    } finally {
      isScrapingLocked = false;
    }
  }

  private resolveUrl(
    identifier: string,
    marketplace: string
  ): { url: string; asin?: string; domain: string } {
    const defaultDomain = MARKETPLACE_DOMAINS[marketplace.toUpperCase()] || "www.amazon.in";
    const isUrl = identifier.startsWith("http://") || identifier.startsWith("https://");

    if (isUrl) {
      try {
        const parsed = new URL(identifier);
        const domain = parsed.hostname;
        const asinMatch = identifier.match(/(?:dp|gp\/product|\/d)\/([A-Z0-9]{10})/i);
        const asin = asinMatch ? asinMatch[1].toUpperCase() : undefined;
        return { url: identifier, asin, domain };
      } catch {
        return { url: identifier, domain: defaultDomain };
      }
    }

    // Treat as ASIN or SKU
    const asin = identifier.toUpperCase();
    return {
      url: `https://${defaultDomain}/dp/${asin}`,
      asin,
      domain: defaultDomain,
    };
  }

  private async scrapeAmazonPage(
    url: string,
    asin: string | undefined,
    domain: string,
    marketplace: string = "IN",
    maxReviews: number = 100
  ): Promise<ProductProviderResponse> {
    let browser: Browser | null = null;
    const partialData: Partial<ScrapedProductData> = {
      asin,
      marketplace,
      sourceType: "scraper",
    };

    try {
      browser = await chromium.launch({
        headless: true,
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-blink-features=AutomationControlled",
        ],
      });

      const context = await browser.newContext({
        userAgent:
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        viewport: { width: 1440, height: 900 },
        locale: marketplace === "IN" ? "en-IN" : "en-US",
        extraHTTPHeaders: {
          "Accept-Language": "en-US,en;q=0.9",
          Accept:
            "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        },
      });

      const page = await context.newPage();

      // Navigate to main product page
      const response = await page.goto(url, {
        waitUntil: "domcontentloaded",
        timeout: 28000,
      });

      const status = response?.status() || 200;
      if (status === 403 || status === 503) {
        return {
          success: false,
          blocked: true,
          message: "Amazon blocked this request. Paste the details manually instead",
          partialData,
        };
      }

      // Check for Bot / Captcha / Signin
      if (await this.isBotOrLoginWall(page)) {
        return {
          success: false,
          blocked: true,
          message: "Amazon blocked this request. Paste the details manually instead",
          partialData,
        };
      }

      await page.waitForTimeout(1000);

      // Extract Title
      let title = "";
      const titleEl = await page.$("#productTitle");
      if (titleEl) {
        title = (await titleEl.innerText())?.trim() || "";
      }

      if (!title) {
        return {
          success: false,
          blocked: true,
          message: "Amazon blocked this request. Paste the details manually instead",
          partialData,
        };
      }
      partialData.title = title;

      // Extract Brand
      let brand: string | undefined;
      const brandEl =
        (await page.$("#bylineInfo")) ||
        (await page.$(".po-brand .a-span9")) ||
        (await page.$("#brand"));
      if (brandEl) {
        const rawBrand = (await brandEl.innerText())?.trim() || "";
        brand = rawBrand.replace(/^(Brand:|Visit the|Store)\s*/i, "").trim();
        partialData.brand = brand;
      }

      // Extract Category
      let category: string | undefined;
      const breadcrumbs = await page.$$(
        "#wayfinding-breadcrumbs_container ul li a, .a-breadcrumb li a"
      );
      if (breadcrumbs.length > 0) {
        const catParts: string[] = [];
        for (const bc of breadcrumbs) {
          const txt = (await bc.innerText())?.trim();
          if (txt && !catParts.includes(txt)) {
            catParts.push(txt);
          }
        }
        if (catParts.length > 0) {
          category = catParts.join(" > ");
          partialData.category = category;
        }
      }

      // Extract Bullets
      const bullets: string[] = [];
      const bulletElements = await page.$$(
        "#feature-bullets ul li span.a-list-item, #featurebullets_feature_div ul li span.a-list-item"
      );
      for (const el of bulletElements) {
        const text = (await el.innerText())?.trim();
        if (text && text.length > 2 && !bullets.includes(text)) {
          bullets.push(text);
        }
      }
      partialData.bullets = bullets;

      // Extract Description
      let description: string | undefined;
      const descEl =
        (await page.$("#productDescription p")) ||
        (await page.$("#productDescription")) ||
        (await page.$("#aplus"));
      if (descEl) {
        description = (await descEl.innerText())?.trim();
        partialData.description = description;
      }

      // Extract Price
      let price: string | undefined;
      const priceEl =
        (await page.$(".a-price .a-offscreen")) ||
        (await page.$("#corePrice_feature_div .a-offscreen")) ||
        (await page.$("#priceblock_ourprice")) ||
        (await page.$("#priceblock_dealprice"));
      if (priceEl) {
        price = (await priceEl.innerText())?.trim();
        partialData.price = price;
      }

      // Extract Star Rating & Review Count
      let rating: number | undefined;
      const ratingEl =
        (await page.$("span[data-hook='rating-out-of-text']")) ||
        (await page.$("#acrPopover .a-icon-alt")) ||
        (await page.$("i[data-hook='average-star-rating'] span.a-icon-alt"));
      if (ratingEl) {
        const ratingText = (await ratingEl.innerText())?.trim();
        const rMatch = ratingText.match(/([0-9.]+)\s+out\s+of\s+5/i);
        if (rMatch) {
          rating = parseFloat(rMatch[1]);
          partialData.rating = rating;
        }
      }

      let reviewCount: number | undefined;
      const reviewCountEl = await page.$("#acrCustomerReviewText");
      if (reviewCountEl) {
        const rcText = (await reviewCountEl.innerText())?.trim();
        const numMatch = rcText.replace(/,/g, "").match(/\d+/);
        if (numMatch) {
          reviewCount = parseInt(numMatch[0], 10);
          partialData.reviewCount = reviewCount;
        }
      }

      // Extract Rating Breakdown Percentages
      const ratingBreakdown: Record<string, number> = {};
      const breakdownRows = await page.$$(
        "#histogramTable tr, table.a-histogram-table tr, #cm_cr_dp_d_ratingHistogram table tr"
      );
      for (const row of breakdownRows) {
        try {
          const rowText = (await row.innerText()) || "";
          // e.g. "5 star 72%" or "5 star 1,230 72%"
          const starMatch = rowText.match(/([1-5])\s*(?:star|Star)/i);
          const percentMatch = rowText.match(/(\d+)%/);
          if (starMatch && percentMatch) {
            ratingBreakdown[starMatch[1]] = parseInt(percentMatch[1], 10);
          }
        } catch {}
      }
      partialData.ratingBreakdown = ratingBreakdown;

      // Extract "Customers say" or review highlights
      let customersSay: string | undefined;
      const customersSayEl =
        (await page.$("div[data-hook='cr-insights-widget'] p span")) ||
        (await page.$("#cr-summarization-attributes")) ||
        (await page.$("div[data-hook='review-summary'] p")) ||
        (await page.$(".cr-lighthouse-terms"));
      if (customersSayEl) {
        customersSay = (await customersSayEl.innerText())?.trim();
        partialData.customersSay = customersSay;
      }

      // Extract Visible Questions & Answers
      const qaList: ScrapedQA[] = [];
      const qaBlocks = await page.$$(
        ".askTeaserQuestions > div, #askL1Answers > div, div[data-hook='ask-teaser-faq'] > div"
      );
      for (const block of qaBlocks.slice(0, 8)) {
        try {
          const qEl = (await block.$(".a-col-right a span, a.a-link-normal span")) || (await block.$("a"));
          const aEl = await block.$(".a-col-right span, .askAnswerContainer span");
          const question = (await qEl?.innerText())?.trim();
          const answer = (await aEl?.innerText())?.trim();
          if (question && answer && !qaList.some((item) => item.question === question)) {
            qaList.push({ question, answer });
          }
        } catch {}
      }
      partialData.qa = qaList;

      // Extract & Normalize Image URLs (embedded data first, fallback to img tags)
      const rawExtractedUrls = await this.extractImageUrls(page);
      const normalizedCandidateUrls: string[] = [];
      const seenCanonical = new Set<string>();

      for (const rawUrl of rawExtractedUrls) {
        if (!rawUrl || isIgnoredImageUrl(rawUrl)) continue;
        const canonical = normalizeAmazonImageUrl(rawUrl);
        if (!seenCanonical.has(canonical)) {
          seenCanonical.add(canonical);
          normalizedCandidateUrls.push(canonical);
        }
      }

      // Download candidate images into local uploads folder
      const downloadedTempPaths: string[] = [];
      const uploadsDir = path.join(process.cwd(), "data", "uploads", "products");
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }

      // Fetch candidates (main image first, gallery in order)
      for (let i = 0; i < normalizedCandidateUrls.length && i < 15; i++) {
        const imgUrl = normalizedCandidateUrls[i];
        let buffer: Buffer | null = null;

        // Try downloading canonical uncompressed URL
        try {
          const imgRes = await fetch(imgUrl, {
            headers: {
              "User-Agent":
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            },
          });
          if (imgRes.ok) {
            buffer = Buffer.from(await imgRes.arrayBuffer());
          }
        } catch {}

        // Fallback to high-res modified URL if uncompressed 404'd or failed
        if (!buffer && !imgUrl.includes("._AC_SL1500_.")) {
          try {
            const fallbackUrl = imgUrl.replace(/\.([a-zA-Z0-9]+)$/i, "._AC_SL1500_.$1");
            const imgRes = await fetch(fallbackUrl, {
              headers: {
                "User-Agent":
                  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
              },
            });
            if (imgRes.ok) {
              buffer = Buffer.from(await imgRes.arrayBuffer());
            }
          } catch {}
        }

        if (buffer) {
          const filename = `scraped_${Date.now()}_${i}_${crypto.randomBytes(4).toString("hex")}.jpg`;
          const destPath = path.join(uploadsDir, filename);
          fs.writeFileSync(destPath, buffer);
          downloadedTempPaths.push(`/uploads/products/${filename}`);
        }
      }

      // Content deduplication via SHA-256 + 8x8 average perceptual hash (rule 3, 4, 5)
      const dedupResult = await deduplicateStoredPhotos(downloadedTempPaths, {
        deleteFromDisk: true,
        minDimension: 500,
      });

      partialData.imageUrls = dedupResult.keptPhotos;
      partialData.localImagePaths = dedupResult.keptPhotos;
      partialData.imagesMessage = dedupResult.message;
      partialData.uniqueImagesCount = dedupResult.keptPhotos.length;

      // Extract Reviews Visible on Product Page
      const allReviews: ScrapedReview[] = [];
      const page1Reviews = await this.extractReviewsFromPage(page);
      for (const rev of page1Reviews) {
        if (!allReviews.some((existing) => existing.body === rev.body)) {
          allReviews.push(rev);
        }
      }

      // Check if more reviews are reachable publicly (without login)
      let loginWallHit = false;
      let loginWallMessage: string | undefined;

      if (allReviews.length < maxReviews && asin) {
        let currentPage = 1;
        while (allReviews.length < maxReviews && currentPage < 10) {
          currentPage++;
          // Random 2 to 5 second delay between page loads (per rule)
          const waitDelay = Math.floor(Math.random() * 3000) + 2000;
          await new Promise((resolve) => setTimeout(resolve, waitDelay));

          const reviewsPageUrl = `https://${domain}/product-reviews/${asin}?pageNumber=${currentPage}&sortBy=recent`;

          try {
            const resp = await page.goto(reviewsPageUrl, {
              waitUntil: "domcontentloaded",
              timeout: 20000,
            });

            // If login wall appears (redirected to /signin or #ap_email)
            const currentUrl = page.url();
            const hasLoginWall =
              currentUrl.includes("/signin") ||
              currentUrl.includes("/ap/signin") ||
              (await page.$("#ap_email")) !== null ||
              (await page.$("input[name='email']")) !== null;

            if (hasLoginWall) {
              loginWallHit = true;
              loginWallMessage = `Amazon only shows ${allReviews.length} reviews without signing in. Paste more reviews or upload a CSV.`;
              break;
            }

            // Check captcha
            const pageTitle = (await page.title()) || "";
            if (pageTitle.toLowerCase().includes("robot check") || (await page.$("#captchacharacters"))) {
              loginWallHit = true;
              loginWallMessage = `Amazon only shows ${allReviews.length} reviews without signing in. Paste more reviews or upload a CSV.`;
              break;
            }

            const nextReviews = await this.extractReviewsFromPage(page);
            if (nextReviews.length === 0) {
              break; // No more reviews found on this page
            }

            let newAdded = 0;
            for (const nr of nextReviews) {
              if (allReviews.length >= maxReviews) break;
              if (!allReviews.some((r) => r.body === nr.body)) {
                allReviews.push(nr);
                newAdded++;
              }
            }

            if (newAdded === 0) break;
          } catch {
            break;
          }
        }
      }

      const reviewsText = allReviews
        .map(
          (r) =>
            `[Rating: ${r.rating || 5}/5] ${r.title ? r.title + ": " : ""}${r.body}`
        )
        .join("\n\n---\n\n");

      const fullData: ScrapedProductData = {
        title,
        brand,
        category,
        bullets,
        description,
        price,
        rating,
        reviewCount,
        ratingBreakdown,
        customersSay,
        qa: qaList,
        imageUrls: partialData.imageUrls,
        localImagePaths: partialData.localImagePaths,
        imagesMessage: partialData.imagesMessage,
        uniqueImagesCount: partialData.uniqueImagesCount,
        reviews: allReviews.map((r) => r.body),
        detailedReviews: allReviews,
        reviewsText,
        asin,
        marketplace,
        sourceType: "scraper",
        loginWallHit,
        loginWallMessage,
      };

      return {
        success: true,
        data: fullData,
      };
    } catch (error: any) {
      return {
        success: false,
        blocked: true,
        message: "Amazon blocked this request. Paste the details manually instead",
        partialData,
        error: error.message,
      };
    } finally {
      if (browser) {
        await browser.close().catch(() => {});
      }
    }
  }

  /**
   * Extracts gallery images from the product page:
   * 1. Embedded JSON image data first (e.g., colorImages, imageGalleryData, ImageBlockATF)
   * 2. Fall back to <img> tags only if embedded data is missing.
   */
  private async extractImageUrls(page: Page): Promise<string[]> {
    try {
      const embeddedUrls = await page.evaluate(() => {
        const urls: string[] = [];
        const w = window as any;

        // 1. Check window.ImageBlockATF
        const atfData = w.ImageBlockATF?.imageGalleryData || w.imageGalleryData;
        if (Array.isArray(atfData) && atfData.length > 0) {
          for (const item of atfData) {
            const u = item.mainUrl || item.hiRes || item.large;
            if (u && typeof u === "string") urls.push(u);
          }
        }

        // 2. Check window.colorImages
        const colorData = w.colorImages?.initial || w.colorImages;
        if (Array.isArray(colorData) && colorData.length > 0) {
          for (const item of colorData) {
            const u =
              item.hiRes ||
              item.large ||
              (item.main && typeof item.main === "object" ? Object.keys(item.main)[0] : null);
            if (u && typeof u === "string") urls.push(u);
          }
        }

        // 3. Scan script tags for colorImages or imageGalleryData
        if (urls.length === 0) {
          const scripts = Array.from(document.querySelectorAll("script"));
          for (const s of scripts) {
            const text = s.textContent || "";
            if (!text.includes("colorImages") && !text.includes("imageGalleryData")) continue;

            // Try matching colorImages: { 'initial': [ ... ] }
            const matchCI =
              text.match(/['"]colorImages['"]\s*:\s*\{\s*['"]initial['"]\s*:\s*(\[[^;]+?\])\s*\}\s*;/m) ||
              text.match(/['"]colorImages['"]\s*:\s*(\{[^;]+?\})\s*;/m);
            if (matchCI) {
              try {
                const parsed = JSON.parse(matchCI[1]);
                const list = Array.isArray(parsed) ? parsed : parsed.initial;
                if (Array.isArray(list)) {
                  for (const item of list) {
                    const u =
                      item.hiRes ||
                      item.large ||
                      (item.main && typeof item.main === "object" ? Object.keys(item.main)[0] : null);
                    if (u && typeof u === "string") urls.push(u);
                  }
                }
              } catch {}
            }

            // Try matching imageGalleryData
            const matchIGD = text.match(/['"]imageGalleryData['"]\s*:\s*(\[[^;]+?\])\s*;/m);
            if (matchIGD) {
              try {
                const list = JSON.parse(matchIGD[1]);
                if (Array.isArray(list)) {
                  for (const item of list) {
                    const u = item.mainUrl || item.hiRes || item.large;
                    if (u && typeof u === "string") urls.push(u);
                  }
                }
              } catch {}
            }

            // Regex extraction fallback if JSON.parse failed
            if (urls.length === 0) {
              const hiResRegex = /['"]hiRes['"]\s*:\s*['"](https:\/\/[^'"]+)['"]/g;
              let hrMatch: RegExpExecArray | null;
              while ((hrMatch = hiResRegex.exec(text)) !== null) {
                if (hrMatch[1]) urls.push(hrMatch[1]);
              }

              if (urls.length === 0) {
                const largeRegex = /['"]large['"]\s*:\s*['"](https:\/\/[^'"]+)['"]/g;
                let lgMatch: RegExpExecArray | null;
                while ((lgMatch = largeRegex.exec(text)) !== null) {
                  if (lgMatch[1]) urls.push(lgMatch[1]);
                }
              }
            }

            if (urls.length > 0) break;
          }
        }

        return urls;
      });

      if (embeddedUrls && embeddedUrls.length > 0) {
        return embeddedUrls;
      }
    } catch (err) {
      console.error("[Scraper] Failed to extract embedded images:", err);
    }

    // Fall back to <img> tags only if embedded data is missing
    const fallbackUrls: string[] = [];
    try {
      const landingImg = await page.$("#landingImage");
      if (landingImg) {
        const dynamicImagesAttr = await landingImg.getAttribute("data-a-dynamic-image");
        if (dynamicImagesAttr) {
          try {
            const parsed = JSON.parse(dynamicImagesAttr);
            // Select ONLY the largest resolution key for the main image
            let maxKey: string | null = null;
            let maxArea = 0;
            for (const [key, dims] of Object.entries(parsed)) {
              if (Array.isArray(dims) && dims.length === 2) {
                const area = dims[0] * dims[1];
                if (area > maxArea) {
                  maxArea = area;
                  maxKey = key;
                }
              }
            }
            if (maxKey) fallbackUrls.push(maxKey);
          } catch {}
        }
        if (fallbackUrls.length === 0) {
          const src = await landingImg.getAttribute("src");
          if (src) fallbackUrls.push(src);
        }
      }

      const altImages = await page.$$("#altImages ul li img");
      for (const img of altImages) {
        const src = await img.getAttribute("src");
        if (src && !isIgnoredImageUrl(src)) {
          const hires = src.replace(/\._[A-Z0-9_,]+_\./i, "._AC_SL1500_.");
          fallbackUrls.push(hires);
        }
      }
    } catch {}

    return fallbackUrls;
  }

  private async isBotOrLoginWall(page: Page): Promise<boolean> {
    const pageTitle = (await page.title()) || "";
    const isCaptcha =
      pageTitle.toLowerCase().includes("robot check") ||
      pageTitle.toLowerCase().includes("captcha") ||
      (await page.$("#captchacharacters")) !== null ||
      (await page.$("form[action*='validateCaptcha']")) !== null;

    const isLogin =
      page.url().includes("/signin") ||
      page.url().includes("/ap/signin") ||
      (await page.$("#ap_email")) !== null;

    return isCaptcha || isLogin;
  }

  private async extractReviewsFromPage(page: Page): Promise<ScrapedReview[]> {
    const reviewElements = await page.$$(
      "div[data-hook='review'], div[id^='customer_review-']"
    );
    const reviews: ScrapedReview[] = [];

    for (const revEl of reviewElements) {
      try {
        // Body
        const bodyEl =
          (await revEl.$("span[data-hook='review-body'] span")) ||
          (await revEl.$(".review-text-content span")) ||
          (await revEl.$("span[data-hook='review-body']"));
        const body = (await bodyEl?.innerText())?.trim() || "";
        if (!body || body.length < 5) continue;

        // Title
        const titleEl =
          (await revEl.$("a[data-hook='review-title'] span:not(.a-icon-alt)")) ||
          (await revEl.$("span[data-hook='review-title'] span:not(.a-icon-alt)")) ||
          (await revEl.$("a[data-hook='review-title']"));
        let title = (await titleEl?.innerText())?.trim() || "";
        // Strip star rating prefix from title if Amazon included it
        title = title.replace(/^[0-9.]+\s+out\s+of\s+5\s+stars\s*/i, "").trim();

        // Rating
        let rating: number | undefined;
        const ratingEl =
          (await revEl.$("i[data-hook='review-star-rating'] span.a-icon-alt")) ||
          (await revEl.$("i[data-hook='cmps-review-star-rating'] span.a-icon-alt")) ||
          (await revEl.$(".a-icon-alt"));
        if (ratingEl) {
          const rText = (await ratingEl.innerText())?.trim() || "";
          const m = rText.match(/([0-9.]+)\s+out\s+of\s+5/i);
          if (m) rating = parseFloat(m[1]);
        }

        // Date & Country
        const dateEl = await revEl.$("span[data-hook='review-date']");
        const dateText = (await dateEl?.innerText())?.trim() || "";
        let country: string | undefined;
        const countryMatch = dateText.match(/Reviewed in (?:the )?([A-Za-z\s]+) on/i);
        if (countryMatch) {
          country = countryMatch[1].trim();
        }

        // Verified Purchase
        const avpEl =
          (await revEl.$("span[data-hook='avp-badge']")) ||
          (await revEl.$("span:has-text('Verified Purchase')"));
        const verifiedPurchase = avpEl !== null;

        // Helpful votes
        let helpfulVotes = 0;
        const helpfulEl = await revEl.$("span[data-hook='helpful-vote-statement']");
        if (helpfulEl) {
          const hText = (await helpfulEl.innerText())?.trim() || "";
          if (/one person/i.test(hText)) {
            helpfulVotes = 1;
          } else {
            const vMatch = hText.replace(/,/g, "").match(/(\d+)/);
            if (vMatch) helpfulVotes = parseInt(vMatch[1], 10);
          }
        }

        reviews.push({
          title: title || undefined,
          body,
          rating: rating ?? 5,
          date: dateText || undefined,
          verifiedPurchase,
          helpfulVotes,
          country,
        });
      } catch {}
    }

    return reviews;
  }
}
