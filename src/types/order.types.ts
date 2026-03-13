// Order related types

export interface Order {
  orderId: string;
  orderNumber: string;
  buyerName: string;
  phone: string;
  deliveryAddress: string;
  orderDate?: string;
  deliveryDate?: string;
  deliveryTime?: string;
  deliveryStatus?: string;
  price?: string;
}

export interface ScrapingResult {
  success: boolean;
  orders: Order[];
  scrapedAt: string;
  totalOrders: number;
  error?: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface ApiResponse {
  data: {
    columns_info?: unknown;
    columns?: unknown;
    data: unknown[][];
    records?: number;
    total_rows?: string;
  };
}

export interface ApiFilters {
  date_range: string;
  date_range_from: string;
  date_range_to: string;
  store: string;
  payment_type: string;
  payment_status: string;
  delivery_status: string;
  order_type: string;
  occasion: string;
  id: string;
  type: string;
  pod: string;
  address: string;
  address_part: string;
  address_value: string;
  salesperson: string;
}
