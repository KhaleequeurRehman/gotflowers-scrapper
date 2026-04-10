# GotFlowers Scraper

Browser automation service that scrapes orders from the GotFlowers POS admin portal, creates Onfleet delivery tasks, and persists order data to a PostgreSQL database.

## What it does

1. Logs into the GotFlowers admin portal via Playwright
2. Fetches today's delivery orders incrementally (only new orders since last run)
3. Fetches full order details for each new order
4. Creates an Onfleet task for each order
5. Saves orders to the database with the Onfleet task ID
6. Cleans up scrape logs older than the configured retention period

## Project Structure

```
src/
├── config/
│   ├── constants.config.ts     # App constants (timeouts, API URLs, error codes)
│   ├── database.config.ts      # Prisma client singleton
│   └── environment.config.ts   # Zod-validated env config
├── database/
│   └── repositories/
│       ├── logs.repository.ts   # Scrape log DB operations
│       └── orders.repository.ts # Order DB operations
├── errors/
│   └── application.error.ts    # Custom error class
├── models/
│   └── order.model.ts          # Zod validation schemas
├── services/
│   ├── api-client.service.ts   # GotFlowers API calls
│   ├── auth.service.ts         # Login/logout
│   ├── browser.service.ts      # Playwright browser lifecycle
│   ├── logging.service.ts      # Winston logger + DB log persistence
│   ├── onfleet.service.ts      # Onfleet task creation and retrieval
│   └── orders.service.ts       # Order fetch, parse, and orchestration
├── types/
│   ├── config.types.ts         # AppConfig interfaces
│   ├── database.types.ts       # DB input types
│   ├── onfleet.types.ts        # Onfleet API types
│   └── order.types.ts          # Order interfaces
├── utils/
│   ├── date.util.ts            # Date formatting helpers
│   ├── error.util.ts           # Error message extraction
│   ├── html.util.ts            # HTML cleaning
│   └── retry.util.ts           # withRetry utility
└── index.ts                    # Main orchestrator
```

## Prerequisites

- Node.js >= 18.0.0
- PostgreSQL
- Onfleet account with API key

## Installation

```bash
npm install
npx playwright install chromium
cp .env.example .env
```

Edit `.env` with your credentials, then run the database migration:

```bash
npx prisma migrate deploy
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `GOTFLOWERS_URL` | Portal base URL | Required |
| `GOTFLOWERS_EMAIL` | Login email | Required |
| `GOTFLOWERS_PASSWORD` | Login password | Required |
| `HEADLESS` | Run browser headless | `true` |
| `RETRY_ATTEMPTS` | Max retry attempts | `3` |
| `RETRY_DELAY_MS` | Delay between retries ms | `2000` |
| `DATABASE_URL` | PostgreSQL connection string | Required |
| `ONFLEET_API_KEY` | Onfleet API key | Required |
| `LOG_LEVEL` | Winston log level | `info` |
| `LOG_RETENTION_DAYS` | Log file retention | `7d` |

## Usage

```bash
# Development
npm run dev

# Production
npm run build && npm start

# Visible browser (for debugging)
HEADLESS=false npm run dev
```
