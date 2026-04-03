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
  totalRows?: number; // cumulative total from API, used for incremental offset tracking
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

export interface OrderDetail {
  orderId: string;
  orderNumber: string;
  orderStatus: string;

  deliverTo: {
    name: string;
    address1: string;
    address2: string;
    city: string;
    state: string;
    zip: string;
    homePhone: string;
    cellPhone: string;
    workPhone: string;
    email: string;
  };

  delivery: {
    date: string;
    time: string;
  };

  pricing: {
    total: string;
  };

  greetingMessage: string;
  instructions: string;
  instructions2: string;
  onfleetTaskId: string;
}

export interface OrderDetailApiResponse {
  html: string;
  data: Record<string, unknown>;
}
