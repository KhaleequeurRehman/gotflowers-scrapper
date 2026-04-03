// Database related types

export interface CreateScrapeLogInput {
  status: string;
  totalOrders: number;
  scrapeDate: string;
  errorMessage?: string;
  errorCode?: string;
  startedAt: Date;
  completedAt: Date;
}
