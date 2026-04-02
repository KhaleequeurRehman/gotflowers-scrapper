// Main orchestrator - Production-grade GotFlowers scraper
// Thin layer that coordinates services

import { browserService } from './services/browser.service';
import { AuthService } from './services/auth.service';
import { OrdersService } from './services/orders.service';
import { OnfleetService } from './services/onfleet.service';
import { loggingService } from './services/logging.service';
import { connectDatabase, disconnectDatabase } from './config/database.config';
import { ApplicationError } from './errors/application.error';
import { ScrapingResult } from './types/order.types';
import { withRetry } from './utils/retry.util';
import { getErrorMessage } from './utils/error.util';
import { config } from './config/environment.config';
import { OrdersRepository } from './database/repositories/orders.repository';
import { prisma } from './config/database.config';

class GotFlowersScraper {
  private authService: AuthService | null = null;
  private ordersService: OrdersService | null = null;
  private onfleetService: OnfleetService = new OnfleetService();
  private ordersRepository: OrdersRepository = new OrdersRepository(prisma);
  private isRunning: boolean = false;

  /**
   * Initializes all services
   */
  async initialize(): Promise<void> {
    loggingService.info('Initializing GotFlowers Scraper...');

    try {
      // Connect to database
      await connectDatabase();

      // Initialize browser
      const page = await browserService.initialize();

      // Initialize services
      this.authService = new AuthService(page);
      this.ordersService = new OrdersService(page);

      loggingService.info('Scraper initialized successfully');
    } catch (error) {
      loggingService.error('Initialization failed', {
        error: getErrorMessage(error),
      });
      throw error;
    }
  }

  /**
   * Executes scraping run
   */
  async run(): Promise<ScrapingResult> {
    if (this.isRunning) {
      loggingService.warn('Scraper is already running, skipping this execution');
      return {
        success: false,
        orders: [],
        scrapedAt: new Date().toISOString(),
        totalOrders: 0,
        error: 'Scraper already running',
      };
    }

    this.isRunning = true;
    const startedAt = new Date();
    loggingService.info('Starting scraping run...');

    try {
      // Initialize if not already done
      if (!browserService.isInitialized()) {
        await this.initialize();
      }

      // Ensure services are initialized
      if (!this.authService || !this.ordersService) {
        throw new ApplicationError(
          'Services not initialized',
          500,
          'INITIALIZATION_ERROR',
          false
        );
      }

      // Step 1: Login with retry
      loggingService.info('Attempting login...');
      const loginSuccess = await withRetry(
        () => this.authService!.login(),
        {
          attempts: config.scraper.retryAttempts,
          delay: config.scraper.retryDelay,
          backoff: 'exponential',
          onRetry: (error: Error, attempt: number) => {
            loggingService.warn(`Login retry ${attempt}/${config.scraper.retryAttempts}`, {
              error: error.message,
            });
          },
        }
      );

      if (!loginSuccess) {
        throw new ApplicationError(
          'Login failed after retries',
          401,
          'AUTH_ERROR',
          false
        );
      }

      loggingService.info('Login successful');

      // Step 2: Navigate to orders page
      const page = browserService.getPage();
      await this.ordersService.navigateToOrdersPage(page);

      // Step 3: Fetch orders
      const result = await this.ordersService.fetchOrders();

      // Step 4: Fetch order details and create Onfleet tasks
      if (result.success && result.orders.length > 0) {
        loggingService.info('Fetching order details...');
        const orderDetails = await this.ordersService.fetchOrderDetails(result.orders);

        // Step 5: For each order — create Onfleet task then upsert to DB with taskId on success
        const failedOrderNumbers: string[] = [];

        for (const order of orderDetails) {
          const taskResult = await this.onfleetService.createTask(order);

          if (taskResult.success && taskResult.task) {
            await this.ordersRepository.upsertOrder({ ...order, onfleetTaskId: taskResult.task.id });
          } else {
            failedOrderNumbers.push(order.orderNumber);
          }
        }

        if (failedOrderNumbers.length > 0) {
          loggingService.error(`Onfleet task creation failed for orders: ${failedOrderNumbers.join(', ')}`);
        }

        loggingService.info(`Onfleet tasks: ${orderDetails.length - failedOrderNumbers.length} created, ${failedOrderNumbers.length} failed`);
      }

      // Step 6: Log success to database — store cumulative totalRows and scrapeDate so next run can compute offset
      const completedAt = new Date();
      const scrapeDate = new Date().toISOString().split('T')[0];
      await loggingService.logSuccessfulScrape(
        result.totalRows ?? result.totalOrders,
        startedAt,
        completedAt,
        { scrapedAt: result.scrapedAt, scrapeDate }
      );

      loggingService.info('Scraping run completed successfully', {
        totalOrders: result.totalOrders,
        duration: `${completedAt.getTime() - startedAt.getTime()}ms`,
      });

      return result;
    } catch (error) {
      const completedAt = new Date();
      const appError = error instanceof ApplicationError ? error
        : new ApplicationError(
            getErrorMessage(error),
            500,
            'SCRAPE_ERROR',
            false,
            error
          );

      // Log error to database
      await loggingService.logFailedScrape(
        appError.message,
        appError.errorCode,
        startedAt,
        completedAt,
        appError.context
      );

      loggingService.error('Scraping run failed', {
        error: appError.message,
        errorCode: appError.errorCode,
        duration: `${completedAt.getTime() - startedAt.getTime()}ms`,
      });

      return {
        success: false,
        orders: [],
        scrapedAt: new Date().toISOString(),
        totalOrders: 0,
        error: appError.message,
      };
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Cleanup resources
   */
  async cleanup(): Promise<void> {
    loggingService.info('Cleaning up...');

    await browserService.close();
    await disconnectDatabase();

    loggingService.info('Cleanup complete');
  }
}

/**
 * Main entry point
 */
async function main(): Promise<void> {
  const scraper = new GotFlowersScraper();

  // Graceful shutdown handler
  const shutdown = async (signal: string) => {
    loggingService.info(`Received ${signal}, shutting down gracefully...`);
    await scraper.cleanup();
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  try {
    await scraper.initialize();
    const result = await scraper.run();
    await scraper.cleanup();

    if (!result.success) {
      process.exit(1);
    }
  } catch (error) {
    loggingService.error('Fatal error', {
      error: getErrorMessage(error),
    });
    await scraper.cleanup();
    process.exit(1);
  }
}

// Export for programmatic use
export { GotFlowersScraper };
export * from './types/order.types';
export { config } from './config/environment.config';

// Run if executed directly
if (require.main === module) {
  main().catch((error) => {
    loggingService.error('Unhandled error', {
      error: getErrorMessage(error),
    });
    process.exit(1);
  });
}
