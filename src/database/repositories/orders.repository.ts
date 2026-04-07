import { PrismaClient, Order } from '@prisma/client';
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

  async upsertOrder(orderDetail: OrderDetail): Promise<void> {
    try {
      const data = {
        orderId: orderDetail.orderId,
        orderStatus: orderDetail.orderStatus,
        recipientName: orderDetail.deliverTo.name,
        recipientPhone: orderDetail.deliverTo.cellPhone || orderDetail.deliverTo.homePhone || orderDetail.deliverTo.workPhone,
        recipientEmail: orderDetail.deliverTo.email,
        deliveryAddress1: orderDetail.deliverTo.address1,
        deliveryAddress2: orderDetail.deliverTo.address2,
        deliveryCity: orderDetail.deliverTo.city,
        deliveryState: orderDetail.deliverTo.state,
        deliveryZip: orderDetail.deliverTo.zip,
        deliveryDate: orderDetail.delivery.date,
        deliveryTime: orderDetail.delivery.time,
        totalAmount: orderDetail.pricing.total,
        greetingMessage: orderDetail.greetingMessage,
        instructions: orderDetail.instructions,
        instructions2: orderDetail.instructions2,
        onfleetTaskId: orderDetail.onfleetTaskId,
        billToName: orderDetail.billTo.name,
        billToEmail: orderDetail.billTo.email,
        billToPhone: orderDetail.billTo.phone,
      };

      await this.prisma.order.upsert({
        where: { orderNumber: orderDetail.orderNumber },
        update: data,
        create: { orderNumber: orderDetail.orderNumber, ...data },
      });

      loggingService.debug(`Order ${orderDetail.orderNumber} upserted successfully`);
    } catch (error) {
      throw new ApplicationError(`Failed to upsert order: ${getErrorMessage(error)}`, HTTP_STATUS.INTERNAL_SERVER_ERROR, ERROR_CODES.DATABASE_ERROR, false, { orderNumber: orderDetail.orderNumber, error });
    }
  }

  async deleteOrdersNotInForToday(orderNumbers: string[]): Promise<number> {
    try {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date();
      endOfDay.setHours(23, 59, 59, 999);

      const result = await this.prisma.order.deleteMany({
        where: { createdAt: { gte: startOfDay, lte: endOfDay }, orderNumber: { notIn: orderNumbers } },
      });

      loggingService.info(`Deleted ${result.count} cancelled orders from DB`);
      return result.count;
    } catch (error) {
      throw new ApplicationError(`Failed to delete cancelled orders: ${getErrorMessage(error)}`, HTTP_STATUS.INTERNAL_SERVER_ERROR, ERROR_CODES.DATABASE_ERROR, false, error);
    }
  }

  async getOrderByOrderNumber(orderNumber: string): Promise<Order | null> {
    try {
      return await this.prisma.order.findUnique({ where: { orderNumber } });
    } catch (error) {
      throw new ApplicationError(`Failed to get order: ${getErrorMessage(error)}`, HTTP_STATUS.INTERNAL_SERVER_ERROR, ERROR_CODES.DATABASE_ERROR, false, { orderNumber, error });
    }
  }

  async getOrderByOrderId(orderId: string): Promise<Order | null> {
    try {
      return await this.prisma.order.findFirst({ where: { orderId } });
    } catch (error) {
      throw new ApplicationError(`Failed to get order: ${getErrorMessage(error)}`, HTTP_STATUS.INTERNAL_SERVER_ERROR, ERROR_CODES.DATABASE_ERROR, false, { orderId, error });
    }
  }

  async getAllOrders(): Promise<Order[]> {
    try {
      return await this.prisma.order.findMany({ orderBy: { createdAt: 'desc' } });
    } catch (error) {
      throw new ApplicationError(`Failed to get all orders: ${getErrorMessage(error)}`, HTTP_STATUS.INTERNAL_SERVER_ERROR, ERROR_CODES.DATABASE_ERROR, false, error);
    }
  }
}
