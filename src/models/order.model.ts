// Zod validation schemas for orders and API responses

import { z } from 'zod';

// Order schema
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

// API response schema
export const ApiResponseSchema = z.object({
  data: z.object({
    columns_info: z.unknown().optional(),
    columns: z.unknown().optional(),
    data: z.array(z.array(z.unknown())),
    records: z.number().optional(),
    total_rows: z.string().optional(),
  }),
});

// Array of orders schema
export const OrdersArraySchema = z.array(OrderSchema);

// Scraping result schema
export const ScrapingResultSchema = z.object({
  success: z.boolean(),
  orders: OrdersArraySchema,
  scrapedAt: z.string(),
  totalOrders: z.number(),
  error: z.string().optional(),
});

// Order detail schema - all fields default to empty string if missing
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

// Type inference from schemas
export type OrderValidated = z.infer<typeof OrderSchema>;
export type ApiResponseValidated = z.infer<typeof ApiResponseSchema>;
export type ScrapingResultValidated = z.infer<typeof ScrapingResultSchema>;
export type OrderDetailValidated = z.infer<typeof OrderDetailSchema>;
