# Listing Studio

Listing Studio is a local application for generating comprehensive product listings
using the Gemini API. It handles strategy, copy generation, image plans, and A+ content.

## Features

- Pluggable intake via gentle scraping or manual entry
- Conversion strategy and objection handling
- Compliant listing copy synthesis with strict byte/char checks
- Visual concept generation and layer-based editing
- A+ content module generator
- Utility Labs (Listing Grader, Packaging Ideas, Multi-Variant Scale)

## Preview

*(Screenshots coming soon)*

## Quick Setup

1. Clone the repository:
   ```bash
   git clone https://github.com/bhawar-babatunde/marketplace-listing-studio.git
   cd marketplace-listing-studio
   ```
2. Install packages:
   ```bash
   npm install
   ```
3. Configure settings:
   ```bash
   cp .env.example .env
   ```
   > **Windows note**: On Windows, copy `.env.example` to `.env` in File Explorer (the `cp` command does not work in Command Prompt). In PowerShell, you can use `Copy-Item .env.example .env`, or `copy .env.example .env` in Command Prompt.

4. Get a Gemini API key (Optional):
   - Obtain a key from [Google AI Studio](https://aistudio.google.com/) and paste it into `GEMINI_API_KEY` in `.env`.
   - **Recommended**: Start with `MOCK_AI=true` (set by default in `.env.example`) to explore and test the entire UI and workflow offline without calling live APIs or incurring costs.

5. Launch application and worker:
   ```bash
   npm run start:all
   ```
   Visit http://localhost:3000 to get started.

## Gemini Free-Tier Notice

When using Gemini API keys on free-tier allocations, prompts and inputs may be reviewed
by Google to improve products under Google's terms. For confidential catalog data, consider
using a paid Google Cloud Gemini key or testing with `MOCK_AI=true`.

## Scraping Guidelines

Automated data retrieval is provided strictly for your own internal product research:
- Adhere to the relevant marketplace terms of service.
- Never attempt to bypass access barriers, logins, or CAPTCHA pages.
- If a page cannot be retrieved automatically, use the manual intake form.

## Disclaimer

Listing Studio is an independent tool and is not affiliated with, endorsed by, or sponsored
by Amazon, Shopify, Pixii, Google, or any third-party brands.