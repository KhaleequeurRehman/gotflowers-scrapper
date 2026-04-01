// Orders repository - Database operations for orders
// Handles CRUD operations with deduplication

import { PrismaClient } from '@prisma/client';
import { OrderDetail } from '../../types/order.types';
import { loggingService } from '../../services/logging.service';
import { ApplicationError } from '../../errors/application.error';
import { ERROR_CODES, HTTP_STATUS } from '../../config/constants.config';
import { getErrorMessage } from '../../utils/error.util';

export class OrdersRepository {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  /**
   * Upserts order (insert or update if exists)
   * Deduplication based on orderNumber
   */
  async upsertOrder(orderDetail: OrderDetail): Promise<void> {
    try {
      await this.prisma.order.upsert({
        where: { orderNumber: orderDetail.orderNumber },
        update: {
          orderId: orderDetail.orderId,
          orderStatus: orderDetail.orderStatus,
          orderType: orderDetail.orderType,
          hasNotes: orderDetail.hasNotes,
          deliverTo: orderDetail.deliverTo as any,
          pickup: orderDetail.pickup as any,
          billTo: orderDetail.billTo as any,
          delivery: orderDetail.delivery as any,
          orderPlaced: orderDetail.orderPlaced as any,
          products: orderDetail.products as any,
          pricing: orderDetail.pricing as any,
          greetingMessage: orderDetail.greetingMessage,
          instructions: orderDetail.instructions,
          instructions2: orderDetail.instructions2,
          payment: orderDetail.payment as any,
        },
        create: {
          orderId: orderDetail.orderId,
          orderNumber: orderDetail.orderNumber,
          orderStatus: orderDetail.orderStatus,
          orderType: orderDetail.orderType,
          hasNotes: orderDetail.hasNotes,
          deliverTo: orderDetail.deliverTo as any,
          pickup: orderDetail.pickup as any,
          billTo: orderDetail.billTo as any,
          delivery: orderDetail.delivery as any,
          orderPlaced: orderDetail.orderPlaced as any,
          products: orderDetail.products as any,
          pricing: orderDetail.pricing as any,
          greetingMessage: orderDetail.greetingMessage,
          instructions: orderDetail.instructions,
          instructions2: orderDetail.instructions2,
          payment: orderDetail.payment as any,
        },
      });

      loggingService.debug(`Order ${orderDetail.orderNumber} upserted successfully`);
    } catch (error) {
      throw new ApplicationError(
        `Failed to upsert order: ${getErrorMessage(error)}`,
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODES.DATABASE_ERROR,
        false,
        { orderNumber: orderDetail.orderNumber, error }
      );
    }
  }

  /**
   * Bulk upsert orders
   */
  async upsertOrders(orderDetails: OrderDetail[]): Promise<void> {
    try {
      loggingService.info(`Upserting ${orderDetails.length} orders to database...`);

      for (const orderDetail of orderDetails) {
        await this.upsertOrder(orderDetail);
      }

      loggingService.info(`Successfully upserted ${orderDetails.length} orders`);
    } catch (error) {
      throw new ApplicationError(
        `Failed to bulk upsert orders: ${getErrorMessage(error)}`,
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODES.DATABASE_ERROR,
        false,
        error
      );
    }
  }

  /**
   * Deletes orders created today whose orderNumber is not in the provided list
   * Used to sync DB when API count drops (cancellations)
   */
  async deleteOrdersNotInForToday(orderNumbers: string[]): Promise<number> {
    try {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);

      const endOfDay = new Date();
      endOfDay.setHours(23, 59, 59, 999);

      const result = await this.prisma.order.deleteMany({
        where: {
          createdAt: { gte: startOfDay, lte: endOfDay },
          orderNumber: { notIn: orderNumbers },
        },
      });

      loggingService.info(`Deleted ${result.count} cancelled orders from DB`);
      return result.count;
    } catch (error) {
      throw new ApplicationError(
        `Failed to delete cancelled orders: ${getErrorMessage(error)}`,
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODES.DATABASE_ERROR,
        false,
        error
      );
    }
  }

  /**
   * Get order by orderNumber
   */
  async getOrderByOrderNumber(orderNumber: string): Promise<any | null> {
    try {
      return await this.prisma.order.findUnique({
        where: { orderNumber },
      });
    } catch (error) {
      throw new ApplicationError(
        `Failed to get order: ${getErrorMessage(error)}`,
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODES.DATABASE_ERROR,
        false,
        { orderNumber, error }
      );
    }
  }

  /**
   * Get order by orderId
   */
  async getOrderByOrderId(orderId: string): Promise<any | null> {
    try {
      return await this.prisma.order.findFirst({
        where: { orderId },
      });
    } catch (error) {
      throw new ApplicationError(
        `Failed to get order: ${getErrorMessage(error)}`,
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODES.DATABASE_ERROR,
        false,
        { orderId, error }
      );
    }
  }

  /**
   * Get all orders
   */
  async getAllOrders(): Promise<any[]> {
    try {
      return await this.prisma.order.findMany({
        orderBy: { createdAt: 'desc' },
      });
    } catch (error) {
      throw new ApplicationError(
        `Failed to get all orders: ${getErrorMessage(error)}`,
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODES.DATABASE_ERROR,
        false,
        error
      );
    }
  }
}
