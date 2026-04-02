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
  orderType: string;
  hasNotes: string;
  
  deliverTo: {
    name: string;
    careOf: string;
    address1: string;
    address2: string;
    city: string;
    state: string;
    zip: string;
    country: string;
    homePhone: string;
    cellPhone: string;
    workPhone: string;
    email: string;
  };
  
  pickup: {
    name: string;
    phone: string;
  };
  
  billTo: {
    name: string;
    careOf: string;
    address1: string;
    address2: string;
    city: string;
    state: string;
    zip: string;
    country: string;
    email: string;
    homePhone: string;
    workPhone: string;
    cellPhone: string;
  };
  
  delivery: {
    date: string;
    type: string;
    time: string;
  };
  
  orderPlaced: {
    station: string;
    employee: string;
    date: string;
    time: string;
  };
  
  products: Array<{
    id: string;
    name: string;
    sku: string;
    quantity: string;
    unitPrice: string;
    discount: string;
    totalPrice: string;
    upgrade: string;
    thumbnail: string;
  }>;
  
  pricing: {
    subtotal: string;
    deliveryFees: string;
    salesTax: string;
    total: string;
  };
  
  greetingMessage: string;
  instructions: string;
  instructions2: string;
  onfleetTaskId: string;
  
  payment: {
    method: string;
    last4: string;
    houseAccountName: string;
    houseAccountNumber: string;
    houseAccountContact: string;
    houseAccountContactNumber: string;
    houseAccountAuthority: string;
  };
}

export interface OrderDetailApiResponse {
  html: string;
  data: Record<string, any>;
}

export interface OrderDetailsResult {
  success: boolean;
  orderDetails: OrderDetail[];
  scrapedAt: string;
  totalDetails: number;
  error?: string;
}
