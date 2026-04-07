import { z } from 'zod';

export const OrderSchema = z.object({
  orderId: z.string().min(1, 'Order ID is required'),
  orderNumber: z.string().min(1, 'Order number is required'),
  buyerName: z.string().min(1, 'Buyer name is required'),
  phone: z.string().default(''),
  deliveryAddress: z.string().min(1, 'Delivery address is required'),
  orderDate: z.string().optional(),
  deliveryDate: z.string().optional(),
  deliveryTime: z.string().optional(),
  deliveryStatus: z.string().optional(),
  price: z.string().optional(),
});

export const ApiResponseSchema = z.object({
  data: z.object({
    columns_info: z.unknown().optional(),
    columns: z.unknown().optional(),
    data: z.array(z.array(z.unknown())),
    records: z.number().optional(),
    total_rows: z.string().optional(),
  }),
});

export const OrderDetailSchema = z.object({
  orderId: z.string().default(''),
  orderNumber: z.string().default(''),
  orderStatus: z.string().default(''),

  deliverTo: z.object({
    name: z.string().default(''),
    address1: z.string().default(''),
    address2: z.string().default(''),
    city: z.string().default(''),
    state: z.string().default(''),
    zip: z.string().default(''),
    homePhone: z.string().default(''),
    cellPhone: z.string().default(''),
    workPhone: z.string().default(''),
    email: z.string().default(''),
  }),

  billTo: z.object({
    name: z.string().default(''),
    email: z.string().default(''),
    phone: z.string().default(''),
  }),

  delivery: z.object({
    date: z.string().default(''),
    time: z.string().default(''),
  }),

  pricing: z.object({
    total: z.string().default(''),
  }),

  greetingMessage: z.string().default(''),
  instructions: z.string().default(''),
  instructions2: z.string().default(''),
  onfleetTaskId: z.string().default(''),
});
