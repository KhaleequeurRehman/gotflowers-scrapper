export interface Order {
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

export interface ScraperConfig {
  headless: boolean;
  timeout: number;
  retryAttempts: number;
  retryDelay: number;
}
