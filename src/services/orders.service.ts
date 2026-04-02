// Orders service - Business logic for order processing
// Orchestrates API calls, parsing, validation, and file saving

import { Page } from 'playwright';
import { format } from 'date-fns';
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
    };
    return statusMap[status] || status;
  }

  /**
   * Transforms payment method code to human-readable text
   */
  private transformPaymentMethod(method: string): string {
    const methodMap: Record<string, string> = {
      '1': 'Credit Card',
      '2': 'House',
      '-8': 'Imported Transaction',
    };
    return methodMap[method] || method;
  }

  /**
   * Constructs delivery time string from API data
   */
  private constructDeliveryTime(data: Record<string, any>): string {
    const when = data.delivery_time_when || '';
    
    if (when === '5') {
      return 'Anytime';
    }
    
    if (when === '2') {
      const hour = data.delivery_time_hour || '';
      const minute = data.delivery_time_minute || '';
      const meridiem = data.delivery_time_meridiem || '';
      return `At ${hour}:${minute} ${meridiem}`;
    }
    
    if (when === '8') {
      const hour = data.delivery_time_hour || '';
      const minute = data.delivery_time_minute || '';
      const meridiem = data.delivery_time_meridiem || '';
      const hour2 = data.delivery_time_hour2 || '';
      const minute2 = data.delivery_time_minute2 || '';
      const meridiem2 = data.delivery_time_meridiem2 || '';
      return `Between ${hour}:${minute} ${meridiem} and ${hour2}:${minute2} ${meridiem2}`;
    }
    
    return '';
  }

  /**
   * Extracts last 4 digits from payment HTML
   */
  private extractLast4(html: string): string {
    const match = html.match(/\*+(\d{4})/);
    return match ? match[1] : '';
  }

  /**
   * Parses order detail API response into OrderDetail object
   */
  private parseOrderDetail(orderId: string, response: OrderDetailApiResponse): OrderDetail {
    try {
      const data = response.data;

      // Transform epoch to date and time
      const buydate = parseInt(String(data.buydate || '0'), 10);
      const orderPlacedDate = buydate > 0 ? format(new Date(buydate * 1000), 'MM/dd/yyyy') : '';
      const orderPlacedTime = buydate > 0 ? format(new Date(buydate * 1000), 'hh:mm a') : '';

      // Parse products
      const products = (data.products || []).map((product: any) => ({
        id: String(product.id || ''),
        name: String(product.name || ''),
        sku: String(product.sku || ''),
        quantity: String(product.quantity || ''),
        unitPrice: String(product.price || ''),
        discount: String(product.discount_amount || ''),
        totalPrice: String(product.total_price || ''),
        upgrade: String(product.upgrade_label || ''),
        thumbnail: String(product.thumbnail || ''),
      }));

      // Calculate subtotal
      const subtotal = products.reduce((sum: number, p: any) => {
        return sum + parseFloat(p.totalPrice || '0');
      }, 0).toFixed(2);

      const orderDetail: OrderDetail = {
        orderId: String(data.id || orderId),
        orderNumber: String(data.pordernum || ''),
        orderStatus: this.transformOrderStatus(String(data.order_status || '')),
        orderType: String(data.desttype || ''),
        hasNotes: String(data.i_has_notes || '0'),
        
        deliverTo: {
          name: String(data.delfullname || ''),
          careOf: String(data.delcare || ''),
          address1: String(data.deladd1 || ''),
          address2: String(data.deladd2 || ''),
          city: String(data.delcity || ''),
          state: String(data.delstate || ''),
          zip: String(data.delzip || ''),
          country: String(data.countrycode || ''),
          homePhone: String(data.deltel || ''),
          cellPhone: String(data.delcell || ''),
          workPhone: String(data.delwork || ''),
          email: String(data.delemail || ''),
        },
        
        pickup: {
          name: String(data.pickup_name || ''),
          phone: String(data.pickup_cell || ''),
        },
        
        billTo: {
          name: String(data.buyerfull || ''),
          careOf: String(data.buyercare || ''),
          address1: String(data.buyeradd1 || ''),
          address2: String(data.buyeradd2 || ''),
          city: String(data.buyercity || ''),
          state: String(data.buyerstate || ''),
          zip: String(data.buyerzip || ''),
          country: String(data.buyercountry || ''),
          email: String(data.buyeremail || ''),
          homePhone: String(data.buyertel || ''),
          workPhone: String(data.buywork || ''),
          cellPhone: String(data.buycell || ''),
        },
        
        delivery: {
          date: String(data.deldate || ''),
          type: String(data.desttype || ''),
          time: this.constructDeliveryTime(data),
        },
        
        orderPlaced: {
          station: String(data.station_id || ''),
          employee: String(data.employee || ''),
          date: orderPlacedDate,
          time: orderPlacedTime,
        },
        
        products,
        
        pricing: {
          subtotal,
          deliveryFees: String(data.deltotal || ''),
          salesTax: String(data.salestax || ''),
          total: String(data.total || ''),
        },
        
        greetingMessage: String(data.cardmsg || ''),
        instructions: String(data.delinst || ''),
        instructions2: String(data.delinst2 || ''),
        onfleetTaskId: '', // set after successful Onfleet task creation
        
        payment: {
          method: this.transformPaymentMethod(String(data.payment_type || '')),
          last4: this.extractLast4(response.html || ''),
          houseAccountName: String(data.houseacct_name || ''),
          houseAccountNumber: String(data.houseacct_num || ''),
          houseAccountContact: String(data.houseacct_contact || ''),
          houseAccountContactNumber: String(data.houseacct_contact_number || ''),
          houseAccountAuthority: String(data.houseacct_approving_authority || ''),
        },
      };

      // Validate with Zod schema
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

