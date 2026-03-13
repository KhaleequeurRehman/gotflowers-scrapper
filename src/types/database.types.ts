// Database related types

export interface ScrapeLogData {
  status: string;
  totalOrders: number;
  errorMessage?: string;
  errorCode?: string;
  context?: Record<string, unknown>;
  startedAt: Date;
  completedAt: Date;
}

export interface CreateScrapeLogInput {
  status: string;
  totalOrders: number;
  errorMessage?: string;
  errorCode?: string;
  context?: Record<string, unknown>;
  startedAt: Date;
  completedAt: Date;
}
