// Browser management service using Playwright
// Singleton pattern for browser lifecycle management

import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { config } from '../config/environment.config';
import { loggingService } from './logging.service';
import { BROWSER_CONFIG, TIMEOUTS } from '../config/constants.config';
import { ApplicationError } from '../errors/application.error';
import { ERROR_CODES, HTTP_STATUS } from '../config/constants.config';

export class BrowserService {
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private page: Page | null = null;

  /**
   * Initializes browser, context, and page
   */
  async initialize(): Promise<Page> {
    loggingService.info('Initializing browser...');

    try {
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
        viewport: {
          width: BROWSER_CONFIG.VIEWPORT_WIDTH,
          height: BROWSER_CONFIG.VIEWPORT_HEIGHT,
        },
        userAgent: BROWSER_CONFIG.USER_AGENT,
        locale: BROWSER_CONFIG.LOCALE,
        timezoneId: BROWSER_CONFIG.TIMEZONE,
      });

      this.page = await this.context.newPage();
      this.page.setDefaultTimeout(TIMEOUTS.PAGE_LOAD);

      loggingService.info('Browser initialized successfully', {
        headless: config.scraper.headless,
      });

      return this.page;
    } catch (error) {
      throw new ApplicationError(
        'Failed to initialize browser',
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODES.BROWSER_ERROR,
        false,
        { originalError: error instanceof Error ? error.message : 'Unknown' }
      );
    }
  }

  /**
   * Gets the current page instance
   */
  getPage(): Page {
    if (!this.page) {
      throw new ApplicationError(
        'Browser not initialized. Call initialize() first.',
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODES.BROWSER_ERROR,
        false
      );
    }
    return this.page;
  }

  /**
   * Checks if browser is initialized
   */
  isInitialized(): boolean {
    return this.browser !== null && this.page !== null;
  }

  /**
   * Closes browser and cleans up resources
   */
  async close(): Promise<void> {
    loggingService.info('Closing browser...');

    try {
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

      loggingService.info('Browser closed successfully');
    } catch (error) {
      loggingService.error('Failed to close browser', {
        error: error instanceof Error ? error.message : 'Unknown',
      });
    }
  }
}

// Export singleton instance
export const browserService = new BrowserService();
