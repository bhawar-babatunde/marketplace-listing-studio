import fs from "fs";
import path from "path";
import sharp from "sharp";
import { db } from "../server/db";
import { brands, products, listings, assets } from "../server/db/schema";
import { eq } from "drizzle-orm";

async function main() {
  console.log("🌱 Starting Listing Studio demo seed...");

  const demoDir = path.join(process.cwd(), "data", "uploads", "demo");
  if (!fs.existsSync(demoDir)) {
    fs.mkdirSync(demoDir, { recursive: true });
  }

  // 1. Create a demo product photo with pure white background (2000x2000, 85% fill)
  const demoMainPath = path.join(demoDir, "example_hero.png");
  if (!fs.existsSync(demoMainPath)) {
    console.log("🎨 Creating demo high-res pure white product hero image...");
    // Create pure white canvas (RGB 255, 255, 255)
    const baseCanvas = sharp({
      create: {
        width: 2000,
        height: 2000,
        channels: 3,
        background: { r: 255, g: 255, b: 255 },
      },
    });

    // Create a stylized cosmetic serum bottle vector mockup in center
    const bottleSvg = Buffer.from(`
      <svg width="2000" height="2000" viewBox="0 0 2000 2000" xmlns="http://www.w3.org/2000/svg">
        <!-- Contact shadow -->
        <ellipse cx="1000" cy="1720" rx="420" ry="45" fill="rgba(0,0,0,0.12)" />
        <ellipse cx="1000" cy="1720" rx="250" ry="25" fill="rgba(0,0,0,0.22)" />

        <!-- Glass Bottle Body -->
        <rect x="750" y="650" width="500" height="1000" rx="80" fill="#FDF1EC" stroke="#D1D5DB" stroke-width="4" />
        <rect x="770" y="670" width="460" height="960" rx="60" fill="url(#serumGrad)" />

        <!-- Dropper Cap -->
        <rect x="880" y="420" width="240" height="230" rx="20" fill="#1F2937" />
        <rect x="940" y="240" width="120" height="190" rx="40" fill="#374151" />

        <!-- Label -->
        <rect x="800" y="900" width="400" height="500" rx="16" fill="#FFFFFF" stroke="#E5E7EB" stroke-width="2" />
        <text x="1000" y="1030" font-family="sans-serif" font-size="34" font-weight="bold" fill="#D65A31" text-anchor="middle">EXAMPLE BRAND</text>
        <text x="1000" y="1100" font-family="sans-serif" font-size="28" font-weight="600" fill="#111827" text-anchor="middle">Hydration Serum</text>
        <text x="1000" y="1170" font-family="sans-serif" font-size="20" fill="#6B7280" text-anchor="middle">Hyaluronic Acid Complex</text>
        <text x="1000" y="1280" font-family="sans-serif" font-size="18" font-weight="bold" fill="#0F766E" text-anchor="middle">DERMATOLOGIST TESTED</text>
        <text x="1000" y="1340" font-family="sans-serif" font-size="16" fill="#9CA3AF" text-anchor="middle">50ml / 1.7 fl. oz.</text>

        <defs>
          <linearGradient id="serumGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#FFF7ED" />
            <stop offset="50%" stop-color="#FED7AA" />
            <stop offset="100%" stop-color="#FDBA74" />
          </linearGradient>
        </defs>
      </svg>
    `);

    await baseCanvas
      .composite([{ input: bottleSvg, blend: "over" }])
      .png()
      .toFile(demoMainPath);
  }

  // 2. Demo Brand Profile
  const demoBrandId = "brand-demo-example";
  const existingBrand = await db.query.brands.findFirst({
    where: eq(brands.id, demoBrandId),
  });

  const demoBrandData = {
    id: demoBrandId,
    name: "Example Brand [Demo Data]",
    logoPath: "/uploads/demo/example_hero.png",
    colorsJson: JSON.stringify(["#D65A31", "#0F766E", "#1F2937", "#FDF1EC"]),
    fontsJson: JSON.stringify(["Inter", "system-ui"]),
    voiceNotes: "Elevated, clinically grounded, calm, and reassuring tone. Focus on clinical hydration without harsh chemicals. [Demo Data]",
    allowedClaims: JSON.stringify([
      "Multi-Weight Hyaluronic Acid Complex",
      "Dermatologist Tested",
      "100% Vegan and Cruelty-Free",
      "Fragrance-Free and Non-Comedogenic",
      "Visible 24-Hour Hydration Lock",
    ]),
    prohibitedClaims: JSON.stringify([
      "Cures eczema or psoriasis",
      "FDA Approved medical device",
      "100% instant permanent wrinkle removal",
      "Cheapest skincare serum on Amazon",
    ]),
  };

  if (!existingBrand) {
    await db.insert(brands).values(demoBrandData);
    console.log("✅ Seeded Brand: Example Brand [Demo Data]");
  } else {
    await db.update(brands).set(demoBrandData).where(eq(brands.id, demoBrandId));
    console.log("🔄 Updated Brand: Example Brand [Demo Data]");
  }

  // 3. Demo Product
  const demoProductId = "prod-demo-example-product";
  const existingProduct = await db.query.products.findFirst({
    where: eq(products.id, demoProductId),
  });

  const demoBullets = [
    "DEEP MULTI-WEIGHT HYDRATION: Formulated with 4 molecular weights of pure hyaluronic acid that penetrate multiple skin layers to lock in moisture for 24 hours.",
    "DERMATOLOGIST TESTED & GENTLE: Clinically evaluated for sensitive, acne-prone, and reactive skin. Non-comedogenic, oil-free, and leaves zero sticky residue.",
    "CLEAN & CONSCIOUS FORMULA: 100% Vegan, Leaping Bunny certified cruelty-free, paraben-free, sulfate-free, and fragrance-free.",
    "PLUMPS & SMOOTHS FINE LINES: Supports natural collagen and elasticity, visibly smoothing dry texture and morning dehydration lines in under 7 days.",
    "SEAMLESS MAKEUP PRIMER: Fast-absorbing silky texture creates an ultra-smooth, plump glass-skin base that won't pill under SPF or foundation.",
  ];

  const demoReviews = [
    "5 Stars: Finally a hyaluronic acid serum that doesn't feel tacky or pill under my daily sunscreen! My dry skin stays dewy all workday.",
    "5 Stars: Super gentle. I have rosacea and sensitive skin, and this gave zero redness or irritation. Plumps fine lines noticeably.",
    "4 Stars: Love the clean ingredients and glass packaging. Hydration lasts all day, wish it came in a bigger 100ml size!",
  ].join("\n\n");

  const demoProductData = {
    id: demoProductId,
    brandId: demoBrandId,
    asin: "B0000DEMO1",
    title: "Example Product [Demo Data] - Hydration Complex (1.7 fl oz)",
    brand: "Example Brand [Demo Data]",
    price: "$28.00",
    category: "Beauty & Personal Care > Skin Care > Face > Treatments & Serums",
    rating: 4.8,
    reviewCount: 1420,
    bulletsJson: JSON.stringify(demoBullets),
    description: "Experience professional-grade facial hydration with Example Brand Hydration Serum. Powered by four molecular weights of Hyaluronic Acid, Vitamin B5, and botanical antioxidants, this lightweight serum delivers instant plumping moisture that lasts 24 hours without clogging pores. [Demo Data]",
    sourceImagesJson: JSON.stringify(["/uploads/demo/example_hero.png"]),
    reviewsText: demoReviews,
  };

  if (!existingProduct) {
    await db.insert(products).values(demoProductData);
    console.log("✅ Seeded Product: Example Product [Demo Data] (B0000DEMO1)");
  } else {
    await db.update(products).set(demoProductData).where(eq(products.id, demoProductId));
    console.log("🔄 Updated Product: Example Product [Demo Data]");
  }

  // 4. Demo Listing
  const demoListingId = "listing-demo-example";
  const existingListing = await db.query.listings.findFirst({
    where: eq(listings.id, demoListingId),
  });

  const demoStrategy = {
    buyer_avatar: "Women and men aged 25-45 looking for clinically proven hydration without sticky residue or breakouts.",
    core_benefit: "Deep all-day hydration with a lightweight, non-comedogenic glass-skin finish.",
    top_objections: [
      { objection: "Hyaluronic acid serums always pill under makeup", response: "Silky micro-weight absorption never pills." },
      { objection: "Might cause breakouts on sensitive skin", response: "Non-comedogenic, dermatologist tested, fragrance-free." },
    ],
    gallery_wireframe: [
      { slot: 1, role: "Attention (CTR)", title: "Pure White Hero with 85% Fill" },
      { slot: 2, role: "Multi-Weight HA Mechanism", title: "4 Molecular Weights Deep Infiltration" },
      { slot: 3, role: "Clinical Results", title: "24-Hour Hydration Barrier Lock" },
      { slot: 4, role: "Texture & Feel", title: "Zero Sticky Residue / No Pilling" },
      { slot: 5, role: "How to Apply", title: "3 Drops Daily Morning & Night" },
      { slot: 6, role: "Clean Standards", title: "100% Vegan & Cruelty Free" },
      { slot: 7, role: "Social Proof", title: "Over 1,400+ Verified 5-Star Reviews" },
    ],
  };

  const demoListingData = {
    id: demoListingId,
    productId: demoProductId,
    platform: "amazon",
    marketplace: "US",
    language: "en",
    status: "ready",
    strategyJson: JSON.stringify(demoStrategy),
    copyJson: JSON.stringify({
      title: demoProductData.title,
      bullets: demoBullets,
      backend_search_terms: "hyaluronic acid serum facial hydrator plumping moisturizer vitamin b5 sensitive skin dewy glass finish",
    }),
  };

  if (!existingListing) {
    await db.insert(listings).values(demoListingData);
    console.log("✅ Seeded Listing: listing-demo-example");
  } else {
    await db.update(listings).set(demoListingData).where(eq(listings.id, demoListingId));
    console.log("🔄 Updated Listing: listing-demo-example");
  }

  // 5. Demo Asset
  const demoAssetId = "asset-demo-hero";
  const existingAsset = await db.query.assets.findFirst({
    where: eq(assets.id, demoAssetId),
  });

  const demoAssetData = {
    id: demoAssetId,
    listingId: demoListingId,
    slot: 1,
    version: 1,
    imagePath: "/uploads/demo/example_hero.png",
    layersJson: JSON.stringify([
      {
        id: "bg-layer",
        name: "Background",
        type: "image",
        src: "/uploads/demo/example_hero.png",
        x: 0,
        y: 0,
        width: 2000,
        height: 2000,
        rotation: 0,
        opacity: 1,
        isBackground: true,
        isLocked: true,
        isHidden: false,
      },
    ]),
    prompt: "Studio hero shot of Example Product on pure white background, soft contact shadow, 85% fill.",
    sharpCheckJson: JSON.stringify({
      passed: true,
      borderPureWhite: true,
      nonWhiteBorderPixels: 0,
      fillRatio: 0.84,
      fillPassed: true,
    }),
  };

  if (!existingAsset) {
    await db.insert(assets).values(demoAssetData);
    console.log("✅ Seeded Asset: asset-demo-hero");
  } else {
    await db.update(assets).set(demoAssetData).where(eq(assets.id, demoAssetId));
    console.log("🔄 Updated Asset: asset-demo-hero");
  }

  console.log("\n🎉 Seed complete! Demo data is ready for instant testing:");
  console.log("  • Brand: Example Brand (brand-demo-example)");
  console.log("  • Product: Example Product (prod-demo-example-product)");
  console.log("  • Listing: /listings/listing-demo-example");
  console.log("  • Editor: /editor?assetId=asset-demo-hero");
}

main().catch((err) => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});
