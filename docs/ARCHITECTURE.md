# Architecture Guide

Listing Studio is a local-first web application designed to synthesize marketplace product listings, creative assets, and A+ content using structured AI generation. This guide outlines the system design, core pipelines, data model, and extension interfaces for contributors.

---

## 1. Core Pipeline

The listing generation workflow progresses through six stages:

```
[1. Ingestion] -> [2. Strategy] -> [3. Copy Synthesis] -> [4. Creative Assets] -> [5. QA & Audit] -> [6. Export]
```

### 1. Ingestion
- **Product Intake**: Product data is obtained via pluggable providers:
  - **Scraper Provider**: Uses Playwright to extract title, bullets, description, specifications, high-res photos, and visible customer reviews. Runs sequentially with random delays to respect marketplace rate limits. If a block page or CAPTCHA is detected, it fails gracefully and populates the manual form with any partial data.
  - **Manual Provider**: Direct user input and photo upload via a unified dropzone.
- **Brand Context Engine**: Extracts voice rules, color palettes, allowed claims, and prohibited terms from uploaded PDF brand guides or manual inputs.

### 2. Reasoning & Strategy
- **Voice of Customer (VoC)**: Customer reviews are analyzed to surface dominant praise points, frequent complaints, and unmet needs.
- **Conversion Strategy**: Formulates objection-handling angles and maps them to an 8-slot creative plan following the AIDA (Attention, Interest, Desire, Action) framework:
  - Slot 1: Hero presentation
  - Slots 2-4: Key features, differentiated mechanism, and technical validation
  - Slots 5-6: Lifestyle and in-use applications
  - Slot 7: Trust assurance, certification, or complete package layout

### 3. Copy Synthesis
- Synthesizes titles, key feature bullets, descriptions, and backend search terms.
- Enforces character counts and strict byte-length limits (e.g., 200 bytes for backend search terms).
- Validates output using Zod schemas to ensure valid structured JSON responses.

### 4. Creative Assets & Visual Editor
- Generates tailored prompts for each slot based on product photos and brand style guidelines.
- Provides canvas-based editing via Konva: layer manipulation, text overlays, badges, and cutout overlays.
- HTML/CSS templates render infographics and A+ content modules to high-resolution PNGs via headless Playwright.

### 5. QA & Compliance Checking
- Verifies image dimensions, white-background standards, and visual clarity.
- Cross-references generated copy claims against the brand's allowed claims database, flagging unverified statements as "needs proof".

### 6. Export
- Packages listings into a standardized ZIP structure:
  - Numbered image assets (`01_main.png`, `02_feature.png`, etc.)
  - Copy formats (`listing_copy.txt` and `listing_copy.json`)
  - A+ content folder containing rendered modules and metadata
  - One-page strategy and claims audit summary

---

## 2. Model Policy

- **Text Inference**: Handled exclusively via `/server/ai/gemini.ts`.
  - Primary reasoning, strategy, objection handling, and copy synthesis use `GEMINI_TEXT_MODEL` (default: `gemini-2.5-pro`).
  - Automatic fallback chain reroutes to `GEMINI_TEXT_FALLBACK_MODEL` (default: `gemini-2.5-flash`) upon rate limits or latency thresholds.
  - Fast review grounding uses the Flash model.
  - Structured output is enforced using schema validation.
- **Image Generation**: Supported via pluggable providers:
  - `manual` (default): Placeholder prompts and manual asset uploads.
  - `cloudflare`: Cloudflare Workers AI using Flux models.
  - `gemini_api`: Google Imagen models (`imagen-3.0-generate-002`).
- **Cost & Token Tracking**: All AI invocations record prompt tokens, completion tokens, model IDs, and estimated costs in the local database.

---

## 3. Pluggable Provider Interfaces

Each modular stage sits behind a clean TypeScript interface:

### Product Data Provider (`server/providers/product`)
```typescript
export interface ProductProvider {
  scrapeProduct(identifier: string): Promise<StandardProductData>;
}
```

### Background Cutout Provider (`server/services/editor`)
```typescript
export interface CutoutProvider {
  removeBackground(imageBuffer: Buffer): Promise<Buffer>;
}
```

### Upscale Provider (`server/services/editor`)
```typescript
export interface UpscaleProvider {
  upscale(imageBuffer: Buffer, targetWidth: number): Promise<Buffer>;
}
```

### Brand Context Engine (`server/services/brand`)
```typescript
export interface BrandContextProvider {
  extractContext(pdfBuffer: Buffer): Promise<BrandGuidelinesJSON>;
}
```

---

## 4. Data Model

The application uses SQLite managed through Drizzle ORM (`server/db/schema.ts`):

| Table | Description |
|---|---|
| `brands` | Brand identity, colors, typography, voice guidelines, allowed claims, and banned terms. |
| `products` | Scraped or manually entered catalog data, bullet points, specifications, ratings, and customer reviews. |
| `listings` | Generated listing projects, strategy JSON, synthesized copy, platform target, and status. |
| `assets` | Visual assets per slot (1-7), variant records, prompt briefs, layer metadata, and costs. |
| `aplus_modules` | A+ content module positions (1-5), module types, copy, and associated image assets. |
| `jobs` | Background job queue records tracking progress, statuses, and payload parameters. |
| `grades` | Listing audit results, competitor comparisons, and bottleneck assessments. |
| `runs` | Scale expansion jobs (variant generation, language translation, cross-product adapters). |
| `playbooks` | Creative testing hypotheses, A/B variant pairs, and experiment tracking. |
| `scraped_cache` | 24-hour cache for scraped marketplace listings and reviews. |

---

## 5. Adding a New Provider

To introduce a new provider (e.g., an external data API, an alternate image generator, or an AI cutout service):

1. **Define the Provider File**:
   Create a new file under `server/providers/<domain>/<provider_name>.ts`.

2. **Implement the Contract**:
   Ensure the class or function conforms to the domain's provider interface.
   ```typescript
   import { CutoutProvider } from './types';

   export class CustomCutoutProvider implements CutoutProvider {
     async removeBackground(imageBuffer: Buffer): Promise<Buffer> {
       // Implement custom background removal logic
       return processedBuffer;
     }
   }
   ```

3. **Register in Factory**:
   Update the factory function in `server/providers/<domain>/index.ts` to instantiate the provider based on environment variables or settings.

4. **Add Configuration**:
   Update `.env.example` with any required environment variables and document the provider options in this guide.
