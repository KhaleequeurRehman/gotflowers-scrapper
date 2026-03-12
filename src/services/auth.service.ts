import { Page } from 'playwright';
import { config } from '../config/env';
import { logger } from '../utils/logger';
import { LoginCredentials } from '../types/order';

export class AuthService {
  private page: Page;
  private isLoggedIn: boolean = false;

  constructor(page: Page) {
    this.page = page;
  }

  async login(credentials?: LoginCredentials): Promise<boolean> {
    const username = credentials?.email || config.gotflowers.email;
    const password = credentials?.password || config.gotflowers.password;
    const baseUrl = config.gotflowers.url;

    logger.info('Starting login process...');

    try {
      // Navigate to login page (base URL for this portal)
      logger.debug(`Navigating to: ${baseUrl}`);
      await this.page.goto(baseUrl, { waitUntil: 'networkidle' });

      // Wait for login form to be visible - look for username input with dynamic ID
      await this.page.waitForSelector('input[id^="user_"], input[type="password"]', {
        timeout: config.scraper.timeout,
      });

      logger.debug('Login form loaded');

      // Fill username field - uses dynamic ID starting with "user_"
      const usernameSelector = await this.findSelector([
        'input[id^="user_"]',
        'input[name="username"]',
        'input[name="user"]',
        'input[type="text"]:first-of-type',
      ]);

      if (!usernameSelector) {
        throw new Error('Could not find username input field');
      }

      await this.page.locator(usernameSelector).fill(username);
      logger.debug('Username filled');

      // Fill password field
      const passwordSelector = await this.findSelector([
        'input[type="password"]',
        'input[name="password"]',
        '#password',
        'input[placeholder*="password" i]',
      ]);

      if (!passwordSelector) {
        throw new Error('Could not find password input field');
      }

      await this.page.locator(passwordSelector).fill(password);
      logger.debug('Password filled');

      // Click login button
      await this.page.locator('#btn_login').click();
      logger.debug('Login button clicked');

      // Wait for device registration form to appear
      await this.page.waitForSelector('#device_friendly_name', { timeout: config.scraper.timeout });
      logger.debug('Device registration form appeared');

      // Fill device friendly name
      await this.page.locator('#device_friendly_name').fill('integration_dev');
      logger.debug('Device name filled');

      // Click on the device option containing the device_oe image
      await this.page.locator('div.device_option:has(img#device_oe)').click();
      logger.debug('Device option selected');

      // Small delay to ensure selection is registered
      await this.page.waitForTimeout(500);

      // Click save button to complete registration
      await this.page.locator('#btn_save').click();
      logger.debug('Save button clicked');

      // Wait for dashboard to load
      try {
        await this.page.waitForSelector('.gf_dynamic_table, #btn_logout, .dashboard', {
          timeout: config.scraper.timeout,
        });
      } catch {
        // Continue anyway - will verify login success below
        await this.page.waitForTimeout(3000);
      }

      // Verify login success by checking for dashboard elements or absence of login form
      const loginSuccess = await this.verifyLoginSuccess();

      if (loginSuccess) {
        this.isLoggedIn = true;
        logger.info('Login successful');
        return true;
      } else {
        logger.error('Login failed - could not verify dashboard');
        return false;
      }
    } catch (error) {
      logger.error(`Login failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      throw error;
    }
  }

  private async findSelector(selectors: string[]): Promise<string | null> {
    for (const selector of selectors) {
      try {
        const element = this.page.locator(selector).first();
        if (await element.isVisible({ timeout: 1000 })) {
          return selector;
        }
      } catch {
        // Selector not found, try next
      }
    }
    return null;
  }


  private async verifyLoginSuccess(): Promise<boolean> {
    try {
      // Wait a moment for any redirects
      await this.page.waitForTimeout(2000);

      // Check if we're no longer on the login page
      const currentUrl = this.page.url();
      if (currentUrl.includes('/login')) {
        // Still on login page - check for error messages
        const errorSelector = await this.findSelector([
          '.error-message',
          '.alert-danger',
          '.login-error',
          '[role="alert"]',
        ]);

        if (errorSelector) {
          const errorText = await this.page.locator(errorSelector).textContent();
          logger.error(`Login error displayed: ${errorText}`);
        }
        return false;
      }

      // Look for common dashboard indicators
      const dashboardIndicators = [
        '.gf_dynamic_table',
        '#btn_logout',
        'nav',
        '.dashboard',
        '.sidebar',
        '.main-content',
        '.orders',
        'header',
      ];

      for (const indicator of dashboardIndicators) {
        try {
          const element = this.page.locator(indicator).first();
          if (await element.isVisible({ timeout: 2000 })) {
            logger.debug(`Dashboard indicator found: ${indicator}`);
            return true;
          }
        } catch {
          // Continue checking
        }
      }

      // If we navigated away from login, consider it a success
      return !currentUrl.includes('/login');
    } catch {
      return false;
    }
  }

  async logout(): Promise<void> {
    if (!this.isLoggedIn) {
      logger.warn('Not logged in, skipping logout');
      return;
    }

    try {
      const logoutSelector = await this.findSelector([
        '#btn_logout',
        'input[name="btn_logout"]',
        'a:has-text("Logout")',
        'button:has-text("Logout")',
        'a:has-text("Sign out")',
        '.logout-button',
      ]);

      if (logoutSelector) {
        await this.page.locator(logoutSelector).click();
        await this.page.waitForTimeout(1000);
        this.isLoggedIn = false;
        logger.info('Logged out successfully');
      }
    } catch (error) {
      logger.warn(`Logout failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  isAuthenticated(): boolean {
    return this.isLoggedIn;
  }
}
