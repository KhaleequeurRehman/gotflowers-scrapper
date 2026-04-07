export interface GotFlowersConfig {
  url: string;
  email: string;
  password: string;
}

export interface ScraperConfig {
  headless: boolean;
  retryAttempts: number;
  retryDelay: number;
}

export interface AppConfig {
  gotflowers: GotFlowersConfig;
  scraper: ScraperConfig;
  database: DatabaseConfig;
  onfleet: OnfleetConfig;
  logLevel: string;
  logRetentionDays: string;
}

export interface DatabaseConfig {
  url: string;
}

export interface OnfleetConfig {
  apiKey: string;
}
