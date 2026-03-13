// Authentication service with enhanced error handling
// Uses ApplicationError instead of generic Error

import { Page } from 'playwright';
import { config } from '../config/environment.config';
import { loggingService } from './logging.service';
import { LoginCredentials } from '../types/order.types';
import { ApplicationError } from '../errors/application.error';
import { ERROR_CODES, HTTP_STATUS, TIMEOUTS, DEVICE_CONFIG } from '../config/constants.config';

export class AuthService {
  private page: Page;
  private isLoggedIn: boolean = false;

  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Performs login with credentials
   */
  async login(credentials?: LoginCredentials): Promise<boolean> {
    const username = credentials?.email || config.gotflowers.email;
    const password = credentials?.password || config.gotflowers.password;
    const baseUrl = config.gotflowers.url;

    loggingService.info('Starting login process...');

    try {
      // Navigate to login page
      loggingService.debug(`Navigating to: ${baseUrl}`);
      await this.page.goto(baseUrl, { waitUntil: 'networkidle' });

      // Wait for login form
      await this.page.waitForSelector('input[id^="user_"], input[type="password"]', {
        timeout: TIMEOUTS.ELEMENT_VISIBLE,
      });
      loggingService.debug('Login form loaded');

      // Fill username
      const usernameSelector = await this.findSelector([
        'input[id^="user_"]',
        'input[name="username"]',
        'input[name="user"]',
        'input[type="text"]:first-of-type',
      ]);

      if (!usernameSelector) {
        throw new ApplicationError(
          'Could not find username input field',
          HTTP_STATUS.NOT_FOUND,
          ERROR_CODES.AUTH_ERROR,
          false
        );
      }

      await this.page.locator(usernameSelector).fill(username);
      loggingService.debug('Username filled');

      // Fill password
      const passwordSelector = await this.findSelector([
        'input[id^="password_"]',
        'input[type="password"]',
        'input[name="password"]',
        '#password',
        'input[placeholder*="password" i]',
      ]);

      if (!passwordSelector) {
        throw new ApplicationError(
          'Could not find password input field',
          HTTP_STATUS.NOT_FOUND,
          ERROR_CODES.AUTH_ERROR,
          false
        );
      }

      await this.page.locator(passwordSelector).fill(password);
      loggingService.debug('Password filled');

      // Click login button
      await this.page.locator('#btn_login').click();
      loggingService.debug('Login button clicked');

      // Wait for device registration form
      await this.page.waitForSelector('#device_friendly_name', {
        timeout: TIMEOUTS.ELEMENT_VISIBLE,
      });
      loggingService.debug('Device registration form appeared');

      // Fill device name
      await this.page.locator('#device_friendly_name').fill(DEVICE_CONFIG.FRIENDLY_NAME);
      loggingService.debug('Device name filled');

      // Select device option
      await this.page.locator('div.device_option:has(img#device_oe)').click();
      loggingService.debug('Device option selected');

      // Wait for selection to register
      await this.page.waitForTimeout(TIMEOUTS.DEVICE_REGISTRATION);

      // Click save button
      await this.page.locator('#btn_save').click();
      loggingService.debug('Save button clicked');

      // Wait for dashboard
      try {
        await this.page.waitForSelector('.gf_dynamic_table, #btn_logout, .dashboard', {
          timeout: TIMEOUTS.ELEMENT_VISIBLE,
        });
      } catch {
        await this.page.waitForTimeout(TIMEOUTS.LOGIN_VERIFICATION);
      }

      // Verify login success
      const loginSuccess = await this.verifyLoginSuccess();

      if (loginSuccess) {
        this.isLoggedIn = true;
        loggingService.info('Login successful');
        return true;
      } else {
        throw new ApplicationError(
          'Login failed - could not verify dashboard',
          HTTP_STATUS.UNAUTHORIZED,
          ERROR_CODES.AUTH_ERROR,
          false
        );
      }
    } catch (error) {
      if (error instanceof ApplicationError) {
        throw error;
      }
      
      throw new ApplicationError(
        `Login failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        HTTP_STATUS.UNAUTHORIZED,
        ERROR_CODES.AUTH_ERROR,
        true,
        { originalError: error instanceof Error ? error.message : 'Unknown' }
      );
    }
  }

  /**
   * Finds first visible selector from list
   */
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

  /**
   * Verifies login was successful
   */
  private async verifyLoginSuccess(): Promise<boolean> {
    try {
      await this.page.waitForTimeout(TIMEOUTS.LOGIN_VERIFICATION);

      const currentUrl = this.page.url();
      if (currentUrl.includes('/login')) {
        const errorSelector = await this.findSelector([
          '.error-message',
          '.alert-danger',
          '.login-error',
          '[role="alert"]',
        ]);

        if (errorSelector) {
          const errorText = await this.page.locator(errorSelector).textContent();
          loggingService.error(`Login error displayed: ${errorText}`);
        }
        return false;
      }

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
            loggingService.debug(`Dashboard indicator found: ${indicator}`);
            return true;
          }
        } catch {
          // Continue checking
        }
      }

      return !currentUrl.includes('/login');
    } catch {
      return false;
    }
  }

  /**
   * Logs out from the application
   */
  async logout(): Promise<void> {
    if (!this.isLoggedIn) {
      loggingService.warn('Not logged in, skipping logout');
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
        await this.page.waitForTimeout(TIMEOUTS.LOGOUT);
        this.isLoggedIn = false;
        loggingService.info('Logged out successfully');
      }
    } catch (error) {
      loggingService.warn('Logout failed', {
        error: error instanceof Error ? error.message : 'Unknown',
      });
    }
  }

  /**
   * Checks if user is authenticated
   */
  isAuthenticated(): boolean {
    return this.isLoggedIn;
  }
}
