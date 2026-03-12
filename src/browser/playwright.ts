import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { config } from '../config/env';
import { logger } from '../utils/logger';

export class BrowserManager {
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private page: Page | null = null;

  async initialize(): Promise<Page> {
    logger.info('Initializing browser...');

    this.browser = await chromium.launch({
      headless: config.scraper.headless,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--disable-gpu',
      ],
    });

    this.context = await this.browser.newContext({
      viewport: { width: 1920, height: 1080 },
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      locale: 'en-US',
      timezoneId: 'America/New_York',
    });

    this.page = await this.context.newPage();
    this.page.setDefaultTimeout(config.scraper.timeout);

    logger.info(`Browser initialized (headless: ${config.scraper.headless})`);
    return this.page;
  }

  getPage(): Page {
    if (!this.page) {
      throw new Error('Browser not initialized. Call initialize() first.');
    }
    return this.page;
  }

  async screenshot(filename: string): Promise<void> {
    if (this.page) {
      await this.page.screenshot({ path: `./screenshots/${filename}`, fullPage: true });
      logger.debug(`Screenshot saved: ${filename}`);
    }
  }

  async close(): Promise<void> {
    logger.info('Closing browser...');

    if (this.page) {
      await this.page.close();
      this.page = null;
    }

    if (this.context) {
      await this.context.close();
      this.context = null;
    }

    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }

    logger.info('Browser closed');
  }

  isInitialized(): boolean {
    return this.browser !== null && this.page !== null;
  }
}

export const browserManager = new BrowserManager();
