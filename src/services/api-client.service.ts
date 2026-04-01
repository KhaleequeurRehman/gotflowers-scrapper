// API client service for GotFlowers API calls
// Handles API requests with validation and retry logic

import { Page } from 'playwright';
import { loggingService } from './logging.service';
import { ApiResponse, ApiFilters, OrderDetailApiResponse } from '../types/order.types';
import { ApiResponseSchema } from '../models/order.model';
import { ApplicationError } from '../errors/application.error';
import { ERROR_CODES, HTTP_STATUS, API_CONFIG } from '../config/constants.config';
import { withRetry } from '../utils/retry.util';
import { config } from '../config/environment.config';
import { getCurrentDateForApi } from '../utils/date.util';
import { getErrorMessage } from '../utils/error.util';

export class ApiClientService {
  private page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Builds API URL with query parameters
   */
  private buildApiUrl(start: number, limit: number, filters: Partial<ApiFilters>): string {
    const params = new URLSearchParams({
      sort_field: API_CONFIG.SORT_FIELD,
      mode: API_CONFIG.MODE,
      show_icons: API_CONFIG.SHOW_ICONS,
      version: API_CONFIG.VERSION,
      'filters[date_range]': filters.date_range || '1',
      'filters[date_range_from]': filters.date_range_from || getCurrentDateForApi(),
      'filters[date_range_to]': filters.date_range_to || getCurrentDateForApi(),
      'filters[store]': filters.store || '-1',
      'filters[payment_type]': filters.payment_type || '-1',
      'filters[payment_status]': filters.payment_status || '-1',
      'filters[delivery_status]': filters.delivery_status || '-1',
      'filters[order_type]': filters.order_type || 'All',
      'filters[occasion]': filters.occasion || '-1',
      'filters[id]': filters.id || '',
      'filters[type]': filters.type || '',
      'filters[pod]': filters.pod || 'delivery',
      'filters[address]': filters.address || '-1',
      'filters[address_part]': filters.address_part || 'name',
      'filters[address_value]': filters.address_value || '',
      'filters[salesperson]': filters.salesperson || '-1',
      start: start.toString(),
      limit: limit.toString(),
    });

    return `${API_CONFIG.BASE_URL}?${params.toString()}`;
  }

  /**
   * Fetches data from API with retry logic
   */
  private async fetchWithRetry(url: string): Promise<ApiResponse> {
    return withRetry(
      async () => {
        try {
          const response = await this.page.evaluate(async (apiUrl: string) => {
            const res = await fetch(apiUrl);
            if (!res.ok) {
              throw new Error(`HTTP ${res.status}: ${res.statusText}`);
            }
            return await res.json();
          }, url);

          // Validate response with Zod
          const validated = ApiResponseSchema.parse(response);
          return validated;
        } catch (error) {
          if (error instanceof Error) {
            throw new ApplicationError(
              `API request failed: ${error.message}`,
              HTTP_STATUS.INTERNAL_SERVER_ERROR,
              ERROR_CODES.API_ERROR,
              true,
              { url }
            );
          }
          throw error;
        }
      },
      {
        attempts: config.scraper.retryAttempts,
        delay: config.scraper.retryDelay,
        backoff: 'exponential',
        onRetry: (error, attempt) => {
          loggingService.warn(`API request retry ${attempt}/${config.scraper.retryAttempts}`, {
            error: error.message,
          });
        },
      }
    );
  }

  /**
   * Gets total count of orders
   */
  async getTotalOrdersCount(filters: Partial<ApiFilters> = {}): Promise<number> {
    loggingService.info('Fetching total orders count...');

    const url = this.buildApiUrl(1, API_CONFIG.INITIAL_LIMIT, filters);
    const response = await this.fetchWithRetry(url);

    // Validate response structure
    if (!response.data || !response.data.total_rows) {
      throw new ApplicationError(
        'Invalid API response: missing total_rows',
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODES.VALIDATION_ERROR,
        false,
        { response }
      );
    }

    const totalRows = parseInt(response.data.total_rows, 10);

    if (isNaN(totalRows) || totalRows < 0) {
      throw new ApplicationError(
        'Invalid total_rows value',
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODES.VALIDATION_ERROR,
        false,
        { totalRows: response.data.total_rows }
      );
    }

    loggingService.info(`Total orders found: ${totalRows}`);
    return totalRows;
  }

  /**
   * Fetches all orders data
   */
  async fetchAllOrders(totalRows: number, filters: Partial<ApiFilters> = {}, start: number = 1): Promise<unknown[][]> {
    if (totalRows === 0) {
      loggingService.info('No orders to fetch');
      return [];
    }

    loggingService.info(`Fetching ${totalRows} orders from offset ${start}...`);

    const url = this.buildApiUrl(start, totalRows, filters);
    const response = await this.fetchWithRetry(url);

    // Validate response structure
    if (!response.data || !response.data.data || !Array.isArray(response.data.data)) {
      throw new ApplicationError(
        'Invalid API response: missing or invalid data array',
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODES.VALIDATION_ERROR,
        false,
        { response }
      );
    }

    const actualRecords = response.data.data.length;
    loggingService.info(`Received ${actualRecords} orders`);

    if (actualRecords !== totalRows) {
      loggingService.warn(`Expected ${totalRows} orders but received ${actualRecords}`);
    }

    return response.data.data;
  }

  /**
   * Fetches order details for a specific order
   */
  async getOrderDetails(orderId: string): Promise<OrderDetailApiResponse> {
    return withRetry(
      async () => {
        try {
          loggingService.debug(`Fetching details for order ${orderId}...`);

          const response = await this.page.evaluate(async (params: { apiUrl: string; orderId: string }) => {
            const formData = new URLSearchParams();
            formData.append('order_id', params.orderId);
            formData.append('options', JSON.stringify({
              barcode: 0,
              add: 0,
              print: 0,
              resend: 0,
              viewing: 1,
              actions: 1,
            }));

            const res = await fetch(params.apiUrl, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
              },
              body: formData.toString(),
            });

            if (!res.ok) {
              throw new Error(`HTTP ${res.status}: ${res.statusText}`);
            }

            return await res.json();
          }, { apiUrl: API_CONFIG.ORDER_DETAILS_URL, orderId });

          // Validate response structure
          if (!response || !response.data) {
            throw new ApplicationError(
              'Invalid order details response: missing data',
              HTTP_STATUS.INTERNAL_SERVER_ERROR,
              ERROR_CODES.VALIDATION_ERROR,
              false,
              { orderId, response }
            );
          }

          return response as OrderDetailApiResponse;
        } catch (error) {
          throw new ApplicationError(
            `Order details fetch failed: ${getErrorMessage(error)}`,
            HTTP_STATUS.INTERNAL_SERVER_ERROR,
            ERROR_CODES.API_ERROR,
            true,
            { orderId, error }
          );
        }
      },
      {
        attempts: config.scraper.retryAttempts,
        delay: config.scraper.retryDelay,
        backoff: 'exponential',
        onRetry: (error, attempt) => {
          loggingService.warn(`Order details retry ${attempt}/${config.scraper.retryAttempts}`, {
            orderId,
            error: error.message,
          });
        },
      }
    );
  }
}
