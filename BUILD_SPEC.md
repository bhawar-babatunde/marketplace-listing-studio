# Local "Pixii-style" Amazon Listing Studio: Build Spec for Antigravity

Goal: a local web app (runs on your machine) where you enter an ASIN/product, upload photos, and get back a full Amazon listing: strategy, copy, 7 gallery images, main image, A+ content. You can then edit and export it. Powered by the Gemini API.

---

## 0. What is confirmed and what is inferred

Pixii's app (platform.pixii.ai) is a login-gated JavaScript app, so I could not see its real sidebar. Everything below is tagged:

- **[Confirmed]** stated on Pixii's public site, API docs, reviews pages or founder interview
- **[Inferred]** my reconstruction of how those features would sit as tabs. Exact Pixii labels are unknown.

To get the real tab labels, sign up for the free trial (about 300 credits, roughly 2 listings, no card) and screenshot each tab. Then paste the screenshots into Antigravity and ask it to match the layout.

---

## 1. Pixii's feature map (what to replicate)

| # | Tab / module | Status | What it does |
|---|---|---|---|
| 1 | **Listing Builder** | Confirmed | ASIN or URL in, 7 platform-optimized visuals out (~2-3 min). Core feature. |
| 2 | **Brand Profile** | Confirmed | Stores fonts, colors, logos, product details so every output stays on-brand. Multiple brands per account. |
| 3 | **Creative Strategy** ("Deep Strategy") | Confirmed | Reads reviews, studies competitors, benchmarks against top listings, produces a creative plan before designing. |
| 4 | **Main Image generator** | Confirmed | Dedicated scroll-stopping hero image. |
| 5 | **A+ Content** | Confirmed | Brand-story / enhanced content modules. |
| 6 | **Editor** | Confirmed | Canva-like layers editor: Convert to Layers, Spot Edit (change one detail only), edit copy/colors/fonts, background removal. |
| 7 | **Make it Mine / Steal the Look** | Confirmed | Take a brand's visual style and apply it to your product. |
| 8 | **Clone / Scale** | Confirmed | One master listing reinterpreted across catalog. Modes: **Variant** (same product, new color/flavor), **Translate** (new language/market), **Catalog** (same brand, different product), **Inspire** (different brand's style). |
| 9 | **Factory** | Confirmed | Batch: many listings in one run. |
| 10 | **Playbooks** | Confirmed | Brainstorming and A/B-testing ideas. |
| 11 | **Listing Grader** | Confirmed | Scores a listing (main image, supporting images, content, reviews) and gives fixes. Works on competitors. Separate free tool. |
| 12 | **Platform targets** | Confirmed | Amazon listing, Amazon mobile main image, Shopify, TikTok Shop. Also any language. |
| 13 | **Titles and bullets** | Confirmed | Optimized copy output alongside images. |
| 14 | **Content calendar** | Confirmed (GetApp) | Scheduling tied to publishing. Low priority. |
| 15 | **Team / Credits / API** | Confirmed | Credits, team members, API keys. Skip for local use. |

**Superseded by Section 1A (verified from your screenshots).** Earlier inferred layout, kept for reference only:

```
Dashboard (projects)
Listing Builder   <- main flow
  ├─ Product intake
  ├─ Strategy
  ├─ Copy
  ├─ Images (gallery + main)
  └─ A+ Content
Editor
Brands
Clone & Scale  (Variant / Translate / Catalog / Inspire)
Factory (batch queue)
Grader
Playbooks
Settings (API keys, models, output folder)
```

Pixii's strategy framework (from the founder interview), which you should hard-wire into your prompts:
- **AIDA sequencing**: image 1 stops the scroll (Attention), image 2 holds interest, images 3-7 move the shopper to desire and action.
- **Marketplace vs. own store**: Amazon/Walmart images argue "why we beat the alternative beside us". Shopify images do storytelling and reassurance. TikTok Shop is loud, high-energy, authentic.
- **Category logic**: supplements need ingredient/supplement-facts panels; apparel needs size chart and feature zooms.
- **Return prevention**: images should gently signal who the product is NOT for.
- **Fight inertia**: most visitors buy nothing, so images must argue against "doing nothing", not just against competitors.

---

## 1A. VERIFIED layout (from your screenshots of platform.pixii.ai, free plan)

### Global chrome
- **Top-left:** brand switcher ("Brand 1" with up/down chevron, so multiple brands per account) plus a search icon.
- **Top bar:** collapse-sidebar toggle, centered "Upgrade" pill, "Invite" (team), "Get Started" (onboarding checklist).
- **Sidebar bottom:** user avatar, name, plan label ("Free Plan"), Upgrade button.
- **Sparkle icon** next to Scale, Playbooks and Brand Profile. It likely marks features locked on the free plan (the banner says A+ and Playbooks need an upgrade). In your local build, ignore plan gating and make everything available.
- Visual style: very light gray background, white rounded cards, rounded pill buttons, burnt-orange primary (#D65A31-ish; the site meta theme color is #D65A31), small colorful gradient icons per tool.

### Sidebar (exact order)
```
[Brand switcher]  [search]

STUDIO
  Create
  Scale          (locked on free)
  Playbooks      (locked on free)
  Pixii Labs

CATALOG
  Brand Profile  (locked on free)
  Products

Recent Work  (collapsible, grid icon)  -> "View all"
[user / plan / Upgrade]
```

### Screen by screen

**Products** (the catalog / home list)
- Header: "N products", search icon, filter icon, sort icon, **Add product** button with dropdown arrow.
- Empty state: box icon, "No products found", "Products will appear here as you create listings. Start by adding your first product.", **Create a listing** button.
- **Add Product modal:** one input "Amazon ASIN, Walmart ID or product URL" with an image-upload icon at its left and a **country selector** at its right (shows "IN"), a primary **Add product** button, "or", and **Add Product Details manually**.

**Create** ("What should we work on?"): four cards plus one below a divider.
| Card | Subtitle |
|---|---|
| **Listings** | Amazon, Shopify, TikTok Shop, Walmart |
| **Amazon Ads** | Product, Brand and Display |
| **A+ Content** | Premium Desktop and Mobile, Basic |
| **Videos** | UGC, 360, Sponsored, Reels and Listing |
| **Deep Strategy** (below "or") | Customer insights and competitor gaps |
Bottom banner: "Unlock the power: Upgrade plan to access A+, Playbooks and other premium features."

**Listings > (platform) > product picker** (breadcrumb: Listings / Amazon)
- Title "Which product to generate for?"
- Row: **Add images** pill (labelled "Recommended"), the input "Amazon ASIN, Walmart ID or product URL" with a country selector (IN), **Continue** button.
- "or" divider, then a card: **Add a new product** ("Not listed on Amazon? Add its photo and details").

**Scale** (page title area shows "Tools")
- Four tool cards: **Variant** (Swap color, size, or flavor), **Translate** (Adapt listing for a new market), **Different Product** (Apply one), **Steal the Look** (Take inspiration from visuals you love).
- **My Runs (N)** list. Empty state: "No runs yet. Start a new one" with a **Start a Run** dropdown button.
- This corrects my earlier guess: the four clone modes are named Variant / Translate / Different Product / Steal the Look, and "Factory" is not a sidebar tab. Batch behavior lives in "Runs".

**Playbooks**
- Empty state "No Playbooks Yet. Start from a playbook template or create from scratch." Buttons: **Playbook Templates** (outline), **New Playbook** (primary).

**Pixii Labs** (small experimental tools)
- **Title & Bullets**: title, item highlight and bullet points.
- **Packaging Idea Generator**: 15 packaging concepts.
- **Projects**: create a design from scratch (a blank-canvas design project, separate from the listing flow).

### What this changes in the build
1. **Home is Products, not a dashboard.** Create flows start from a product. Recent Work shows recent generations.
2. **Create is a hub with 5 products**, not one: Listings, Amazon Ads, A+ Content, Videos, Deep Strategy. Build Listings and Deep Strategy first, then A+; Ads and Videos later.
3. **Product intake = ASIN/URL or images or manual details.** Locally, make ASIN/URL optional (see practical point 3 below) and make "Add images" plus "Add details manually" the primary path.
4. **Platform is chosen before intake** (Amazon, Shopify, TikTok Shop, Walmart), and a **country/marketplace** selector sits beside the input.
5. **Scale is a "Runs" system**: pick a tool (Variant / Translate / Different Product / Steal the Look), start a run, track it in My Runs.
6. **Labs** holds Title & Bullets, Packaging Ideas, and Projects (freeform design).
7. **No Grader or Editor tab in the sidebar.** The grader is a separate site; the editor opens from results. Keep a Grader as an optional extra under Labs.

### Still unseen (send these next if you can)
- The **results page** after a listing run (the 7 images, strategy, copy layout, buttons)
- The **editor** (layers, Spot Edit, toolbar)
- **Brand Profile** fields
- **Deep Strategy** input and output
- **Start a Run** dropdown contents and a Scale tool's first screen
- A+ Content, Amazon Ads and Videos first screens

### Updated data additions
```
products: add country, source_type('asin'|'url'|'images'|'manual'), platform_ids_json
listings: platform enum(amazon, shopify, tiktok_shop, walmart), marketplace/country
runs(id, tool('variant'|'translate'|'different_product'|'steal_the_look'), master_listing_id, target_json, status, created_at)
recent_work view: latest assets/listings/runs by updated_at
```

### Replacement build prompts (use these instead of Phases 1, 5, 12 and 13 in Section 7)

**Phase 1 (shell)**
```
Scaffold the project per AGENTS.md. Build an app shell that matches this layout.
Top-left: brand switcher dropdown plus search. Sidebar sections: STUDIO (Create, Scale, Playbooks, Pixii Labs), CATALOG (Brand Profile, Products), then a collapsible "Recent Work" list with "View all". Bottom: user name and plan label.
Top bar: sidebar collapse toggle, Invite button, Get Started checklist button. No plans or upgrade prompts: this is a local single-user app.
Style: very light gray background, white rounded cards, pill buttons, burnt orange (#D65A31) primary, small gradient icons on tool cards, Inter font.
Each route renders a placeholder page. Add Settings (API key, model IDs, output folder, Test connection) reachable from the user menu. Add npm scripts dev, worker, start:all.
```

**Phase 5 (Products, Create hub, product intake)**
```
Build the Products page: count label, search, filter, sort, "Add product" button with dropdown, empty state with "Create a listing". The Add Product modal has: an input for ASIN / product URL with a marketplace dropdown (default IN, also US, UK, DE, etc.), an image-upload icon, "Add product", and "Add Product Details manually". Manual details: title, brand, category, bullets, description, price, up to 9 photos, reviews paste box.
Build the Create hub ("What should we work on?") with cards: Listings (Amazon, Shopify, TikTok Shop, Walmart), Amazon Ads (Product, Brand and Display), A+ Content (Premium Desktop and Mobile, Basic), Videos (UGC, 360, Sponsored, Reels and Listing), and below an "or" divider, Deep Strategy (Customer insights and competitor gaps). Only Listings, A+ Content and Deep Strategy need to work now; the others show "Coming soon".
Listings flow: choose platform, then "Which product to generate for?" screen with: "Add images (Recommended)" pill, ASIN/URL input with marketplace selector, Continue, an "or" divider, and an "Add a new product" card. ASIN/URL is optional metadata only: do not scrape; if given, show a message asking the user to paste the product text instead. Continue creates a draft listing and opens the stepper Strategy > Copy > Images > A+ > Export.
```

**Phase 12 (Scale with Runs)**
```
Build the Scale page: four tool cards (Variant, Translate, Different Product, Steal the Look) and "My Runs (N)" with an empty state and a "Start a Run" dropdown listing the four tools. A run wizard: pick a master listing, pick the target (variant detail / target language and marketplace / another product / reference images for Steal the Look), optional extra instructions, then Start. Each run is a job; My Runs lists status, progress, and opens results in a before/after grid. Different Product keeps brand look and story structure but rewrites copy from the new product's facts. Steal the Look extracts style only (palette, type feel, composition) and never copies the source's logos or text. Batch: allow selecting many target products in one run, with concurrency from env and a cost cap.
```

**Phase 13 (Playbooks and Labs)**
```
Playbooks page: empty state with "Playbook Templates" and "New Playbook". A playbook is a saved set of hypotheses/tests (prompt 6.12) with templates such as "Main image CTR test", "Benefit order test", "Lifestyle vs infographic". Pixii Labs page with three tool cards: Title & Bullets (generate title, item highlights and bullets via prompt 6.4), Packaging Idea Generator (15 packaging concepts as images from the product photo, with a short rationale each), and Projects (freeform canvas design project using the Editor).
```

---

## 2. Important practical points before building

1. **Gemini Pro subscription is not API credit.** Your consumer subscription covers the Gemini app and (largely) Antigravity's own agent usage. The *app you build* calls the API with a key from Google AI Studio, which has its own quota and billing. Image models are usually not free-tier. Budget for it and set a per-run cost cap in the app.
2. **Verify model IDs yourself.** Names change quickly. In AI Studio, copy the exact IDs for (a) the latest Gemini Pro text model and (b) the Nano Banana image model (Pro or 2). Put them in `.env`, never hard-code them.
3. **Getting product data from an ASIN.** Do not build a scraper against Amazon (it violates their terms and breaks constantly). Options, in order of preference: (a) user pastes title, bullets, reviews and uploads images; (b) Amazon SP-API Catalog Items for your own seller account; (c) a third-party data API you are licensed to use. Design the intake so manual paste always works.
4. **Amazon image rules** (verify current values in Seller Central): main image on pure white (RGB 255,255,255), product fills roughly 85% of frame, no text/logos/badges/watermarks on main, no props not included. Square, at least 1000 px on the long side (2000 px recommended for zoom). Secondary images may have text and lifestyle.
5. **Don't let the AI invent claims.** Health, "#1", "best seller", certifications, medical claims and fake badges can get listings suppressed. The spec below includes a claims whitelist for this reason.
6. **Text inside images.** AI image models sometimes garble text. Build both modes: (A) the model renders text, (B) the model renders a clean *textless* scene and your editor overlays real text as layers. Mode B gives you the "Convert to Layers" feel and exact brand fonts.

---

## 3. Architecture (local, simple)

- **Frontend + backend**: Next.js (App Router) + TypeScript + Tailwind + shadcn/ui
- **DB**: SQLite via Drizzle or Prisma (single file, zero setup)
- **Files**: local folder `./data/projects/{id}/...` for uploads, generations, exports
- **Job queue**: simple `jobs` table plus a Node worker process (no Redis). Polling every 2 s. Needed for Factory/batch.
- **AI**: official Google GenAI SDK (`@google/genai`). One `ai/` module wrapping text, vision, and image calls, with retries, structured JSON output, and cost logging.
- **Editor**: Konva.js (react-konva) for layers, text, drag, export to PNG
- **Image tools**: `sharp` for resizing/compositing/white-bg checks; optional `@imgly/background-removal` for local cutouts
- **Run**: `npm run dev` (UI) and `npm run worker` (jobs), both started by one `npm run start:all`

Folder layout:
```
/app                 Next.js routes (one folder per tab)
/components
/server
  /ai                gemini.ts, prompts/*.md, schemas/*.ts
  /jobs              worker.ts, handlers/*.ts
  /db                schema.ts, queries.ts
  /services          strategy.ts, copy.ts, images.ts, aplus.ts, grader.ts, clone.ts
/data                (gitignored) uploads, outputs, sqlite file
```

---

## 4. Data model

```
brands(id, name, logo_path, colors_json, fonts_json, voice_notes, do_not_say_json, certifications_json)
products(id, brand_id, asin, marketplace, title, bullets_json, description, category,
         attributes_json, price, reviews_text, competitors_json, source_images_json)
listings(id, product_id, platform, language, status, strategy_json, copy_json, created_at)
assets(id, listing_id, slot, role, prompt, image_path, layers_json, version, parent_asset_id, model, cost)
aplus_modules(id, listing_id, position, module_type, copy_json, image_asset_id)
jobs(id, type, payload_json, status, progress, error, created_at, finished_at)
grades(id, input_json, scores_json, findings_json, created_at)
playbooks(id, listing_id, hypothesis, variant_a_asset, variant_b_asset, notes)
```

---

## 5. Generation pipeline (Listing Builder)

1. **Intake**: product fields, photos (min 3 angles), brand, platform, language, optional reviews paste and competitor ASIN data.
2. **Product analysis** (vision): extract what the product physically is, colors, materials, text on packaging, included items.
3. **Voice-of-customer analysis**: mine reviews for pains, desires, objections, return reasons, phrases.
4. **Creative strategy**: customer, pain, differentiation vs. alternatives *and doing nothing*, 7-slot AIDA plan, who-it's-not-for signal.
5. **Copy**: title, 5 bullets, description, backend search terms, A+ copy.
6. **Image briefs**: one per slot, composed from strategy and brand.
7. **Image generation**: Nano Banana with product photos as references; 2-3 variants per slot.
8. **QA pass** (vision): checks fidelity to the real product, compliance, garbled text, claim check.
9. **Edit / regenerate / export**.

Default 7-slot plan for **Amazon**:

| Slot | Job (AIDA) | Content |
|---|---|---|
| 1 | Attention | Main image: white background, hero angle |
| 2 | Interest | Core promise + 3 key benefits infographic |
| 3 | Interest | How it works / what's inside |
| 4 | Desire | Lifestyle in real use, target persona |
| 5 | Desire | Us vs. them comparison |
| 6 | Desire | Category proof: specs / ingredients / size chart / dimensions |
| 7 | Action | Trust: guarantee, reviews themes, certifications (only real ones), what's in the box |

Shopify swaps slots 5-7 toward storytelling and reassurance. TikTok Shop uses higher energy and bolder, more candid visuals.

---

## 6. Runtime prompts (what your app sends to Gemini)

Store each as a file in `/server/ai/prompts/`. Use `{{variables}}`. Always request JSON output with a schema for the text steps.

### 6.1 Product analysis (vision)
```
You are an e-commerce product analyst. You are given photos and basic details of one product.
Describe only what is visibly or explicitly true. Do not guess.

Input details: {{product_fields}}

Return JSON:
{
  "product_type": "",
  "category_guess": "",
  "colors": [],
  "materials_visible": [],
  "shape_and_size_cues": "",
  "text_on_packaging": [],
  "included_items": [],
  "distinctive_visual_features": [],
  "must_preserve": ["details an image must never alter: logo placement, label text, color, shape, proportions"],
  "unknowns": ["things you cannot determine from the photos"]
}
```

### 6.2 Voice of customer
```
You are a consumer-insights researcher. Analyze these customer reviews for {{product_title}}.
Reviews:
{{reviews_text}}

Return JSON:
{
  "top_desires": [{"theme":"","evidence_phrases":[""],"frequency":"high|med|low"}],
  "top_pains_solved": [],
  "objections_before_buying": [],
  "return_or_negative_reasons": [],
  "who_loves_it": "",
  "who_should_NOT_buy": "",
  "language_customers_use": ["short phrases worth echoing, paraphrased"],
  "claims_customers_make_that_we_can_use": []
}
Use only what the reviews support. If reviews are missing, return empty arrays and say so in a "note" field.
```

### 6.3 Creative strategy
```
You are a senior e-commerce creative strategist (think Ogilvy-style customer psychology applied to Amazon).
Platform: {{platform}}   Marketplace: {{marketplace}}   Language: {{language}}
Brand profile: {{brand_profile}}
Product analysis: {{product_analysis}}
Voice of customer: {{voc}}
Competitor notes: {{competitors}}

Think strategy before design. Answer:
1. Target customer (one sentence) and the emotional need under the purchase.
2. Their main pain, and what they would do if they did NOT buy (inertia).
3. Three differentiators vs. alternatives, each tied to evidence from input. Mark any not evidenced as "unverified".
4. Top 3 objections and how the gallery should answer each.
5. Who this product is not for, and how to signal it gently.
6. Category-specific must-haves (e.g. supplement facts, size chart, dimensions).
7. A 7-image plan following AIDA. Image 1 = Attention, 2 = Interest, 3-7 move from Desire to Action.
   For {{platform}}: Amazon -> argue why we beat the alternatives beside us. Shopify -> storytelling and reassurance.
   TikTok Shop -> bold, high-energy, authentic.

Return JSON: { "customer":"", "pain":"", "inertia":"", "differentiators":[{"claim":"","evidence":"","verified":true}],
  "objections":[{"objection":"","answered_by_slot":0}], "not_for":"", "category_musts":[],
  "slots":[{"slot":1,"aida":"attention","goal":"","headline":"","supporting_points":[],"visual_concept":"","composition":""}] }
Headlines must be under 7 words. Never invent statistics, awards or certifications.
```

### 6.4 Listing copy (Amazon)
```
You are an Amazon listing copywriter. Write for {{marketplace}} in {{language}}.
Strategy: {{strategy_json}}
Brand voice: {{voice_notes}}
Allowed claims (whitelist, use nothing outside this list): {{claims_whitelist}}
Banned words/claims: {{do_not_say}} plus unsubstantiated superlatives ("best", "#1"), medical/cure claims,
  competitor names, price or promo language, subjective guarantees.

Return JSON:
{
 "title": "<= 200 chars, brand first, then product type, key attributes, size/count; no ALL CAPS, no promo words",
 "bullets": ["5 bullets, each starts with a 2-4 word benefit in CAPS, then the proof/feature; <= 250 chars each"],
 "description": "short, scannable, plain text",
 "backend_search_terms": "<= 249 bytes, space-separated, no repeats of title words, no brand/competitor names",
 "keywords_used": [],
 "claims_needing_verification": []
}
Lead each bullet with what the customer gets. Address objections from the strategy.
```

### 6.5 Image brief composer (turns a strategy slot into a Nano Banana prompt)
```
You write prompts for an image-generation model that is given the real product photos as references.
Slot: {{slot_json}}   Platform: {{platform}}   Brand: {{brand_profile}}
Product must-preserve list: {{must_preserve}}
Mode: {{text_mode}}   // "with_text" or "textless_for_overlay"

Write ONE prompt (120-200 words) covering: aspect ratio (1:1), scene, camera angle and lens feel, lighting,
product placement and scale, background, color palette from the brand, and for with_text mode the exact
headline and short labels in quotes, font style description, and placement.
For textless mode: explicitly leave clean empty areas where text will be added and say "no text, no logos, no icons".
Always include: "Reproduce the product exactly as in the reference photos: same shape, color, label text and proportions. Do not add or remove parts."
Return only the prompt.
```

### 6.6 Main image prompt (fixed template, fill variables)
```
Use the reference photos of this product. Create a professional Amazon main image: the exact same product,
{{hero_angle}}, centered on a pure white background (RGB 255,255,255), soft realistic contact shadow,
product filling about 85% of a square frame, sharp focus, true-to-life color, studio lighting.
No text, no logos or badges added, no props, no extra items, no watermark.
Preserve all packaging text and the shape exactly.
```

### 6.7 Vision QA for each generated image
```
You are a strict QA reviewer. Compare the generated image to the reference product photos.
Slot: {{slot}}  Rules: {{platform_rules}}  Allowed claims: {{claims_whitelist}}
Return JSON: {
 "product_fidelity": {"score_0_10":0,"differences":[]},
 "text_issues": [{"text_seen":"","problem":"garbled|misspelled|unreadable"}],
 "compliance_issues": [],
 "unsupported_claims_in_image": [],
 "legible_at_thumbnail": true,
 "verdict": "pass|regenerate|fix_in_editor",
 "regenerate_hint": "one sentence to add to the prompt"
}
Be harsh on any change to the product itself.
```

### 6.8 A+ content
```
Create Amazon A+ Content for {{product_title}} using strategy {{strategy_json}} and brand {{brand_profile}}.
Plan 5 modules: (1) brand/hero banner, (2) key benefits row (4 items), (3) comparison chart vs generic alternatives (no competitor names),
(4) lifestyle/usage story, (5) FAQ or specs/guarantee.
For each module return: module_type, headline (<= 8 words), body (<= 40 words), image_brief (textless-friendly), alt_text (<= 100 chars).
Do not repeat the gallery word for word. Use only whitelisted claims.
Return JSON array.
```

### 6.9 Listing Grader
```
You are a conversion-focused Amazon listing auditor. Score this listing using the rubric.
Input: title, bullets, description, image descriptions or images, review summary, price, category.
Rubric (weights): Main image click-appeal 20, Supporting images story/sequence 25, Copy (title/bullets) 20,
Trust & reviews 15, Objection handling & return prevention 10, Mobile legibility 10.
Return JSON: { "total":0, "breakdown":[{"area":"","score":0,"max":0,"why":""}],
 "bottleneck":"CTR|CVR|trust|none", "top_3_fixes":[""], "creative_director_note":"3-4 sentences, specific, blunt" }
Be specific to this product. No generic advice.
```

### 6.10 Spot Edit (image-to-image)
```
Edit the provided image. Change ONLY: {{single_change}}.
Keep everything else pixel-identical: product, layout, text, colors, lighting, background.
```

### 6.11 Clone modes
```
Reference (master) images: [attached]. Target product photos: [attached]. Mode: {{mode}}.
variant  -> keep layout, copy structure and style; swap product variant ({{variant_detail}}) and any variant-specific elements (e.g. flavor visuals).
translate -> keep design; translate all on-image text to {{language}}, adapt units and idioms for {{marketplace}}.
catalog  -> same brand look and story structure; reinterpret for the new product, rewriting copy from the new product's facts.
inspire  -> extract style only (palette, typography feel, composition rhythm) from the reference and apply to the new product and brand; do not copy their logos, text or protected elements.
```

### 6.12 Playbook / A-B ideas
```
Given this listing and its grader findings, propose 5 testable hypotheses.
For each: what to change (one variable), why it should work (tie to a finding), expected metric (CTR or CVR),
how to run it (Amazon Manage Your Experiments, or Shopify A/B), and what result would make you keep it.
```

---

## 7. Build prompts for Antigravity (paste in order)

> **Note:** Phases 1, 5, 12 and 13 below are superseded by the replacement prompts in Section 1A, which match the real Pixii layout from the screenshots. Use those four instead. All other phases still apply. Phase 13 below (Factory) is folded into Scale > Runs batch mode; Playbooks and Labs move into the 1A Phase 13 prompt.

Paste each into Antigravity's agent. Ask it to plan first, then implement, then run and test. Only move on once the previous phase works.

### Phase 0: project rules (create `AGENTS.md` / workspace rules)
```
Project: "Listing Studio", a local-only web app that generates Amazon listings (strategy, copy, 7 images, A+ content) with the Gemini API.
Rules:
- Stack: Next.js App Router + TypeScript + Tailwind + shadcn/ui, SQLite with Drizzle, react-konva for the editor, sharp for image ops.
- All AI calls go through /server/ai/gemini.ts. Model IDs come from env vars GEMINI_TEXT_MODEL and GEMINI_IMAGE_MODEL. Never hard-code them.
- Text steps must request structured JSON and validate it with zod. Retry once on invalid JSON.
- Prompts live as markdown files in /server/ai/prompts with {{variable}} templating.
- Long work runs as jobs in a jobs table processed by a separate worker; the UI polls progress.
- Never scrape Amazon. Product data comes from manual input, uploads, or a pluggable provider interface.
- Log token usage and estimated cost per call; enforce MAX_COST_PER_RUN from env.
- Keep files under data/ (gitignored). No cloud services, no auth: single local user.
- Write small, typed modules. Add a README with run steps.
```

### Phase 1: scaffold and shell
```
Scaffold the project per AGENTS.md. Build the app shell with a left sidebar: Dashboard, Listing Builder, Editor, Brands, Clone & Scale, Factory, Grader, Playbooks, Settings. Each route renders a placeholder page. Add Settings with fields for GEMINI_API_KEY, text model ID, image model ID, output folder, and a "Test connection" button that calls the text model and the image model once. Add npm scripts: dev, worker, start:all.
```

### Phase 2: database and jobs
```
Implement the Drizzle schema for brands, products, listings, assets, aplus_modules, jobs, grades, playbooks (fields as in the spec I'm providing below). Add migrations, query helpers, and a worker that polls the jobs table every 2 seconds, runs a handler by job type, updates progress, and stores errors. Add a /api/jobs/:id endpoint and a React hook useJob(id).
[paste Section 4 of this file]
```

### Phase 3: Gemini service layer
```
Build /server/ai/gemini.ts using @google/genai with four functions: generateText, generateJSON(schema), analyzeImages (vision with multiple images), and generateImage (text prompt plus optional reference images, returns PNG buffer; support aspect ratio and n variants). Include retry with backoff, timeouts, cost logging, and a mock mode (MOCK_AI=true returns placeholder JSON and a gray PNG) so I can test the UI without spending money.
```

### Phase 4: Brands
```
Build the Brands tab: create/edit brand with name, logo upload, color palette (hex list), fonts (Google Font names, preload them for the editor), voice notes, do-not-say list, allowed claims/certifications list. Show a live preview card. Provide getBrandProfile(brandId) returning a compact JSON used in prompts.
```

### Phase 5: Listing Builder, product intake
```
Build step 1 of Listing Builder: choose brand, platform (Amazon / Amazon mobile main / Shopify / TikTok Shop), marketplace, language; product title, bullets, description, category, price; drag-and-drop upload of 3-9 product photos; paste box for customer reviews; optional competitor listings (paste title/bullets/images). Save as a product and listing in draft. Add a stepper (Intake > Strategy > Copy > Images > A+ > Export).
```

### Phase 6: Strategy
```
Implement step 2. Create prompt files 6.1 product-analysis, 6.2 voice-of-customer, 6.3 creative-strategy (from the spec below). Create the job "build_strategy" that runs them in order and saves strategy_json. Build the UI: show analysis, VoC themes, and an editable 7-slot plan (drag to reorder, edit headline/concept, lock a slot). A "Regenerate strategy" button. Show an "unverified claims" warning list.
[paste Sections 6.1-6.3]
```

### Phase 7: Copy
```
Implement step 3 with prompt 6.4. Show title (live char counter vs 200), 5 bullets (counter vs 250), description, backend terms (byte counter vs 249). Add a claims checker that highlights any phrase not on the brand's allowed-claims list or on the banned list. Allow per-field regenerate and manual edit. Version history per field.
[paste Section 6.4]
```

### Phase 8: Image generation
```
Implement step 4. Prompt 6.5 composes a prompt per slot; slot 1 uses the fixed main-image template 6.6. Job "generate_images": for each slot generate N variants (default 2) using product photos as references, save assets with prompt and model, then run QA prompt 6.7 on each and store the verdict. UI: grid of 7 slots with variant picker, per-slot "regenerate with note", compare to original photo, QA badges (pass / fix in editor / regenerate), a toggle for text mode (model renders text vs. textless for overlay). For slot 1, run a sharp-based check that the border pixels are pure white and the product occupies about 85% of the frame, and flag failures.
[paste Sections 6.5-6.7]
```

### Phase 9: Editor
```
Build the Editor with react-konva. Open any asset. Features: layers panel; text layers using brand fonts and colors; image layers; drag, resize, rotate; align guides; lock/hide; "Convert to layers" which, for textless assets, creates editable text layers from the slot's headline and supporting points at suggested positions; "Spot Edit" which sends a masked or described single change via prompt 6.10 and stores the result as a new version; background removal for product images; undo/redo; export PNG at 2000x2000 plus a 1000x1000 copy. Save layers_json on the asset.
```

### Phase 10: A+ Content
```
Implement step 5 with prompt 6.8: 5 modules with copy and image briefs, generated image per module in the correct banner aspect ratio (make dimensions configurable and show a note to verify them in Seller Central's A+ editor). Preview as a stacked page layout. Edit in the Editor. Export each module as PNG plus a copy.txt.
```

### Phase 11: Grader
```
Build the Grader tab with prompt 6.9. Input: pasted listing text plus uploaded screenshots/images (manual input only, no scraping). Output: total score, breakdown bars, bottleneck label, top 3 fixes, creative-director note. Save to grades. Add a "Fix with Listing Builder" button that pre-fills a new listing from the findings. Add compare mode: two listings side by side.
```

### Phase 12: Clone & Scale
```
Build Clone & Scale with four modes: Variant, Translate, Catalog, Inspire (prompt 6.11). Pick a master listing, pick or create target product(s), choose mode, optional extra instructions. The job reuses each master image as a reference and generates the matching asset for the new product, and rewrites copy for Translate/Catalog. For Inspire, ignore the source brand's logos and text and use style only. Show a before/after grid.
[paste Section 6.11]
```

### Phase 13: Factory
```
Build the Factory tab: upload a CSV (asin/title, bullets, image URLs or local paths, brand, platform, language) or choose multiple products. Pick Design (from scratch) or Clone (from a master). Enqueue one job per product, run N in parallel (env FACTORY_CONCURRENCY, default 2), show a table with per-row status, cost, retry, and open-in-builder. Add a global cost cap and a pause button. Export a ZIP per listing with folder structure: /{asin}/images, /copy.txt, /aplus.
```

### Phase 14: Playbooks and Export
```
Playbooks tab: from a listing or grade, generate hypotheses with prompt 6.12 and save them. Export: for any listing, produce a ZIP with numbered images (01_main.png, 02_...), listing_copy.txt and listing_copy.json, aplus folder, and a one-page strategy summary PDF.
```

### Phase 15: Hardening
```
Review the whole app. Add: error boundaries, empty states, loading skeletons, a cost summary page, keyboard shortcuts in the editor, a seed script with a demo product, unit tests for char/byte counters and the white-background check, and a README with setup, env vars, and troubleshooting. Run the app in MOCK_AI mode and fix everything that breaks, then run one real end-to-end listing and report the cost.
```

---

## 8. Suggested build order if you want something working this week

1. Phases 1-3 (shell, DB, Gemini wrapper)
2. Phase 5 intake, Phase 6 strategy, Phase 7 copy (a copy-only tool is already useful)
3. Phase 8 main image plus 6 gallery images
4. Phase 9 editor (text overlay mode first)
5. Grader, then A+, then Clone, then Factory

## 9. Reference sources

- Pixii API page (listing_builder and scale endpoints, clone modes, 7 images per listing): https://pixii-website.pages.dev/api
- Founder interview (AIDA sequencing, strategy layer, factory model, grader, Deep Strategy): https://ecommercefastlane.com/podcast/episode-485/
- Plan and feature list (Listing Builder, Brand profile, A+, Make it Mine, Spot Edit, Playbooks, Clone, Steal the Look, Factory): https://www.getapp.com/all-software/a/pixii/
- G2 feature summary: https://www.g2.com/sellers/pixii
