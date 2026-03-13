// Orders service - Business logic for order processing
// Orchestrates API calls, parsing, validation, and file saving

import { Page } from 'playwright';
import fs from 'fs/promises';
import path from 'path';
import { ApiClientService } from './api-client.service';
import { loggingService } from './logging.service';
import { Order, ScrapingResult, ApiFilters } from '../types/order.types';
import { OrderSchema } from '../models/order.model';
import { ApplicationError } from '../errors/application.error';
import { ERROR_CODES, HTTP_STATUS, TIMEOUTS } from '../config/constants.config';
import { config } from '../config/environment.config';
import { cleanHtml } from '../utils/html.util';
import { formatEpochToDate, formatDateForFilename, getCurrentTimestamp } from '../utils/date.util';
import { getErrorMessage } from '../utils/error.util';

export class OrdersService {
  private apiClient: ApiClientService;

  constructor(page: Page) {
    this.apiClient = new ApiClientService(page);
  }

  /**
   * Parses raw API data row into Order object
   */
  private parseOrderRow(row: unknown[]): Order {
    try {
      // Extract and convert epoch timestamp
      const orderTimestamp = parseInt(String(row[26] || '0'), 10);
      const orderDate = formatEpochToDate(orderTimestamp);

      const order: Order = {
        orderId: String(row[0] || ''),
        orderNumber: String(row[25] || ''),
        buyerName: String(row[32] || ''),
        phone: '', // Not available in API response
        deliveryAddress: cleanHtml(String(row[33] || '')),
        orderDate: orderDate || '',
        deliveryDate: String(row[27] || ''),
        deliveryTime: cleanHtml(String(row[28] || '')),
        deliveryStatus: String(row[31] || ''),
        price: String(row[34] || ''),
      };

      // Validate with Zod schema
      return OrderSchema.parse(order);
    } catch (error) {
      throw new ApplicationError(
        'Failed to parse order row',
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODES.VALIDATION_ERROR,
        false,
        { row, error }
      );
    }
  }

  /**
   * Parses all order rows
   */
  private parseOrders(rawData: unknown[][]): Order[] {
    const orders: Order[] = [];
    const errors: Array<{ index: number; error: string }> = [];

    for (let i = 0; i < rawData.length; i++) {
      try {
        const order = this.parseOrderRow(rawData[i]);
        orders.push(order);
      } catch (error) {
        const errorMessage = getErrorMessage(error);
        errors.push({ index: i, error: errorMessage });
        loggingService.warn(`Failed to parse order at index ${i}`, { error: errorMessage });
      }
    }

    if (errors.length > 0) {
      loggingService.warn(`Failed to parse ${errors.length} orders out of ${rawData.length}`);
    }

    loggingService.info(`Successfully parsed ${orders.length} orders`);
    return orders;
  }

  /**
   * Saves orders to JSON file
   */
  private async saveToFile(result: ScrapingResult): Promise<string> {
    try {
      // Create output directory if it doesn't exist
      await fs.mkdir(config.output.directory, { recursive: true });

      // Generate filename with timestamp
      const timestamp = formatDateForFilename();
      const filename = `recent_orders_fetch_${timestamp}.json`;
      const filepath = path.resolve(config.output.directory, filename);

      // Write JSON file
      const jsonContent = JSON.stringify(result, null, 2);
      await fs.writeFile(filepath, jsonContent, 'utf-8');

      loggingService.info(`Orders saved to: ${filepath}`);
      return filepath;
    } catch (error) {
      throw new ApplicationError(
        'Failed to save orders to file',
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODES.API_ERROR,
        false,
        error
      );
    }
  }

  /**
   * Navigates to orders page
   */
  async navigateToOrdersPage(page: Page): Promise<void> {
    try {
      loggingService.info('Navigating to orders page...');
      
      // Wait for main menu
      await page.waitForSelector('#top-menu-main', { 
        state: 'visible', 
        timeout: TIMEOUTS.ELEMENT_VISIBLE 
      });
      loggingService.debug('Main menu loaded');
      
      // Execute JavaScript to show manage_orders menu
      await page.evaluate(() => {
        (window as any).show_top_menu('manage_orders');
      });
      loggingService.debug('Manage orders menu triggered');
      
      // Wait for submenu to appear
      await page.waitForSelector('#top-menu-manage_orders', { 
        state: 'visible', 
        timeout: TIMEOUTS.ELEMENT_VISIBLE 
      });
      loggingService.debug('Manage orders submenu visible');
      
      // Click View Orders button
      await page.locator('.button[path="manage_orders/orders"]').click();
      loggingService.debug('View Orders button clicked');
      
      // Wait for page to load
      await page.waitForTimeout(TIMEOUTS.NAVIGATION);
      loggingService.info('Orders page loaded successfully');
    } catch (error) {
      throw new ApplicationError(
        'Failed to navigate to orders page',
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODES.NAVIGATION_ERROR,
        true,
        error
      );
    }
  }

  /**
   * Fetches and processes all orders
   */
  async fetchOrders(filters: Partial<ApiFilters> = {}): Promise<ScrapingResult> {
    try {
      loggingService.info('Starting order fetch process...');

      // Step 1: Get total count
      const totalRows = await this.apiClient.getTotalOrdersCount(filters);

      if (totalRows === 0) {
        const result: ScrapingResult = {
          success: true,
          orders: [],
          scrapedAt: getCurrentTimestamp(),
          totalOrders: 0,
        };

        await this.saveToFile(result);
        return result;
      }

      // Step 2: Fetch all orders
      const rawData = await this.apiClient.fetchAllOrders(totalRows, filters);

      // Step 3: Parse orders
      const orders = this.parseOrders(rawData);

      // Step 4: Create result
      const result: ScrapingResult = {
        success: true,
        orders,
        scrapedAt: getCurrentTimestamp(),
        totalOrders: orders.length,
      };

      // Step 5: Save to file
      await this.saveToFile(result);

      loggingService.info('Order fetch process completed successfully', {
        totalOrders: orders.length,
      });

      return result;
    } catch (error) {
      if (error instanceof ApplicationError) {
        throw error;
      }

      throw new ApplicationError(
        `Order fetch failed: ${getErrorMessage(error)}`,
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODES.API_ERROR,
        true,
        error
      );
    }
  }
}
