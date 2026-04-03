// Orders service - Business logic for order processing
// Orchestrates API calls, parsing, validation, and file saving

import { Page } from 'playwright';
import { ApiClientService } from './api-client.service';
import { loggingService } from './logging.service';
import { Order, ScrapingResult, ApiFilters, OrderDetail, OrderDetailApiResponse } from '../types/order.types';
import { OrderSchema, OrderDetailSchema } from '../models/order.model';
import { ApplicationError } from '../errors/application.error';
import { formatEpochToDate, getCurrentTimestamp } from '../utils/date.util';
import { ERROR_CODES, HTTP_STATUS, TIMEOUTS } from '../config/constants.config';
import { cleanHtml } from '../utils/html.util';
import { getErrorMessage } from '../utils/error.util';
import { OrdersRepository } from '../database/repositories/orders.repository';
import { LogsRepository } from '../database/repositories/logs.repository';
import { prisma } from '../config/database.config';

export class OrdersService {
  private apiClient: ApiClientService;
  private ordersRepository: OrdersRepository;
  private logsRepository: LogsRepository;

  constructor(page: Page) {
    this.apiClient = new ApiClientService(page);
    this.ordersRepository = new OrdersRepository(prisma);
    this.logsRepository = new LogsRepository();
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
        (window as unknown as { show_top_menu: (menu: string) => void }).show_top_menu('manage_orders');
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

      const scrapeDate = new Date().toISOString().split('T')[0];

      const totalRows = await this.apiClient.getTotalOrdersCount(filters);

      if (totalRows === 0) {
        return { success: true, orders: [], scrapedAt: getCurrentTimestamp(), totalOrders: 0, totalRows: 0 };
      }

      const lastSuccessfulLog = await this.logsRepository.findLastSuccessfulForDate(scrapeDate);
      const lastKnownTotal = lastSuccessfulLog?.totalOrders ?? 0;
      const newOrdersCount = totalRows - lastKnownTotal;

      let rawData: unknown[][];

      if (newOrdersCount === 0) {
        loggingService.info(`No new orders since last run today (total: ${totalRows})`);
        return { success: true, orders: [], scrapedAt: getCurrentTimestamp(), totalOrders: 0, totalRows };
      } else if (newOrdersCount > 0) {
        loggingService.info(`Fetching ${newOrdersCount} new orders (total: ${totalRows}, last known: ${lastKnownTotal})`);
        rawData = await this.apiClient.fetchAllOrders(newOrdersCount, filters, 1);
      } else {
        loggingService.warn(`Order count dropped from ${lastKnownTotal} to ${totalRows} — fetching all and syncing DB`);
        rawData = await this.apiClient.fetchAllOrders(totalRows, filters, 1);
      }

      const orders = this.parseOrders(rawData);

      if (newOrdersCount < 0) {
        const freshOrderNumbers = orders.map((o) => o.orderNumber);
        await this.ordersRepository.deleteOrdersNotInForToday(freshOrderNumbers);
      }

      loggingService.info('Order fetch process completed successfully', { newOrders: orders.length, totalRows });

      return { success: true, orders, scrapedAt: getCurrentTimestamp(), totalOrders: orders.length, totalRows };
    } catch (error) {
      if (error instanceof ApplicationError) throw error;

      throw new ApplicationError(
        `Order fetch failed: ${getErrorMessage(error)}`,
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODES.API_ERROR,
        true,
        error
      );
    }
  }

  /**
   * Transforms order status code to human-readable text
   */
  private transformOrderStatus(status: string): string {
    const statusMap: Record<string, string> = {
      '1': 'New',
      '0': 'Cancelled',
    };
    return statusMap[status] || status;
  }

  /**
   * Constructs delivery time string from API data
   */
  private constructDeliveryTime(data: Record<string, unknown>): string {
      const when = data.delivery_time_when || '';
      const hour = String(data.delivery_time_hour || '');
      const minute = String(data.delivery_time_minute || '');
      const meridiem = String(data.delivery_time_meridiem || '');
      const hour2 = String(data.delivery_time_hour2 || '');
      const minute2 = String(data.delivery_time_minute2 || '');
      const meridiem2 = String(data.delivery_time_meridiem2 || '');

      if (when === '5') return 'Anytime';
      if (when === '8') return `Between ${hour}:${minute} ${meridiem} and ${hour2}:${minute2} ${meridiem2}`;
      // when === '2', '6', or any other value — use available time fields
      if (hour && hour2) return `Between ${hour}:${minute} ${meridiem} and ${hour2}:${minute2} ${meridiem2}`;
      if (hour) return `At ${hour}:${minute} ${meridiem}`;
      return 'N/A';
    }


  /**
   * Parses order detail API response into OrderDetail object
   */
  private parseOrderDetail(orderId: string, response: OrderDetailApiResponse): OrderDetail {
        try {
          const data = response.data;

          const orderDetail: OrderDetail = {
            orderId: String(data.id || orderId),
            orderNumber: String(data.pordernum || ''),
            orderStatus: this.transformOrderStatus(String(data.order_status || '')),

            deliverTo: {
              name: String(data.delfullname || ''),
              address1: String(data.deladd1 || ''),
              address2: String(data.deladd2 || ''),
              city: String(data.delcity || ''),
              state: String(data.delstate || ''),
              zip: String(data.delzip || ''),
              homePhone: String(data.deltel || ''),
              cellPhone: String(data.delcell || ''),
              workPhone: String(data.delwork || ''),
              email: String(data.delemail || ''),
            },

            delivery: {
              date: String(data.deldate || ''),
              time: this.constructDeliveryTime(data),
            },

            pricing: {
              total: String(data.total || ''),
            },

            greetingMessage: String(data.cardmsg || ''),
            instructions: String(data.delinst || ''),
            instructions2: String(data.delinst2 || ''),
            onfleetTaskId: '',
          };

          return OrderDetailSchema.parse(orderDetail) as OrderDetail;
        } catch (error) {
          throw new ApplicationError(
            'Failed to parse order detail',
            HTTP_STATUS.INTERNAL_SERVER_ERROR,
            ERROR_CODES.VALIDATION_ERROR,
            false,
            { orderId, error }
          );
        }
      }



  /**
   * Fetches and processes order details for all orders
   * Returns parsed OrderDetail array without DB save — caller handles DB after Onfleet task creation
   */
  async fetchOrderDetails(orders: Order[]): Promise<OrderDetail[]> {
    try {
      loggingService.info(`Starting order details fetch for ${orders.length} orders...`);

      const orderDetails: OrderDetail[] = [];
      const errors: Array<{ orderId: string; error: string }> = [];

      for (let i = 0; i < orders.length; i++) {
        const order = orders[i];
        try {
          loggingService.debug(`Fetching details for order ${i + 1}/${orders.length}: ${order.orderId}`);
          const response = await this.apiClient.getOrderDetails(order.orderId);
          const detail = this.parseOrderDetail(order.orderId, response);
          orderDetails.push(detail);
          loggingService.debug(`Successfully fetched details for order ${order.orderId}`);
        } catch (error) {
          const errorMessage = getErrorMessage(error);
          errors.push({ orderId: order.orderId, error: errorMessage });
          loggingService.warn(`Failed to fetch details for order ${order.orderId}`, { error: errorMessage });
        }
      }

      if (errors.length > 0) {
        loggingService.warn(`Failed to fetch details for ${errors.length} orders out of ${orders.length}`);
      }

      loggingService.info(`Successfully fetched details for ${orderDetails.length} orders`);
      return orderDetails;
    } catch (error) {
      if (error instanceof ApplicationError) {
        throw error;
      }

      throw new ApplicationError(
        `Order details fetch failed: ${getErrorMessage(error)}`,
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODES.API_ERROR,
        true,
        error
      );
    }
  }
}

