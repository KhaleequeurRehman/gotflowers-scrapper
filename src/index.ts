import cron from 'node-cron';
import { config } from './config/env';
import { browserManager } from './browser/playwright';
import { AuthService } from './services/auth.service';
// import { OrdersService } from './services/orders.service'; // OLD CODE - Not needed anymore
import { logger } from './utils/logger';
import { ScrapingResult, Order } from './types/order';
import fs from 'fs/promises';
import path from 'path';

class GotFlowersScraper {
  private authService: AuthService | null = null;
  // private ordersService: OrdersService | null = null; // OLD CODE - Not needed anymore
  private isRunning: boolean = false;

  private cleanHtml(text: string): string {
    return text.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
  }

  async initialize(): Promise<void> {
    logger.info('Initializing GotFlowers Scraper...');

    const page = await browserManager.initialize();
    this.authService = new AuthService(page);
    // this.ordersService = new OrdersService(page); // OLD CODE - Not needed anymore

    logger.info('Scraper initialized successfully');
  }

  async run(): Promise<ScrapingResult> {
    if (this.isRunning) {
      logger.warn('Scraper is already running, skipping this execution');
      return {
        success: false,
        orders: [],
        scrapedAt: new Date().toISOString(),
        totalOrders: 0,
        error: 'Scraper already running',
      };
    }

    this.isRunning = true;
    logger.info('Starting scraping run...');

    try {
      // Initialize if not already done
      if (!browserManager.isInitialized()) {
        await this.initialize();
      }

      // Login
      if (!this.authService) {
        throw new Error('Auth service not initialized');
      }

      const loginSuccess = await this.authService.login();
      if (!loginSuccess) {
        throw new Error('Login failed');
      }

      // ============ OLD CODE - COMMENTED OUT ============
      // Fetch orders
      // if (!this.ordersService) {
      //   throw new Error('Orders service not initialized');
      // }

      // const result = await this.ordersService.fetchOrders();

      // if (result.success) {
      //   // Print orders to console
      //   this.ordersService.printOrders(result.orders);

      //   // Save to file
      //   await this.ordersService.saveToFile(result);

      //   // Also save timestamped version
      //   await this.ordersService.saveWithTimestamp(result);
      // }

      // return result;
      // ============ END OLD CODE ============

      // ============ NEW CODE - API-based data fetching ============
      logger.info('Login successful! Navigating to orders...');
      
      const page = browserManager.getPage();
      
      // Wait for main menu to be visible
      await page.waitForSelector('#top-menu-main', { state: 'visible', timeout: 10000 });
      logger.info('Main menu loaded');
      
      // Execute JavaScript to call show_top_menu function directly
      await page.evaluate(() => {
        (window as any).show_top_menu('manage_orders');
      });
      logger.info('Called show_top_menu function');
      
      // Wait for manage_orders submenu to appear
      await page.waitForSelector('#top-menu-manage_orders', { state: 'visible', timeout: 10000 });
      logger.info('Manage Orders submenu appeared');
      
      // Click "View Orders" button using path attribute
      await page.locator('.button[path="manage_orders/orders"]').click();
      logger.info('Clicked View Orders button');
      
      // Wait for orders page to load
      await page.waitForTimeout(3000);
      logger.info('Orders page loaded');
      
      // Step 1: First API call to get total count
      logger.info('Fetching total orders count...');
      const apiUrl = 'https://gotadmin.florist/thefiles/ajax/dynamicTables/get_orders.php';
      const baseParams = new URLSearchParams({
        'sort_field': '25',
        'mode': 'today',
        'show_icons': '1',
        'version': '2',
        'filters[date_range]': '1',
        'filters[date_range_from]': '03-12-2026',
        'filters[date_range_to]': '03-12-2026',
        'filters[store]': '-1',
        'filters[payment_type]': '-1',
        'filters[payment_status]': '-1',
        'filters[delivery_status]': '-1',
        'filters[order_type]': 'All',
        'filters[occasion]': '-1',
        'filters[id]': '',
        'filters[type]': '',
        'filters[pod]': '',
        'filters[address]': '-1',
        'filters[address_part]': 'name',
        'filters[address_value]': '',
        'filters[salesperson]': '-1',
        'start': '1',
        'limit': '10'
      });
      
      const firstResponse = await page.evaluate(async (url) => {
        const res = await fetch(url);
        return await res.json();
      }, `${apiUrl}?${baseParams.toString()}`);
      
      // Validate first response
      if (!firstResponse || !firstResponse.data) {
        throw new Error('Invalid API response');
      }
      
      if (!firstResponse.data.total_rows || firstResponse.data.total_rows === "0") {
        logger.info('No orders found');
        return {
          success: true,
          orders: [],
          scrapedAt: new Date().toISOString(),
          totalOrders: 0,
        };
      }
      
      const totalRows = parseInt(firstResponse.data.total_rows);
      if (isNaN(totalRows) || totalRows <= 0) {
        throw new Error('Invalid total_rows value');
      }
      
      logger.info(`Total orders found: ${totalRows}`);
      
      // Step 2: Second API call to fetch all data
      logger.info('Fetching all orders data...');
      baseParams.set('limit', totalRows.toString());
      
      const secondResponse = await page.evaluate(async (url) => {
        const res = await fetch(url);
        return await res.json();
      }, `${apiUrl}?${baseParams.toString()}`);
      
      // Validate second response
      if (!secondResponse || !secondResponse.data || !secondResponse.data.data) {
        throw new Error('Invalid API response for full data');
      }
      
      if (!Array.isArray(secondResponse.data.data)) {
        throw new Error('Data is not an array');
      }
      
      const actualRecords = secondResponse.data.data.length;
      logger.info(`Received ${actualRecords} orders`);
      
      if (actualRecords !== totalRows) {
        logger.warn(`Expected ${totalRows} orders but received ${actualRecords}`);
      }
      
      // Step 3: Parse and clean data
      logger.info('Parsing orders data...');
      const orders: Order[] = [];
      
      for (const row of secondResponse.data.data) {
        try {
          // Convert epoch timestamp to readable date
          const orderTimestamp = parseInt(row[26]);
          const orderDateObj = new Date(orderTimestamp * 1000); // Epoch is in seconds
          const orderDateFormatted = orderDateObj.toLocaleDateString('en-US', {
            month: '2-digit',
            day: '2-digit',
            year: 'numeric'
          });
          
          const order: Order = {
            orderNumber: row[25] || '',
            buyerName: row[32] || '',
            phone: '', // Not in API response
            deliveryAddress: this.cleanHtml(row[33] || ''),
            orderDate: orderDateFormatted || '',
            deliveryDate: row[27] || '',
            deliveryTime: this.cleanHtml(row[28] || ''),
            deliveryStatus: row[31] || '',
            price: row[34] || '',
          };
          
          orders.push(order);
        } catch (error) {
          logger.warn(`Failed to parse order: ${error instanceof Error ? error.message : 'Unknown'}`);
        }
      }
      
      logger.info(`Successfully parsed ${orders.length} orders`);
      
      // Step 4: Save to file with timestamp
      const now = new Date();
      const timestamp = now.toISOString().replace(/[:.]/g, '-').replace('T', '_').split('.')[0];
      const filename = `recent_orders_fetch_${timestamp}.json`;
      const filepath = path.resolve(config.output.directory, filename);
      
      await fs.mkdir(config.output.directory, { recursive: true });
      const jsonContent = JSON.stringify({
        success: true,
        orders,
        scrapedAt: now.toISOString(),
        totalOrders: orders.length,
      }, null, 2);
      
      await fs.writeFile(filepath, jsonContent, 'utf-8');
      logger.info(`Orders saved to: ${filepath}`);
      
      return {
        success: true,
        orders,
        scrapedAt: now.toISOString(),
        totalOrders: orders.length,
      };
      // ============ END NEW CODE ============
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error(`Scraping run failed: ${errorMessage}`);

      return {
        success: false,
        orders: [],
        scrapedAt: new Date().toISOString(),
        totalOrders: 0,
        error: errorMessage,
      };
    } finally {
      this.isRunning = false;
    }
  }

  async cleanup(): Promise<void> {
    logger.info('Cleaning up...');

    // ============ OLD CODE - COMMENTED OUT ============
    // if (this.authService?.isAuthenticated()) {
    //   await this.authService.logout();
    // }
    // ============ END OLD CODE ============

    await browserManager.close();
    logger.info('Cleanup complete');
  }

  startScheduler(): void {
    if (!config.cron.enabled) {
      logger.info('Cron scheduling is disabled');
      return;
    }

    const schedule = config.cron.schedule;
    logger.info(`Starting scheduler with cron expression: ${schedule}`);

    cron.schedule(schedule, async () => {
      logger.info('Scheduled job triggered');
      try {
        await this.run();
      } catch (error) {
        logger.error(`Scheduled job failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    });

    logger.info('Scheduler started. Press Ctrl+C to stop.');
  }
}

async function main(): Promise<void> {
  const scraper = new GotFlowersScraper();

  // Handle graceful shutdown
  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);
    await scraper.cleanup();
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  try {
    await scraper.initialize();

    // Check if we should run scheduler or single execution
    if (config.cron.enabled) {
      // Run once immediately, then start scheduler
      await scraper.run();
      scraper.startScheduler();

      // Keep process alive for scheduler
      process.stdin.resume();
    } else {
      // Single execution mode
      const result = await scraper.run();
      await scraper.cleanup();

      if (!result.success) {
        process.exit(1);
      }
    }
  } catch (error) {
    logger.error(`Fatal error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    await scraper.cleanup();
    process.exit(1);
  }
}

// Export for programmatic use
export { GotFlowersScraper };
export * from './types/order';
export { config } from './config/env';

// Run if executed directly
main().catch((error) => {
  logger.error(`Unhandled error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  process.exit(1);
});
