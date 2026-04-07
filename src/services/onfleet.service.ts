// Onfleet service - handles task creation and retrieval
// Uses Basic Auth with API key as username, empty password

import { loggingService } from './logging.service';
import { ApplicationError } from '../errors/application.error';
import { ERROR_CODES, ONFLEET_CONFIG } from '../config/constants.config';
import { withRetry } from '../utils/retry.util';
import { config } from '../config/environment.config';
import { getErrorMessage } from '../utils/error.util';
import { OrderDetail } from '../types/order.types';
import {
  OnfleetCreateTaskPayload,
  OnfleetCustomField,
  OnfleetMetadata,
  OnfleetTask,
  OnfleetTaskResult,
} from '../types/onfleet.types';

export class OnfleetService {
  private readonly baseUrl: string;
  private readonly authHeader: string;

  constructor() {
    this.baseUrl = ONFLEET_CONFIG.BASE_URL;
    // Onfleet uses Basic Auth: API key as username, empty password
    this.authHeader = `Basic ${Buffer.from(`${config.onfleet.apiKey}:`).toString('base64')}`;
  }

  /**
   * Makes an authenticated request to the Onfleet API
   */
  private async request<T>(
    method: 'GET' | 'POST',
    endpoint: string,
    body?: unknown
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;

    const response = await fetch(url, {
      method,
      headers: {
        'Authorization': this.authHeader,
        'Content-Type': 'application/json',
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => response.statusText);
      throw new ApplicationError(
        `Onfleet API error: ${response.status} ${errorText}`,
        response.status,
        ERROR_CODES.API_ERROR,
        response.status >= 500 || response.status === 429,
        { url, method, status: response.status }
      );
    }

    return response.json() as Promise<T>;
  }

  /**
   * Builds the Onfleet task payload from an OrderDetail
   */
  private buildTaskPayload(order: OrderDetail): OnfleetCreateTaskPayload {
    const { deliverTo, delivery } = order;

    // Address — address2 goes as apartment field, excluded from unparsed
    const unparsedAddress = `${deliverTo.address1}, ${deliverTo.city}, ${deliverTo.state} ${deliverTo.zip}` || 'N/A';

    // Name
    const name = deliverTo.name || 'N/A';

    // Phone priority: cellPhone → homePhone → workPhone, strip non-digits, fallback to default if invalid
    const rawPhone = deliverTo.cellPhone || deliverTo.homePhone || deliverTo.workPhone;
    const digitsOnly = rawPhone.replace(/\D/g, '');
    const phone = digitsOnly.length >= 10 ? digitsOnly : '2127272800';

    if (digitsOnly.length < 10) {
      loggingService.warn(`Order ${order.orderNumber} — no valid phone found, using default`);
    }

    // Combine delivery instructions
    const notesParts = [order.instructions, order.instructions2].filter(Boolean);
    const notesBody = notesParts.join('\n');
    const notes = `Order Number: ${order.orderNumber}\nNotes: ${notesBody}`;

    // Metadata
    const metadata: OnfleetMetadata[] = [
      { name: 'orderId',      type: 'string', value: order.orderId      || 'N/A', visibility: ['dashboard'] },
      { name: 'orderNumber',  type: 'string', value: order.orderNumber  || 'N/A', visibility: ['dashboard'] },
      { name: 'deliveryDate', type: 'string', value: delivery.date      || 'N/A', visibility: ['dashboard'] },
      { name: 'deliveryTime', type: 'string', value: delivery.time      || 'N/A', visibility: ['dashboard'] },
      { name: 'senderName',   type: 'string', value: order.billTo.name  || 'N/A', visibility: ['dashboard'] },
      { name: 'senderEmail',  type: 'string', value: order.billTo.email || 'N/A', visibility: ['dashboard'] },
      { name: 'senderPhone',  type: 'string', value: order.billTo.phone || 'N/A', visibility: ['dashboard'] },
    ];

    return {
      destination: {
        address: {
          unparsed: unparsedAddress,
          ...(deliverTo.address2 && deliverTo.address2.trim() !== '' ? { apartment: deliverTo.address2 } : {}),
        },
      },
      recipients: [
        {
          name,
          phone,
          skipSMSNotifications: false,
        },
      ],
      notes,
      metadata,
      customFields: [
        { key: 'orderNumber', value: order.orderNumber },
        { key: 'deliveryDate', value: delivery.date || 'N/A' },
      ] as OnfleetCustomField[],
    };
  }

  /**
   * Creates a task in Onfleet from an OrderDetail
   */
  async createTask(order: OrderDetail): Promise<OnfleetTaskResult> {
    return withRetry(
      async () => {
        try {
          loggingService.info(`Creating Onfleet task for order ${order.orderNumber}...`);

          const payload = this.buildTaskPayload(order);
          const task = await this.request<OnfleetTask>(
            'POST',
            ONFLEET_CONFIG.ENDPOINTS.TASKS,
            payload
          );

          loggingService.info(`Onfleet task created for order ${order.orderNumber}`, {
            taskId: task.id,
            trackingURL: task.trackingURL,
          });

          return { success: true, task };
        } catch (error) {
          const message = getErrorMessage(error);
          loggingService.error(`Failed to create Onfleet task for order ${order.orderNumber}`, {
            error: message,
          });

          if (error instanceof ApplicationError && !error.isRetryable) {
            return { success: false, error: message };
          }

          throw error;
        }
      },
      {
        attempts: config.scraper.retryAttempts,
        delay: config.scraper.retryDelay,
        backoff: 'exponential',
        onRetry: (error, attempt) => {
          loggingService.warn(
            `Onfleet createTask retry ${attempt}/${config.scraper.retryAttempts} for order ${order.orderNumber}`,
            { error: error.message }
          );
        },
      }
    );
  }

  /**
   * Retrieves a task from Onfleet by task ID
   */
  async getTask(taskId: string): Promise<OnfleetTaskResult> {
    try {
      loggingService.debug(`Fetching Onfleet task ${taskId}...`);

      const task = await this.request<OnfleetTask>(
        'GET',
        `${ONFLEET_CONFIG.ENDPOINTS.TASKS}/${taskId}`
      );

      return { success: true, task };
    } catch (error) {
      const message = getErrorMessage(error);
      loggingService.error(`Failed to fetch Onfleet task ${taskId}`, { error: message });
      return { success: false, error: message };
    }
  }
}
