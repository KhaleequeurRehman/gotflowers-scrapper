import { Page } from 'playwright';
import fs from 'fs/promises';
import path from 'path';
import { Order, ScrapingResult } from '../types/order';
import { config } from '../config/env';
import { logger } from '../utils/logger';
import { OrdersScraper } from '../scrapers/orders.scraper';

export class OrdersService {
  private scraper: OrdersScraper;

  constructor(page: Page) {
    this.scraper = new OrdersScraper(page);
  }

  async fetchOrders(): Promise<ScrapingResult> {
    const startTime = Date.now();
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= config.scraper.retryAttempts; attempt++) {
      try {
        logger.info(`Fetch attempt ${attempt}/${config.scraper.retryAttempts}`);

        const orders = await this.scraper.scrapeOrders();

        const result: ScrapingResult = {
          success: true,
          orders,
          scrapedAt: new Date().toISOString(),
          totalOrders: orders.length,
        };

        logger.info(`Successfully fetched ${orders.length} orders in ${Date.now() - startTime}ms`);
        return result;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error('Unknown error');
        logger.warn(`Attempt ${attempt} failed: ${lastError.message}`);

        if (attempt < config.scraper.retryAttempts) {
          logger.info(`Waiting ${config.scraper.retryDelay}ms before retry...`);
          await this.delay(config.scraper.retryDelay);
        }
      }
    }

    return {
      success: false,
      orders: [],
      scrapedAt: new Date().toISOString(),
      totalOrders: 0,
      error: lastError?.message || 'Max retries exceeded',
    };
  }

  async fetchOrderDetails(orderNumber: string): Promise<Order | null> {
    for (let attempt = 1; attempt <= config.scraper.retryAttempts; attempt++) {
      try {
        logger.info(`Fetching order ${orderNumber} (attempt ${attempt}/${config.scraper.retryAttempts})`);
        const order = await this.scraper.scrapeOrderDetails(orderNumber);
        return order;
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        logger.warn(`Failed to fetch order ${orderNumber}: ${errorMessage}`);

        if (attempt < config.scraper.retryAttempts) {
          await this.delay(config.scraper.retryDelay);
        }
      }
    }

    return null;
  }

  async saveToFile(result: ScrapingResult): Promise<string> {
    const outputDir = config.output.directory;
    const filename = config.output.filename;
    const filepath = path.resolve(outputDir, filename);

    try {
      // Ensure output directory exists
      await fs.mkdir(outputDir, { recursive: true });

      // Write JSON file
      const jsonContent = JSON.stringify(result, null, 2);
      await fs.writeFile(filepath, jsonContent, 'utf-8');

      logger.info(`Orders saved to: ${filepath}`);
      return filepath;
    } catch (error) {
      logger.error(`Failed to save orders: ${error instanceof Error ? error.message : 'Unknown error'}`);
      throw error;
    }
  }

  async saveWithTimestamp(result: ScrapingResult): Promise<string> {
    const outputDir = config.output.directory;
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `orders-${timestamp}.json`;
    const filepath = path.resolve(outputDir, filename);

    try {
      await fs.mkdir(outputDir, { recursive: true });
      const jsonContent = JSON.stringify(result, null, 2);
      await fs.writeFile(filepath, jsonContent, 'utf-8');

      logger.info(`Orders saved to: ${filepath}`);
      return filepath;
    } catch (error) {
      logger.error(`Failed to save orders: ${error instanceof Error ? error.message : 'Unknown error'}`);
      throw error;
    }
  }

  printOrders(orders: Order[]): void {
    if (orders.length === 0) {
      logger.info('No orders found');
      return;
    }

    console.log('\n' + '='.repeat(80));
    console.log('SCRAPED ORDERS');
    console.log('='.repeat(80));

    orders.forEach((order, index) => {
      console.log(`\n--- Order ${index + 1} ---`);
      console.log(`  Order Number:     ${order.orderNumber || 'N/A'}`);
      console.log(`  Buyer Name:       ${order.buyerName || 'N/A'}`);
      console.log(`  Phone:            ${order.phone || 'N/A'}`);
      console.log(`  Delivery Address: ${order.deliveryAddress || 'N/A'}`);
      console.log(`  Order Date:       ${order.orderDate || 'N/A'}`);
      console.log(`  Delivery Date:    ${order.deliveryDate || 'N/A'}`);
    });

    console.log('\n' + '='.repeat(80));
    console.log(`Total Orders: ${orders.length}`);
    console.log('='.repeat(80) + '\n');
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
