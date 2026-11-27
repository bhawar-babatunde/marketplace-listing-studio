import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

export const brands = sqliteTable("brands", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  tagline: text("tagline"),
  logoPath: text("logo_path"),
  colorsJson: text("colors_json"), // JSON string array of hex codes or [{ hex, name, estimated }]
  fontsJson: text("fonts_json"), // JSON string array of Google fonts or { heading, body }
  voiceNotes: text("voice_notes"),
  doNotSayJson: text("do_not_say_json"), // JSON array of banned phrases
  certificationsJson: text("certifications_json"), // JSON array of allowed certifications
  logoRules: text("logo_rules"),
  photographyStyle: text("photography_style"),
  guidelinesPdfPath: text("guidelines_pdf_path"),
  referenceImagesJson: text("reference_images_json"), // JSON array of image paths
  createdAt: text("created_at").default(sql`(CURRENT_TIMESTAMP)`),
  updatedAt: text("updated_at").default(sql`(CURRENT_TIMESTAMP)`),
});

export const products = sqliteTable("products", {
  id: text("id").primaryKey(),
  brandId: text("brand_id").references(() => brands.id),
  asin: text("asin"),
  marketplace: text("marketplace").default("US"),
  country: text("country").default("IN"),
  sourceType: text("source_type").default("manual"), // 'asin' | 'url' | 'images' | 'manual'
  platformIdsJson: text("platform_ids_json"),
  title: text("title").notNull(),
  bulletsJson: text("bullets_json"),
  description: text("description"),
  category: text("category"),
  attributesJson: text("attributes_json"),
  price: text("price"),
  rating: real("rating"),
  reviewCount: integer("review_count"),
  ratingBreakdownJson: text("rating_breakdown_json"),
  customersSay: text("customers_say"),
  qaJson: text("qa_json"),
  reviewsText: text("reviews_text"),
  competitorsJson: text("competitors_json"),
  sourceImagesJson: text("source_images_json"),
  createdAt: text("created_at").default(sql`(CURRENT_TIMESTAMP)`),
  updatedAt: text("updated_at").default(sql`(CURRENT_TIMESTAMP)`),
});

export const reviews = sqliteTable("reviews", {
  id: text("id").primaryKey(),
  productId: text("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  source: text("source").notNull().default("scraped"), // 'scraped' | 'manual' | 'csv'
  isCompetitor: integer("is_competitor", { mode: "boolean" }).notNull().default(false),
  rating: real("rating"),
  title: text("title"),
  body: text("body").notNull(),
  reviewDate: text("review_date"),
  verifiedPurchase: integer("verified_purchase", { mode: "boolean" }).notNull().default(false),
  helpfulVotes: integer("helpful_votes").notNull().default(0),
  country: text("country"),
  contentHash: text("content_hash"),
  createdAt: text("created_at").default(sql`(CURRENT_TIMESTAMP)`),
});

export const listings = sqliteTable("listings", {
  id: text("id").primaryKey(),
  productId: text("product_id").references(() => products.id),
  platform: text("platform").notNull().default("amazon"), // 'amazon' | 'shopify' | 'tiktok_shop' | 'walmart'
  marketplace: text("marketplace").default("US"),
  language: text("language").default("en"),
  status: text("status").notNull().default("draft"), // 'draft' | 'generating' | 'completed' | 'failed'
  strategyJson: text("strategy_json"),
  copyJson: text("copy_json"),
  textMode: text("text_mode").default("textless_for_overlay"), // 'with_text' | 'textless_for_overlay'
  createdAt: text("created_at").default(sql`(CURRENT_TIMESTAMP)`),
  updatedAt: text("updated_at").default(sql`(CURRENT_TIMESTAMP)`),
});

export const assets = sqliteTable("assets", {
  id: text("id").primaryKey(),
  listingId: text("listing_id").references(() => listings.id),
  slot: integer("slot").notNull(), // 1 to 7
  variantIndex: integer("variant_index").default(0), // 0 for Variant A, 1 for Variant B
  isSelected: integer("is_selected", { mode: "boolean" }).default(false),
  role: text("role"), // 'attention' | 'interest' | 'desire' | 'action'
  source: text("source").default("manual"), // 'manual' | 'cloudflare' | 'gemini_api'
  prompt: text("prompt"),
  imagePath: text("image_path"),
  layersJson: text("layers_json"),
  qaJson: text("qa_json"),
  version: integer("version").default(1),
  parentAssetId: text("parent_asset_id"),
  model: text("model"),
  cost: real("cost").default(0),
  createdAt: text("created_at").default(sql`(CURRENT_TIMESTAMP)`),
});

export const aplusModules = sqliteTable("aplus_modules", {
  id: text("id").primaryKey(),
  listingId: text("listing_id").references(() => listings.id),
  position: integer("position").notNull(), // 1 to 5
  moduleType: text("module_type").notNull(),
  copyJson: text("copy_json"),
  imageAssetId: text("image_asset_id").references(() => assets.id),
  createdAt: text("created_at").default(sql`(CURRENT_TIMESTAMP)`),
});

export const jobs = sqliteTable("jobs", {
  id: text("id").primaryKey(),
  type: text("type").notNull(), // 'test_job' | 'build_strategy' | 'generate_images' | etc.
  payloadJson: text("payload_json"),
  status: text("status").notNull().default("pending"), // 'pending' | 'running' | 'completed' | 'failed'
  progress: integer("progress").notNull().default(0), // 0 to 100
  error: text("error"),
  createdAt: text("created_at").default(sql`(CURRENT_TIMESTAMP)`),
  finishedAt: text("finished_at"),
});

export const grades = sqliteTable("grades", {
  id: text("id").primaryKey(),
  inputJson: text("input_json"),
  scoresJson: text("scores_json"),
  findingsJson: text("findings_json"),
  createdAt: text("created_at").default(sql`(CURRENT_TIMESTAMP)`),
});

export const playbooks = sqliteTable("playbooks", {
  id: text("id").primaryKey(),
  listingId: text("listing_id").references(() => listings.id),
  title: text("title"),
  templateType: text("template_type"),
  hypothesis: text("hypothesis"),
  variantAAsset: text("variant_a_asset"),
  variantBAsset: text("variant_b_asset"),
  notes: text("notes"),
  status: text("status").default("active"),
  createdAt: text("created_at").default(sql`(CURRENT_TIMESTAMP)`),
});

export const runs = sqliteTable("runs", {
  id: text("id").primaryKey(),
  tool: text("tool").notNull(), // 'variant' | 'translate' | 'different_product' | 'steal_the_look'
  masterListingId: text("master_listing_id").references(() => listings.id),
  targetJson: text("target_json"),
  resultsJson: text("results_json"),
  status: text("status").notNull().default("pending"), // 'pending' | 'running' | 'completed' | 'failed'
  progress: integer("progress").notNull().default(0),
  error: text("error"),
  cost: real("cost").default(0),
  createdAt: text("created_at").default(sql`(CURRENT_TIMESTAMP)`),
  finishedAt: text("finished_at"),
});

export const aiLogs = sqliteTable("ai_logs", {
  id: text("id").primaryKey(),
  runId: text("run_id"),
  jobId: text("job_id"),
  callType: text("call_type").notNull(), // 'text' | 'json' | 'vision' | 'image'
  model: text("model").notNull(),
  usedFallback: integer("used_fallback", { mode: "boolean" }).default(false),
  promptTokens: integer("prompt_tokens").default(0),
  completionTokens: integer("completion_tokens").default(0),
  totalTokens: integer("total_tokens").default(0),
  cost: real("cost").default(0),
  success: integer("success", { mode: "boolean" }).default(true),
  error: text("error"),
  createdAt: text("created_at").default(sql`(CURRENT_TIMESTAMP)`),
});

export const scrapedCache = sqliteTable("scraped_cache", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  asin: text("asin"),
  marketplace: text("marketplace").notNull().default("US"),
  url: text("url"),
  title: text("title"),
  dataJson: text("data_json").notNull(),
  scrapedAt: text("scraped_at").notNull().default(sql`(CURRENT_TIMESTAMP)`),
});

export type Brand = typeof brands.$inferSelect;
export type Product = typeof products.$inferSelect;
export type Listing = typeof listings.$inferSelect;
export type Asset = typeof assets.$inferSelect;
export type AplusModule = typeof aplusModules.$inferSelect;
export type Job = typeof jobs.$inferSelect;
export type Grade = typeof grades.$inferSelect;
export type Playbook = typeof playbooks.$inferSelect;
export type Run = typeof runs.$inferSelect;
export type AiLog = typeof aiLogs.$inferSelect;
export type Review = typeof reviews.$inferSelect;
export type ScrapedCacheItem = typeof scrapedCache.$inferSelect;
