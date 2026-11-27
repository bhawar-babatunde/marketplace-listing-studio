import { db } from "./index";
import { brands, products, listings, assets, aplusModules, jobs, runs, aiLogs, reviews, playbooks, grades, scrapedCache, type Brand, type Product, type Listing, type Job, type Review, type Asset, type AplusModule, type Run, type Playbook, type Grade, type ScrapedCacheItem } from "./schema";
import { eq, desc, asc, and, like, or } from "drizzle-orm";
import crypto from "crypto";

// --- Brands ---
export async function getBrands() {
  return db.select().from(brands).orderBy(desc(brands.createdAt)).all();
}

export async function getBrandById(id: string) {
  const result = db.select().from(brands).where(eq(brands.id, id)).all();
  return result[0] || null;
}

export async function createBrand(data: Omit<Brand, "id" | "createdAt" | "updatedAt"> & { id?: string }) {
  const id = data.id || crypto.randomUUID();
  db.insert(brands)
    .values({
      ...data,
      id,
    })
    .run();
  return getBrandById(id);
}

export async function updateBrand(id: string, data: Partial<Omit<Brand, "id" | "createdAt" | "updatedAt">>) {
  db.update(brands)
    .set({
      ...data,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(brands.id, id))
    .run();
  return getBrandById(id);
}

export async function deleteBrand(id: string) {
  db.delete(brands).where(eq(brands.id, id)).run();
  return { success: true };
}

// --- Products ---
export async function getProducts(brandId?: string) {
  if (brandId) {
    return db.select().from(products).where(eq(products.brandId, brandId)).orderBy(desc(products.createdAt)).all();
  }
  return db.select().from(products).orderBy(desc(products.createdAt)).all();
}

export async function getProductById(id: string) {
  const result = db.select().from(products).where(eq(products.id, id)).all();
  return result[0] || null;
}

export async function createProduct(data: Partial<Product> & { title: string }) {
  const id = data.id || crypto.randomUUID();
  db.insert(products)
    .values({
      ...data,
      id,
    })
    .run();
  return getProductById(id);
}

export async function updateProduct(id: string, data: Partial<Omit<Product, "id" | "createdAt" | "updatedAt">>) {
  db.update(products)
    .set({
      ...data,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(products.id, id))
    .run();
  return getProductById(id);
}

export async function deleteProduct(id: string) {
  db.delete(products).where(eq(products.id, id)).run();
  return { success: true };
}

// --- Reviews ---
export async function getReviews(
  productId: string,
  options?: { isCompetitor?: boolean; search?: string }
) {
  let query = db
    .select()
    .from(reviews)
    .where(eq(reviews.productId, productId));

  const allForProduct = query.orderBy(desc(reviews.createdAt)).all();

  return allForProduct.filter((r) => {
    if (options?.isCompetitor !== undefined && r.isCompetitor !== options.isCompetitor) {
      return false;
    }
    if (options?.search) {
      const q = options.search.toLowerCase();
      const inTitle = (r.title || "").toLowerCase().includes(q);
      const inBody = (r.body || "").toLowerCase().includes(q);
      return inTitle || inBody;
    }
    return true;
  });
}

export async function getReviewById(id: string) {
  const result = db.select().from(reviews).where(eq(reviews.id, id)).all();
  return result[0] || null;
}

export async function insertReviews(
  productId: string,
  reviewsList: Array<{
    id?: string;
    source?: "scraped" | "manual" | "csv";
    isCompetitor?: boolean;
    rating?: number | null;
    title?: string | null;
    body: string;
    reviewDate?: string | null;
    verifiedPurchase?: boolean;
    helpfulVotes?: number;
    country?: string | null;
  }>
) {
  if (!reviewsList || reviewsList.length === 0) return { inserted: 0, skipped: 0 };

  // Fetch existing hashes for this product to prevent duplicates
  const existing = db
    .select({ contentHash: reviews.contentHash })
    .from(reviews)
    .where(eq(reviews.productId, productId))
    .all();

  const existingHashes = new Set(existing.map((e) => e.contentHash).filter(Boolean));

  let insertedCount = 0;
  let skippedCount = 0;

  for (const r of reviewsList) {
    if (!r.body || !r.body.trim()) continue;

    const hash = crypto
      .createHash("sha256")
      .update(`${r.rating || 0}:${(r.title || "").trim()}:${r.body.trim()}`)
      .digest("hex");

    if (existingHashes.has(hash)) {
      skippedCount++;
      continue;
    }

    const reviewId = r.id || crypto.randomUUID();
    db.insert(reviews)
      .values({
        id: reviewId,
        productId,
        source: r.source || "scraped",
        isCompetitor: r.isCompetitor ?? false,
        rating: r.rating !== undefined ? r.rating : null,
        title: r.title ? r.title.trim() : null,
        body: r.body.trim(),
        reviewDate: r.reviewDate || null,
        verifiedPurchase: r.verifiedPurchase ?? false,
        helpfulVotes: r.helpfulVotes || 0,
        country: r.country || null,
        contentHash: hash,
        createdAt: new Date().toISOString(),
      })
      .run();

    existingHashes.add(hash);
    insertedCount++;
  }

  // Also update product reviewsText with latest combined reviews summary
  const allCurrent = db
    .select({ body: reviews.body, rating: reviews.rating, title: reviews.title })
    .from(reviews)
    .where(and(eq(reviews.productId, productId), eq(reviews.isCompetitor, false)))
    .limit(50)
    .all();

  if (allCurrent.length > 0) {
    const combinedText = allCurrent
      .map((rev) => `[Rating: ${rev.rating || 5}/5] ${rev.title ? rev.title + ": " : ""}${rev.body}`)
      .join("\n\n---\n\n");

    db.update(products)
      .set({ reviewsText: combinedText, updatedAt: new Date().toISOString() })
      .where(eq(products.id, productId))
      .run();
  }

  return { inserted: insertedCount, skipped: skippedCount };
}

export async function deleteReview(id: string) {
  db.delete(reviews).where(eq(reviews.id, id)).run();
  return { success: true };
}

export async function deleteAllReviewsForProduct(productId: string, isCompetitor?: boolean) {
  if (isCompetitor !== undefined) {
    db.delete(reviews)
      .where(and(eq(reviews.productId, productId), eq(reviews.isCompetitor, isCompetitor)))
      .run();
  } else {
    db.delete(reviews).where(eq(reviews.productId, productId)).run();
  }
  return { success: true };
}

// --- Listings ---
export async function getListings() {
  return db.select().from(listings).orderBy(desc(listings.createdAt)).all();
}

export async function getListingsByProduct(productId: string) {
  return db.select().from(listings).where(eq(listings.productId, productId)).orderBy(desc(listings.createdAt)).all();
}

export async function getListingById(id: string) {
  const result = db.select().from(listings).where(eq(listings.id, id)).all();
  return result[0] || null;
}

export async function createListing(data: Partial<Listing> & { productId: string }) {
  const id = data.id || crypto.randomUUID();
  db.insert(listings)
    .values({
      ...data,
      id,
    })
    .run();
  return getListingById(id);
}

export async function updateListing(id: string, data: Partial<Omit<Listing, "id" | "createdAt" | "updatedAt">>) {
  db.update(listings)
    .set({
      ...data,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(listings.id, id))
    .run();
  return getListingById(id);
}

// --- Assets ---
export async function getAssetsByListing(listingId: string) {
  return db
    .select()
    .from(assets)
    .where(eq(assets.listingId, listingId))
    .orderBy(asc(assets.slot), asc(assets.variantIndex), desc(assets.createdAt))
    .all();
}

export async function getAssetsBySlot(listingId: string, slot: number) {
  return db
    .select()
    .from(assets)
    .where(and(eq(assets.listingId, listingId), eq(assets.slot, slot)))
    .orderBy(asc(assets.variantIndex), desc(assets.createdAt))
    .all();
}

export async function getAssetById(id: string) {
  const res = db.select().from(assets).where(eq(assets.id, id)).all();
  return res[0] || null;
}

export async function createAsset(data: Partial<Asset> & { listingId: string; slot: number; imagePath: string }) {
  const id = data.id || crypto.randomUUID();
  db.insert(assets)
    .values({
      id,
      listingId: data.listingId,
      slot: data.slot,
      variantIndex: data.variantIndex ?? 0,
      isSelected: data.isSelected ?? false,
      role: data.role || null,
      source: data.source || "manual",
      prompt: data.prompt || null,
      imagePath: data.imagePath,
      layersJson: data.layersJson || null,
      qaJson: data.qaJson || null,
      version: data.version || 1,
      parentAssetId: data.parentAssetId || null,
      model: data.model || null,
      cost: data.cost || 0,
      createdAt: new Date().toISOString(),
    })
    .run();

  const res = db.select().from(assets).where(eq(assets.id, id)).all();
  return res[0] || null;
}

export async function updateAsset(id: string, data: Partial<Asset>) {
  db.update(assets)
    .set({
      ...data,
    })
    .where(eq(assets.id, id))
    .run();

  const res = db.select().from(assets).where(eq(assets.id, id)).all();
  return res[0] || null;
}

export async function selectAssetVariant(listingId: string, slot: number, assetId: string) {
  // Deselect other variants for this slot
  db.update(assets)
    .set({ isSelected: false })
    .where(and(eq(assets.listingId, listingId), eq(assets.slot, slot)))
    .run();

  // Select target asset
  db.update(assets)
    .set({ isSelected: true })
    .where(eq(assets.id, assetId))
    .run();

  const res = db.select().from(assets).where(eq(assets.id, assetId)).all();
  return res[0] || null;
}

export async function deleteAsset(id: string) {
  db.delete(assets).where(eq(assets.id, id)).run();
  return { success: true };
}

// --- A+ Content Modules ---
export async function getAplusModules(listingId: string) {
  return db
    .select()
    .from(aplusModules)
    .where(eq(aplusModules.listingId, listingId))
    .orderBy(asc(aplusModules.position))
    .all();
}

export async function getAplusModuleById(id: string) {
  const result = db.select().from(aplusModules).where(eq(aplusModules.id, id)).all();
  return result[0] || null;
}

export async function upsertAplusModule(
  listingId: string,
  position: number,
  data: { moduleType: string; copyJson: string; imageAssetId?: string | null }
) {
  const existing = db
    .select()
    .from(aplusModules)
    .where(and(eq(aplusModules.listingId, listingId), eq(aplusModules.position, position)))
    .all();

  if (existing.length > 0) {
    db.update(aplusModules)
      .set({
        moduleType: data.moduleType,
        copyJson: data.copyJson,
        imageAssetId: data.imageAssetId !== undefined ? data.imageAssetId : existing[0].imageAssetId,
      })
      .where(eq(aplusModules.id, existing[0].id))
      .run();
    return getAplusModuleById(existing[0].id);
  } else {
    const id = crypto.randomUUID();
    db.insert(aplusModules)
      .values({
        id,
        listingId,
        position,
        moduleType: data.moduleType,
        copyJson: data.copyJson,
        imageAssetId: data.imageAssetId || null,
        createdAt: new Date().toISOString(),
      })
      .run();
    return getAplusModuleById(id);
  }
}

export async function updateAplusModule(id: string, data: Partial<AplusModule>) {
  db.update(aplusModules)
    .set({ ...data })
    .where(eq(aplusModules.id, id))
    .run();
  return getAplusModuleById(id);
}

export async function deleteAplusModulesByListing(listingId: string) {
  db.delete(aplusModules).where(eq(aplusModules.listingId, listingId)).run();
  return { success: true };
}

export async function getTotalCostForListing(listingId: string): Promise<number> {
  const listingLogs = db
    .select({ cost: aiLogs.cost })
    .from(aiLogs)
    .where(eq(aiLogs.runId, listingId))
    .all();

  const assetCost = db
    .select({ cost: assets.cost })
    .from(assets)
    .where(eq(assets.listingId, listingId))
    .all();

  const logSum = listingLogs.reduce((s, l) => s + (l.cost || 0), 0);
  const assetSum = assetCost.reduce((s, a) => s + (a.cost || 0), 0);

  // Return combined or whichever has accumulated
  return Math.max(logSum, assetSum);
}

// --- Jobs (Queue helpers) ---
export async function getJobById(id: string) {
  const result = db.select().from(jobs).where(eq(jobs.id, id)).all();
  return result[0] || null;
}

export async function getNextPendingJob() {
  const result = db
    .select()
    .from(jobs)
    .where(eq(jobs.status, "pending"))
    .orderBy(asc(jobs.createdAt))
    .limit(1)
    .all();
  return result[0] || null;
}

export async function createJob(type: string, payload?: any) {
  const id = crypto.randomUUID();
  const payloadJson = payload ? JSON.stringify(payload) : null;
  db.insert(jobs)
    .values({
      id,
      type,
      payloadJson,
      status: "pending",
      progress: 0,
      createdAt: new Date().toISOString(),
    })
    .run();
  return getJobById(id);
}

export async function startJob(id: string) {
  db.update(jobs)
    .set({
      status: "running",
    })
    .where(eq(jobs.id, id))
    .run();
  return getJobById(id);
}

export async function updateJobProgress(id: string, progress: number) {
  db.update(jobs)
    .set({
      progress,
    })
    .where(eq(jobs.id, id))
    .run();
  return getJobById(id);
}

export async function completeJob(id: string) {
  db.update(jobs)
    .set({
      status: "completed",
      progress: 100,
      finishedAt: new Date().toISOString(),
    })
    .where(eq(jobs.id, id))
    .run();
  return getJobById(id);
}

export async function failJob(id: string, error: string) {
  db.update(jobs)
    .set({
      status: "failed",
      error,
      finishedAt: new Date().toISOString(),
    })
    .where(eq(jobs.id, id))
    .run();
  return getJobById(id);
}

// --- Runs ---
export async function getRuns() {
  return db.select().from(runs).orderBy(desc(runs.createdAt)).all();
}

export async function getRunById(id: string) {
  const result = db.select().from(runs).where(eq(runs.id, id)).all();
  return result[0] || null;
}

export async function createRun(data: Partial<Run> & { tool: string }) {
  const id = data.id || crypto.randomUUID();
  db.insert(runs)
    .values({
      id,
      tool: data.tool,
      masterListingId: data.masterListingId || null,
      targetJson: data.targetJson || null,
      resultsJson: data.resultsJson || null,
      status: data.status || "pending",
      progress: data.progress ?? 0,
      error: data.error || null,
      cost: data.cost ?? 0,
      createdAt: new Date().toISOString(),
    })
    .run();
  return getRunById(id);
}

export async function updateRun(id: string, data: Partial<Run>) {
  db.update(runs)
    .set({
      ...data,
    })
    .where(eq(runs.id, id))
    .run();
  return getRunById(id);
}

export async function deleteRun(id: string) {
  db.delete(runs).where(eq(runs.id, id)).run();
  return { success: true };
}

// --- AI Logs & Cost Tracking ---
export async function logAiCall(data: {
  runId?: string;
  jobId?: string;
  callType: "text" | "json" | "vision" | "image";
  model: string;
  usedFallback?: boolean;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  cost?: number;
  success?: boolean;
  error?: string;
}) {
  const id = crypto.randomUUID();
  db.insert(aiLogs)
    .values({
      id,
      runId: data.runId || null,
      jobId: data.jobId || null,
      callType: data.callType,
      model: data.model,
      usedFallback: data.usedFallback ?? false,
      promptTokens: data.promptTokens || 0,
      completionTokens: data.completionTokens || 0,
      totalTokens: data.totalTokens || 0,
      cost: data.cost || 0,
      success: data.success ?? true,
      error: data.error || null,
      createdAt: new Date().toISOString(),
    })
    .run();
  return id;
}

export async function getRunCost(runId: string): Promise<number> {
  const records = db
    .select({ cost: aiLogs.cost })
    .from(aiLogs)
    .where(eq(aiLogs.runId, runId))
    .all();
  return records.reduce((sum, r) => sum + (r.cost || 0), 0);
}

export async function getLatestFallbackNotice(runOrListingId: string): Promise<{ usedFallback: boolean; modelUsed?: string; notice?: string } | null> {
  const log = db
    .select({
      usedFallback: aiLogs.usedFallback,
      model: aiLogs.model,
    })
    .from(aiLogs)
    .where(and(or(eq(aiLogs.runId, runOrListingId), eq(aiLogs.jobId, runOrListingId)), eq(aiLogs.usedFallback, true)))
    .orderBy(desc(aiLogs.createdAt))
    .limit(1)
    .get();

  if (log) {
    return {
      usedFallback: true,
      modelUsed: log.model,
      notice: `Used fallback model: ${log.model}`,
    };
  }
  return null;
}

export async function checkRunBudget(runId: string, nextEstimatedCost: number = 0) {
  const maxCost = parseFloat(process.env.MAX_COST_PER_RUN || "5.00");
  const currentCost = await getRunCost(runId);
  if (currentCost + nextEstimatedCost > maxCost) {
    throw new Error(
      `BudgetExceeded: Run cost ($${currentCost.toFixed(
        2
      )}) with next operation ($${nextEstimatedCost.toFixed(
        2
      )}) exceeds MAX_COST_PER_RUN ($${maxCost.toFixed(2)})`
    );
  }
}

// --- Playbooks ---
export async function getPlaybooks() {
  return db.select().from(playbooks).orderBy(desc(playbooks.createdAt)).all();
}

export async function getPlaybookById(id: string) {
  const result = db.select().from(playbooks).where(eq(playbooks.id, id)).all();
  return result[0] || null;
}

export async function getPlaybooksByListing(listingId: string) {
  return db.select().from(playbooks).where(eq(playbooks.listingId, listingId)).orderBy(desc(playbooks.createdAt)).all();
}

export async function createPlaybook(data: Partial<Playbook> & { title?: string; templateType?: string; hypothesis?: string; notes?: string; listingId?: string }) {
  const id = data.id || crypto.randomUUID();
  db.insert(playbooks)
    .values({
      id,
      listingId: data.listingId || null,
      title: data.title || "Conversion Playbook",
      templateType: data.templateType || "custom",
      hypothesis: data.hypothesis || null,
      variantAAsset: data.variantAAsset || null,
      variantBAsset: data.variantBAsset || null,
      notes: data.notes || null,
      status: data.status || "active",
      createdAt: new Date().toISOString(),
    })
    .run();
  return getPlaybookById(id);
}

export async function updatePlaybook(id: string, data: Partial<Playbook>) {
  db.update(playbooks)
    .set({
      ...data,
    })
    .where(eq(playbooks.id, id))
    .run();
  return getPlaybookById(id);
}

export async function deletePlaybook(id: string) {
  db.delete(playbooks).where(eq(playbooks.id, id)).run();
  return { success: true };
}

// --- Grades ---
export async function getGrades() {
  return db.select().from(grades).orderBy(desc(grades.createdAt)).all();
}

export async function getGradeById(id: string) {
  const result = db.select().from(grades).where(eq(grades.id, id)).all();
  return result[0] || null;
}

export async function createGrade(data: {
  id?: string;
  inputJson: string;
  scoresJson: string;
  findingsJson: string;
}) {
  const id = data.id || crypto.randomUUID();
  db.insert(grades)
    .values({
      id,
      inputJson: data.inputJson,
      scoresJson: data.scoresJson,
      findingsJson: data.findingsJson,
      createdAt: new Date().toISOString(),
    })
    .run();
  return getGradeById(id);
}

// --- Scraped Cache ---
export async function getCachedScrape(identifier: string, marketplace: string = "US"): Promise<ScrapedCacheItem | null> {
  const cleanId = identifier.trim().toUpperCase();
  const cleanMp = marketplace.trim().toUpperCase();

  // Look for match by ASIN or full identifier
  const result = db
    .select()
    .from(scrapedCache)
    .where(
      and(
        eq(scrapedCache.marketplace, cleanMp),
        or(eq(scrapedCache.identifier, identifier.trim()), eq(scrapedCache.asin, cleanId))
      )
    )
    .all();

  return result[0] || null;
}

export async function saveScrapedCache(data: {
  identifier: string;
  asin?: string;
  marketplace?: string;
  url?: string;
  title?: string;
  dataJson: string;
}) {
  const cleanMp = (data.marketplace || "US").trim().toUpperCase();
  const cleanAsin = (data.asin || data.identifier).trim().toUpperCase();
  const cacheKey = `${cleanMp}_${cleanAsin}`;

  // Upsert into scraped_cache
  const existing = await getCachedScrape(data.identifier, cleanMp);
  const now = new Date().toISOString();

  if (existing) {
    db.update(scrapedCache)
      .set({
        asin: data.asin || existing.asin,
        url: data.url || existing.url,
        title: data.title || existing.title,
        dataJson: data.dataJson,
        scrapedAt: now,
      })
      .where(eq(scrapedCache.id, existing.id))
      .run();
  } else {
    db.insert(scrapedCache)
      .values({
        id: cacheKey,
        identifier: data.identifier.trim(),
        asin: data.asin || (cleanAsin.length === 10 ? cleanAsin : null),
        marketplace: cleanMp,
        url: data.url || null,
        title: data.title || null,
        dataJson: data.dataJson,
        scrapedAt: now,
      })
      .run();
  }

  return getCachedScrape(data.identifier, cleanMp);
}
