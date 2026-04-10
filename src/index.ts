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
import { LogsRepository } from './database/repositories/logs.repository';
import { prisma } from './config/database.config';
import http from 'http';

class GotFlowersScraper {
  private authService: AuthService | null = null;
  private ordersService: OrdersService | null = null;
  private onfleetService: OnfleetService = new OnfleetService();
  private ordersRepository: OrdersRepository = new OrdersRepository(prisma);
  private logsRepository: LogsRepository = new LogsRepository();
  private isRunning: boolean = false;

  async initialize(): Promise<void> {
    loggingService.info('Initializing GotFlowers Scraper...');
    try {
      await connectDatabase();
      const page = await browserService.initialize();
      this.authService = new AuthService(page);
      this.ordersService = new OrdersService(page);
      loggingService.info('Scraper initialized successfully');
    } catch (error) {
      loggingService.error('Initialization failed', { error: getErrorMessage(error) });
      throw error;
    }
  }

  async run(): Promise<ScrapingResult> {
    if (this.isRunning) {
      loggingService.warn('Scraper is already running, skipping this execution');
      return { success: false, orders: [], scrapedAt: new Date().toISOString(), totalOrders: 0, error: 'Scraper already running' };
    }

    this.isRunning = true;
    const startedAt = new Date();
    const scrapeDate = new Date().toISOString().split('T')[0];
    loggingService.info('Starting scraping run...');

    try {
      if (!browserService.isInitialized()) await this.initialize();

      if (!this.authService || !this.ordersService) {
        throw new ApplicationError('Services not initialized', 500, 'INITIALIZATION_ERROR', false);
      }

      loggingService.info('Attempting login...');
      const loginSuccess = await withRetry(
        () => this.authService!.login(),
        {
          attempts: config.scraper.retryAttempts,
          delay: config.scraper.retryDelay,
          backoff: 'exponential',
          onRetry: (error: Error, attempt: number) => {
            loggingService.warn(`Login retry ${attempt}/${config.scraper.retryAttempts}`, { error: error.message });
          },
        }
      );

      if (!loginSuccess) {
        throw new ApplicationError('Login failed after retries', 401, 'AUTH_ERROR', false);
      }

      loggingService.info('Login successful');

      const page = browserService.getPage();
      await this.ordersService.navigateToOrdersPage(page);

      const result = await this.ordersService.fetchOrders();

      if (result.success && result.orders.length > 0) {
        loggingService.info('Fetching order details...');
        const orderDetails = await this.ordersService.fetchOrderDetails(result.orders);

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

      const completedAt = new Date();
      await loggingService.logSuccessfulScrape(result.totalRows ?? result.totalOrders, startedAt, completedAt, scrapeDate);

      loggingService.info('Scraping run completed successfully', {
        totalOrders: result.totalOrders,
        duration: `${completedAt.getTime() - startedAt.getTime()}ms`,
      });

      return result;
    } catch (error) {
      const completedAt = new Date();
      const appError = error instanceof ApplicationError
        ? error
        : new ApplicationError(getErrorMessage(error), 500, 'SCRAPE_ERROR', false, error);

      await loggingService.logFailedScrape(appError.message, appError.errorCode, startedAt, completedAt, scrapeDate);

      loggingService.error('Scraping run failed', {
        error: appError.message,
        errorCode: appError.errorCode,
        duration: `${completedAt.getTime() - startedAt.getTime()}ms`,
      });

      return { success: false, orders: [], scrapedAt: new Date().toISOString(), totalOrders: 0, error: appError.message };
    } finally {
      this.isRunning = false;
    }
  }

  async cleanup(): Promise<void> {
    loggingService.info('Cleaning up...');
    await this.logsRepository.deleteOlderThan(7);
    await browserService.close();
    await disconnectDatabase();
    loggingService.info('Cleanup complete');
  }
}

async function main(): Promise<void> {
  const scraper = new GotFlowersScraper();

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
    if (!result.success) process.exit(1);
  } catch (error) {
    loggingService.error('Fatal error', { error: getErrorMessage(error) });
    await scraper.cleanup();
    process.exit(1);
  }
}

export { GotFlowersScraper };
export * from './types/order.types';
export { config } from './config/environment.config';

if (require.main === module) {
  // Health check server for Back4App
  http.createServer((_, res) => {
    res.writeHead(200);
    res.end('ok');
  }).listen(3000);

  main()
    .then(() => {
      loggingService.info('Run complete. Container staying alive...');
      setInterval(() => { loggingService.info('Container alive...'); }, 1000 * 60 * 30);
    })
    .catch((error) => {
      loggingService.error('Unhandled error', { error: getErrorMessage(error) });
      process.exit(1);
    });
}
