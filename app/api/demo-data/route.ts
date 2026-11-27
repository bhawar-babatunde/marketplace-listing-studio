import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { brands, products, listings, assets, aplusModules, runs } from "@/server/db/schema";
import { eq, or, like } from "drizzle-orm";
import fs from "fs";
import path from "path";
import sharp from "sharp";

export async function GET() {
  try {
    const demoBrand = await db.query.brands.findFirst({
      where: or(eq(brands.id, "brand-demo-example"), like(brands.id, "%demo%")),
    });
    const demoProduct = await db.query.products.findFirst({
      where: or(eq(products.id, "prod-demo-example-product"), like(products.id, "%demo%")),
    });
    const demoListing = await db.query.listings.findFirst({
      where: or(eq(listings.id, "listing-demo-example"), like(listings.id, "%demo%")),
    });

    const hasDemoData = Boolean(demoBrand || demoProduct || demoListing);

    return NextResponse.json({
      hasDemoData,
      details: {
        demoBrand: demoBrand ? demoBrand.name : null,
        demoProduct: demoProduct ? demoProduct.title : null,
        demoListing: demoListing ? demoListing.id : null,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ hasDemoData: false, error: err.message }, { status: 500 });
  }
}

export async function POST() {
  try {
    const demoDir = path.join(process.cwd(), "data", "uploads", "demo");
    if (!fs.existsSync(demoDir)) {
      fs.mkdirSync(demoDir, { recursive: true });
    }

    // 1. Create a demo product photo with pure white background (2000x2000, 85% fill)
    const demoMainPath = path.join(demoDir, "example_hero.png");
    if (!fs.existsSync(demoMainPath)) {
      const baseCanvas = sharp({
        create: {
          width: 2000,
          height: 2000,
          channels: 3,
          background: { r: 255, g: 255, b: 255 },
        },
      });

      const bottleSvg = Buffer.from(`
        <svg width="2000" height="2000" viewBox="0 0 2000 2000" xmlns="http://www.w3.org/2000/svg">
          <ellipse cx="1000" cy="1720" rx="420" ry="45" fill="rgba(0,0,0,0.12)" />
          <ellipse cx="1000" cy="1720" rx="250" ry="25" fill="rgba(0,0,0,0.22)" />
          <rect x="750" y="650" width="500" height="1000" rx="80" fill="#FDF1EC" stroke="#D1D5DB" stroke-width="4" />
          <rect x="770" y="670" width="460" height="960" rx="60" fill="#FED7AA" />
          <rect x="880" y="420" width="240" height="230" rx="20" fill="#1F2937" />
          <rect x="940" y="240" width="120" height="190" rx="40" fill="#374151" />
          <rect x="800" y="900" width="400" height="500" rx="16" fill="#FFFFFF" stroke="#E5E7EB" stroke-width="2" />
          <text x="1000" y="1030" font-family="sans-serif" font-size="34" font-weight="bold" fill="#D65A31" text-anchor="middle">EXAMPLE BRAND</text>
          <text x="1000" y="1100" font-family="sans-serif" font-size="28" font-weight="600" fill="#111827" text-anchor="middle">Hydration Serum [Demo Data]</text>
          <text x="1000" y="1170" font-family="sans-serif" font-size="20" fill="#6B7280" text-anchor="middle">Hyaluronic Acid Complex</text>
          <text x="1000" y="1280" font-family="sans-serif" font-size="18" font-weight="bold" fill="#0F766E" text-anchor="middle">DEMO PRODUCT</text>
        </svg>
      `);

      await baseCanvas
        .composite([{ input: bottleSvg, blend: "over" }])
        .png()
        .toFile(demoMainPath);
    }

    // 2. Insert or update demo Brand
    const demoBrandId = "brand-demo-example";
    const demoBrandData = {
      id: demoBrandId,
      name: "Example Brand (Demo Data)",
      logoPath: "/uploads/demo/example_hero.png",
      colorsJson: JSON.stringify(["#D65A31", "#0F766E", "#1F2937", "#FDF1EC"]),
      fontsJson: JSON.stringify(["Inter", "system-ui"]),
      voiceNotes: "Elevated, clinically grounded, calm, and reassuring tone. [Demo Data]",
      allowedClaims: JSON.stringify([
        "Multi-Weight Hyaluronic Acid Complex",
        "Dermatologist Tested",
        "100% Vegan and Cruelty-Free",
      ]),
      prohibitedClaims: JSON.stringify([
        "Cures eczema or psoriasis",
        "FDA Approved medical device",
      ]),
    };

    const existingBrand = await db.query.brands.findFirst({ where: eq(brands.id, demoBrandId) });
    if (!existingBrand) {
      await db.insert(brands).values(demoBrandData);
    } else {
      await db.update(brands).set(demoBrandData).where(eq(brands.id, demoBrandId));
    }

    // 3. Insert or update demo Product
    const demoProductId = "prod-demo-example-product";
    const demoBullets = [
      "DEEP MULTI-WEIGHT HYDRATION: Formulated with 4 molecular weights of pure hyaluronic acid for 24-hour hydration lock.",
      "DERMATOLOGIST TESTED & GENTLE: Clinically evaluated for sensitive, acne-prone, and reactive skin types.",
      "CLEAN & CONSCIOUS FORMULA: 100% Vegan, Leaping Bunny certified cruelty-free, paraben-free, sulfate-free.",
      "PLUMPS & SMOOTHS FINE LINES: Visibly smooths dry texture and dehydration lines in under 7 days.",
      "SEAMLESS MAKEUP PRIMER: Fast-absorbing silky texture creates an ultra-smooth base that won't pill under SPF.",
    ];

    const demoProductData = {
      id: demoProductId,
      brandId: demoBrandId,
      asin: "B0000DEMO1",
      title: "Example Product [Demo Data] - Hydration Complex",
      brand: "Example Brand (Demo Data)",
      price: "$28.00",
      category: "Beauty & Personal Care > Skin Care > Face > Treatments & Serums",
      rating: 4.8,
      reviewCount: 1420,
      bulletsJson: JSON.stringify(demoBullets),
      description: "Demo data product for testing Listing Studio workflows without live API scraping.",
      sourceImagesJson: JSON.stringify(["/uploads/demo/example_hero.png"]),
      reviewsText: "5 Stars: Great demo product for testing all listing angles.",
    };

    const existingProduct = await db.query.products.findFirst({ where: eq(products.id, demoProductId) });
    if (!existingProduct) {
      await db.insert(products).values(demoProductData);
    } else {
      await db.update(products).set(demoProductData).where(eq(products.id, demoProductId));
    }

    // 4. Insert or update demo Listing
    const demoListingId = "listing-demo-example";
    const demoListingData = {
      id: demoListingId,
      productId: demoProductId,
      platform: "amazon",
      marketplace: "US",
      language: "en",
      status: "ready",
      strategyJson: JSON.stringify({
        buyer_avatar: "Women and men looking for clinically proven hydration without sticky residue.",
        core_benefit: "Deep all-day hydration with a lightweight, non-comedogenic glass-skin finish.",
      }),
      copyJson: JSON.stringify({
        title: demoProductData.title,
        bullets: demoBullets,
        backend_search_terms: "hyaluronic acid serum facial hydrator plumping moisturizer vitamin b5 demo terms",
      }),
    };

    const existingListing = await db.query.listings.findFirst({ where: eq(listings.id, demoListingId) });
    if (!existingListing) {
      await db.insert(listings).values(demoListingData);
    } else {
      await db.update(listings).set(demoListingData).where(eq(listings.id, demoListingId));
    }

    return NextResponse.json({ success: true, message: "Demo data loaded successfully." });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    // Delete demo assets
    await db.delete(assets).where(or(eq(assets.id, "asset-demo-hero"), like(assets.id, "%demo%")));
    // Delete demo listings
    await db.delete(listings).where(or(eq(listings.id, "listing-demo-example"), like(listings.id, "%demo%")));
    // Delete demo products
    await db.delete(products).where(or(eq(products.id, "prod-demo-example-product"), like(products.id, "%demo%")));
    // Delete demo brands
    await db.delete(brands).where(or(eq(brands.id, "brand-demo-example"), like(brands.id, "%demo%")));

    return NextResponse.json({ success: true, message: "Demo data removed from database." });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
