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

![Listing Studio Screenshot](screenshot.png)

## Quick Setup

1. Clone the repository:
   ```bash
   git clone <repo-url>
   cd listing-studio-template
   ```
2. Install packages:
   ```bash
   npm install
   ```
3. Configure settings:
   ```bash
   cp .env.example .env
   ```
4. Launch application and worker:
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