import { Page, Locator } from 'playwright';
import { Order } from '../types/order';
import { config } from '../config/env';
import { logger } from '../utils/logger';

type OrderKey = keyof Order;

export class OrdersScraper {
  private page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async scrapeOrders(): Promise<Order[]> {
    logger.info('Starting orders scrape...');

    try {
      // Navigate to orders page
      await this.navigateToOrdersPage();

      // Wait for orders table/list to load
      await this.waitForOrdersToLoad();

      // Extract all orders
      const orders = await this.extractOrders();

      logger.info(`Successfully scraped ${orders.length} orders`);
      return orders;
    } catch (error) {
      logger.error(`Failed to scrape orders: ${error instanceof Error ? error.message : 'Unknown error'}`);
      throw error;
    }
  }

  private async navigateToOrdersPage(): Promise<void> {
    const ordersUrl = `${config.gotflowers.url}/#gfn_manage_orders`;

    // Try direct navigation first
    logger.debug(`Navigating to orders page: ${ordersUrl}`);
    await this.page.goto(ordersUrl, { waitUntil: 'networkidle' });

    // If direct navigation didn't work, try finding orders link
    const currentUrl = this.page.url();
    if (!currentUrl.includes('/orders')) {
      logger.debug('Direct navigation failed, looking for orders link...');

      const ordersLinkSelectors = [
        'a:has-text("Orders")',
        'a[href*="/orders"]',
        '.nav-link:has-text("Orders")',
        '[data-testid="orders-link"]',
      ];

      for (const selector of ordersLinkSelectors) {
        try {
          const link = this.page.locator(selector).first();
          if (await link.isVisible({ timeout: 2000 })) {
            await link.click();
            await this.page.waitForNavigation({ waitUntil: 'networkidle' });
            break;
          }
        } catch {
          // Try next selector
        }
      }
    }

    logger.debug('Orders page loaded');
  }

  private async waitForOrdersToLoad(): Promise<void> {
    const tableSelectors = [
      '.gf_dynamic_table',
      'table.gf_dynamic_table',
      'table',
      '.orders-table',
      '.orders-list',
    ];

    for (const selector of tableSelectors) {
      try {
        await this.page.waitForSelector(selector, { timeout: 10000 });
        logger.debug(`Orders container found: ${selector}`);
        return;
      } catch {
        // Try next selector
      }
    }

    // Wait a bit more for dynamic content
    await this.page.waitForTimeout(3000);
    logger.warn('Could not find specific orders container, proceeding with extraction');
  }

  private async extractOrders(): Promise<Order[]> {
    // Try table-based extraction first
    const tableOrders = await this.extractFromTable();
    if (tableOrders.length > 0) {
      return tableOrders;
    }

    // Try card/list-based extraction
    const listOrders = await this.extractFromList();
    if (listOrders.length > 0) {
      return listOrders;
    }

    // Fallback: Generic extraction
    const genericOrders = await this.extractGeneric();
    return genericOrders;
  }

  private async extractFromTable(): Promise<Order[]> {
    const orders: Order[] = [];

    try {
      // Check for gf_dynamic_table first, then fallback to generic table
      let tableSelector = '.gf_dynamic_table';
      let tableExists = await this.page.locator(tableSelector).count() > 0;

      if (!tableExists) {
        tableSelector = 'table';
        tableExists = await this.page.locator(tableSelector).count() > 0;
      }

      if (!tableExists) {
        return orders;
      }

      logger.debug(`Using table selector: ${tableSelector}`);

      // Get all table rows (skip header)
      const rows = await this.page.locator(`${tableSelector} tbody tr, ${tableSelector} tr:not(:first-child)`).all();
      logger.debug(`Found ${rows.length} table rows`);

      for (const row of rows) {
        try {
          const cells = await row.locator('td').all();
          if (cells.length === 0) continue;

          const order = await this.parseTableRow(cells);
          if (order && order.orderNumber) {
            orders.push(order);
          }
        } catch (error) {
          logger.debug(`Failed to parse row: ${error instanceof Error ? error.message : 'Unknown'}`);
        }
      }
    } catch (error) {
      logger.debug(`Table extraction failed: ${error instanceof Error ? error.message : 'Unknown'}`);
    }

    return orders;
  }

  private async parseTableRow(cells: ReturnType<ReturnType<Page['locator']>['all']> extends Promise<infer T> ? T : never): Promise<Order | null> {
    const cellTexts: string[] = [];

    for (const cell of cells) {
      const text = await cell.textContent();
      cellTexts.push((text || '').trim());
    }

    if (cellTexts.length < 2) return null;

    // Try to intelligently map cells to order fields
    // This is a best-effort approach - adjust based on actual table structure
    const order: Order = {
      orderNumber: '',
      buyerName: '',
      phone: '',
      deliveryAddress: '',
    };

    // Common patterns for field detection
    for (let i = 0; i < cellTexts.length; i++) {
      const text = cellTexts[i];

      // Order number - usually starts with # or is numeric
      if (!order.orderNumber && (text.startsWith('#') || /^\d{4,}$/.test(text) || /^[A-Z]{2,}\d+/.test(text))) {
        order.orderNumber = text.replace('#', '');
        continue;
      }

      // Phone number
      if (!order.phone && /[\d\-\(\)\+]{7,}/.test(text)) {
        order.phone = text;
        continue;
      }

      // Date patterns
      if (/\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}/.test(text) || /\w{3,}\s+\d{1,2},?\s*\d{4}/.test(text)) {
        if (!order.orderDate) {
          order.orderDate = text;
        } else if (!order.deliveryDate) {
          order.deliveryDate = text;
        }
        continue;
      }

      // Address - usually contains street indicators
      if (!order.deliveryAddress && /\d+.*(?:st|street|ave|avenue|rd|road|blvd|dr|drive|ln|lane|way|ct|court)/i.test(text)) {
        order.deliveryAddress = text;
        continue;
      }

      // Buyer name - usually 2-3 words, all letters
      if (!order.buyerName && /^[A-Za-z\s]{3,}$/.test(text) && text.includes(' ')) {
        order.buyerName = text;
        continue;
      }
    }

    // Fallback: assign by position if fields are still empty
    if (!order.orderNumber && cellTexts[0]) order.orderNumber = cellTexts[0];
    if (!order.buyerName && cellTexts[1]) order.buyerName = cellTexts[1];

    return order;
  }

  private async extractFromList(): Promise<Order[]> {
    const orders: Order[] = [];

    try {
      const itemSelectors = [
        '.order-item',
        '.order-card',
        '.order-row',
        '[data-testid="order-item"]',
        '.list-item',
      ];

      for (const selector of itemSelectors) {
        const items = await this.page.locator(selector).all();
        if (items.length === 0) continue;

        logger.debug(`Found ${items.length} order items with selector: ${selector}`);

        for (const item of items) {
          try {
            const order = await this.parseOrderItem(item);
            if (order && order.orderNumber) {
              orders.push(order);
            }
          } catch (error) {
            logger.debug(`Failed to parse item: ${error instanceof Error ? error.message : 'Unknown'}`);
          }
        }

        if (orders.length > 0) break;
      }
    } catch (error) {
      logger.debug(`List extraction failed: ${error instanceof Error ? error.message : 'Unknown'}`);
    }

    return orders;
  }

  private async parseOrderItem(item: Locator): Promise<Order | null> {
    const order: Order = {
      orderNumber: '',
      buyerName: '',
      phone: '',
      deliveryAddress: '',
    };

    // Try to find specific fields within the item
    const fieldMappings: Array<{ field: OrderKey; selectors: string[] }> = [
      { field: 'orderNumber', selectors: ['.order-number', '.order-id', '[data-field="order-number"]', 'h3', 'h4'] },
      { field: 'buyerName', selectors: ['.buyer-name', '.customer-name', '.name', '[data-field="buyer"]'] },
      { field: 'phone', selectors: ['.phone', '.telephone', '[data-field="phone"]', 'a[href^="tel:"]'] },
      { field: 'deliveryAddress', selectors: ['.address', '.delivery-address', '[data-field="address"]'] },
      { field: 'orderDate', selectors: ['.order-date', '.created-at', '[data-field="order-date"]'] },
      { field: 'deliveryDate', selectors: ['.delivery-date', '.deliver-by', '[data-field="delivery-date"]'] },
    ];

    for (const mapping of fieldMappings) {
      for (const selector of mapping.selectors) {
        try {
          const element = item.locator(selector).first();
          if (await element.isVisible({ timeout: 500 })) {
            const text = await element.textContent();
            if (text) {
              order[mapping.field] = text.trim();
              break;
            }
          }
        } catch {
          // Try next selector
        }
      }
    }

    return order.orderNumber ? order : null;
  }

  private async extractGeneric(): Promise<Order[]> {
    const orders: Order[] = [];

    try {
      // Get all text content and try to parse orders
      const content = await this.page.content();
      logger.debug('Attempting generic extraction from page content');

      // Look for order number patterns in the page
      const orderNumberPattern = /#?\d{4,}|[A-Z]{2,}\d{4,}/g;
      const matches = content.match(orderNumberPattern);

      if (matches) {
        logger.debug(`Found ${matches.length} potential order numbers`);
        // Return unique order numbers as minimal order objects
        const uniqueNumbers = [...new Set(matches)];
        for (const num of uniqueNumbers.slice(0, 100)) { // Limit to first 100
          orders.push({
            orderNumber: num.replace('#', ''),
            buyerName: '',
            phone: '',
            deliveryAddress: '',
          });
        }
      }
    } catch (error) {
      logger.debug(`Generic extraction failed: ${error instanceof Error ? error.message : 'Unknown'}`);
    }

    return orders;
  }

  async scrapeOrderDetails(orderNumber: string): Promise<Order | null> {
    logger.info(`Fetching details for order: ${orderNumber}`);

    try {
      // Navigate to order detail page
      const detailUrl = `${config.gotflowers.url}/orders/${orderNumber}`;
      await this.page.goto(detailUrl, { waitUntil: 'networkidle' });

      // Wait for content to load
      await this.page.waitForTimeout(2000);

      // Extract order details from detail page
      const order = await this.extractOrderDetails();
      if (order) {
        order.orderNumber = orderNumber;
      }

      return order;
    } catch (error) {
      logger.error(`Failed to fetch order details: ${error instanceof Error ? error.message : 'Unknown'}`);
      return null;
    }
  }

  private async extractOrderDetails(): Promise<Order | null> {
    const order: Order = {
      orderNumber: '',
      buyerName: '',
      phone: '',
      deliveryAddress: '',
    };

    const detailSelectors: Array<{ field: OrderKey; labels: string[] }> = [
      { field: 'buyerName', labels: ['Customer', 'Buyer', 'Name', 'Client'] },
      { field: 'phone', labels: ['Phone', 'Tel', 'Mobile', 'Contact'] },
      { field: 'deliveryAddress', labels: ['Address', 'Delivery', 'Ship to', 'Deliver to'] },
      { field: 'orderDate', labels: ['Order Date', 'Created', 'Placed on', 'Date'] },
      { field: 'deliveryDate', labels: ['Delivery Date', 'Deliver by', 'Expected', 'ETA'] },
    ];

    for (const detail of detailSelectors) {
      for (const label of detail.labels) {
        try {
          // Look for label:value patterns
          const valueElement = this.page.locator(`text=${label} >> xpath=following-sibling::*[1]`).first();
          if (await valueElement.isVisible({ timeout: 500 })) {
            const text = await valueElement.textContent();
            if (text) {
              order[detail.field] = text.trim();
              break;
            }
          }
        } catch {
          // Try alternative patterns
        }
      }
    }

    return order;
  }
}
