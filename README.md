# GotFlowers POS Admin Scraper

A production-ready browser automation service for extracting order data from the GotFlowers POS admin portal.

## Features

- Automated login to GotFlowers admin portal
- Order data extraction (order number, buyer name, phone, address, dates)
- Retry mechanism with configurable attempts
- JSON file output with timestamps
- Optional cron scheduling for automated runs
- Comprehensive logging
- Headless/visible browser toggle
- Clean modular architecture

## Project Structure

```
src/
├── config/
│   └── env.ts           # Environment configuration
├── browser/
│   └── playwright.ts    # Browser management
├── services/
│   ├── auth.service.ts  # Login/logout handling
│   └── orders.service.ts # Orders business logic
├── scrapers/
│   └── orders.scraper.ts # DOM scraping logic
├── types/
│   └── order.ts         # TypeScript interfaces
├── utils/
│   ├── logger.ts        # Winston logger
│   └── retry.ts         # Retry utility
└── index.ts             # Main entry point
```

## Prerequisites

- Node.js >= 18.0.0
- npm or yarn

## Installation

1. Clone the repository:
```bash
cd gotflower-scrape
```

2. Install dependencies:
```bash
npm install
```

3. Install Playwright browsers:
```bash
npx playwright install chromium
```

4. Create environment file:
```bash
cp .env.example .env
```

5. Edit `.env` with your credentials:
```env
GOTFLOWERS_URL=https://admin.gotflowers.com
GOTFLOWERS_EMAIL=your-email@example.com
GOTFLOWERS_PASSWORD=your-password
```

## Usage

### Development Mode

Run with ts-node (no build required):
```bash
npm run dev
```

### Production Mode

Build and run:
```bash
npm run build
npm start
```

### Run with Visible Browser

For debugging, run with browser visible:
```bash
npm run start:visible
```

Or set in `.env`:
```env
HEADLESS=false
```

### Scheduled Mode

Enable cron scheduling in `.env`:
```env
CRON_ENABLED=true
CRON_SCHEDULE=*/5 * * * *  # Every 5 minutes
```

Then run:
```bash
npm start
```

## Configuration Options

| Variable | Description | Default |
|----------|-------------|---------|
| `GOTFLOWERS_URL` | Portal base URL | Required |
| `GOTFLOWERS_EMAIL` | Login email | Required |
| `GOTFLOWERS_PASSWORD` | Login password | Required |
| `HEADLESS` | Run browser headless | `true` |
| `TIMEOUT_MS` | Page timeout in ms | `30000` |
| `RETRY_ATTEMPTS` | Max retry attempts | `3` |
| `RETRY_DELAY_MS` | Delay between retries | `2000` |
| `OUTPUT_DIR` | Output directory | `./output` |
| `OUTPUT_FILENAME` | Output filename | `orders.json` |
| `CRON_ENABLED` | Enable scheduling | `false` |
| `CRON_SCHEDULE` | Cron expression | `*/5 * * * *` |
| `LOG_LEVEL` | Log level | `info` |

## Output Format

Orders are saved as JSON:

```json
{
  "success": true,
  "orders": [
    {
      "orderNumber": "12345",
      "buyerName": "John Doe",
      "phone": "555-123-4567",
      "deliveryAddress": "123 Main St, City, ST 12345",
      "orderDate": "2024-01-15",
      "deliveryDate": "2024-01-16"
    }
  ],
  "scrapedAt": "2024-01-15T10:30:00.000Z",
  "totalOrders": 1
}
```

## Programmatic Usage

```typescript
import { GotFlowersScraper } from './src';

async function example() {
  const scraper = new GotFlowersScraper();

  await scraper.initialize();
  const result = await scraper.run();

  console.log(result.orders);

  await scraper.cleanup();
}
```

## Extending the Scraper

### Adding New Scrapers

1. Create a new scraper in `src/scrapers/`:
```typescript
// src/scrapers/products.scraper.ts
import { Page } from 'playwright';

export class ProductsScraper {
  constructor(private page: Page) {}

  async scrapeProducts() {
    // Implementation
  }
}
```

2. Create a service in `src/services/`:
```typescript
// src/services/products.service.ts
import { ProductsScraper } from '../scrapers/products.scraper';

export class ProductsService {
  // Implementation
}
```

### Adjusting Selectors

The scraper uses multiple selector strategies to handle different page structures. Update selectors in the respective scraper files if the portal changes.

## Troubleshooting

### Login Fails

1. Verify credentials in `.env`
2. Run with `HEADLESS=false` to see the browser
3. Check logs in `./logs/`

### No Orders Found

1. Ensure you're logged in successfully
2. Verify the orders page URL
3. Update selectors if page structure changed

### Timeout Errors

Increase timeout:
```env
TIMEOUT_MS=60000
```

## Security Notes

- Never commit `.env` file
- Store credentials securely
- Use environment variables in production
- The scraper only reads data (no form submissions)

## License

ISC
