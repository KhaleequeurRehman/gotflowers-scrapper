// Configuration types

export interface GotFlowersConfig {
  url: string;
  email: string;
  password: string;
}

export interface ScraperConfig {
  headless: boolean;
  timeout: number;
  retryAttempts: number;
  retryDelay: number;
}

export interface OutputConfig {
  directory: string;
  filename: string;
}

export interface DatabaseConfig {
  url: string;
}

export interface OnfleetConfig {
  apiKey: string;
}

export interface AppConfig {
  gotflowers: GotFlowersConfig;
  scraper: ScraperConfig;
  output: OutputConfig;
  database: DatabaseConfig;
  onfleet: OnfleetConfig;
  logLevel: string;
}
