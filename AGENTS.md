# Project Rules: Listing Studio

- **Project**: "Listing Studio", a local-only web app that generates Amazon listings (strategy, copy, 7 images, A+ content) using the Gemini API.
- **Stack**: Next.js App Router + TypeScript + Tailwind + shadcn/ui, SQLite with Drizzle, react-konva for the editor, sharp for image ops.
- **AI Calls**: All AI calls go through `/server/ai/gemini.ts`. Model IDs come from env vars `GEMINI_TEXT_MODEL` and `GEMINI_IMAGE_MODEL`. Never hard-code them.
- **Structured Output**: Text steps must request structured JSON and validate it with zod.
- **Prompts**: Prompts live as markdown files in `/server/ai/prompts`.
- **Async Execution**: Long work runs as jobs in a jobs table processed by a separate worker.
- Product data comes from a pluggable "product provider" system with two providers:
  1. "scraper": given an ASIN or Amazon URL, fetch the product page using Playwright (headless browser) and extract title, brand, bullets, description, price, category, rating, review count, image URLs, and any visible top reviews. Download the images into the project's data folder.
  2. "manual": the user types or pastes the details and uploads photos.
- The scraper must be slow and gentle: one product at a time, a random 2-5 second delay between page loads, a realistic browser user-agent, and no parallel scraping.
- If the scraper hits a CAPTCHA, a block page, or finds no title, it must fail cleanly with a clear message like "Amazon blocked this request. Paste the details manually instead", and open the manual form with any partial data already filled in.
- The user can always edit scraped data before it is used.
- Keep the provider interface generic so another source (such as a paid data API) can be added later.
- **Usage & Budgeting**: Log token usage and estimated cost per call. Enforce `MAX_COST_PER_RUN` from env.
- **Local Isolation**: Single local user, no login, no cloud services. Files go in `/data` (gitignored).
- **Phased Implementation**: Build one phase at a time and wait for my approval before starting the next.
- Every place in the app where a user uploads a file (logos, product photos, brand PDFs, reference images, CSVs) must use ONE shared reusable component called FileDropzone. It supports drag and drop, click to browse, paste from clipboard for images, multiple files where relevant, file type and size limits, thumbnail previews, a remove button, and clear error messages. Never use a plain file input anywhere else.
- All UI colors, radii, shadows, spacing and fonts must come from the central theme design tokens. Never hardcode colors or use raw hex values in components. Every new screen must work in all three themes (Light, Seller Green, Night). Image review areas always use a neutral backdrop.

## Pipeline and model policy

Pipeline, three layers:
1) Ingestion: product ASIN or URL through the scraper provider (product data plus reviews), with manual entry as fallback; brand guidelines and assets through the PDF import into a Brand Context Engine.
2) Reasoning and strategy: review grounding and voice of customer; conversion strategy and objection handling; Amazon-compliant copy synthesis with strict character and byte limits and a claims checker.
3) Creative assets: product photo cutout; hero shot and directed edit through the active image provider; A+ and feed infographics rendered from HTML/CSS templates to PNG with Playwright; high-resolution upscale.

Model policy: use Gemini models only, through the provider layer in /server/ai. Review grounding uses the fast Gemini Flash model. Strategy, objection handling and copy use GEMINI_TEXT_MODEL (Pro) with automatic fallback to GEMINI_TEXT_FALLBACK_MODEL (Flash). Do not add OpenAI, Anthropic or other text model integrations.

Pluggable stages, each behind a small provider interface with a lightweight default:
- Cutout provider: default is a local JavaScript background-removal library; a BiRefNet provider can be added later.
- Upscale provider: default is sharp resizing to at least 1000px on the long side; Real-ESRGAN or SeedVR can be added later.
- Brand Context Engine: default builds a compact structured JSON of the brand (colors, fonts, voice, allowed claims, banned words, style notes) that is injected into every prompt; embeddings or chunk retrieval are an optional upgrade for long brand documents.
- Image provider: manual (default), cloudflare, gemini_api.
