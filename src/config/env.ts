import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

function getEnvVar(key: string, defaultValue?: string): string {
  const value = process.env[key] || defaultValue;
  if (value === undefined) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

function getEnvVarAsBoolean(key: string, defaultValue: boolean): boolean {
  const value = process.env[key];
  if (value === undefined) {
    return defaultValue;
  }
  return value.toLowerCase() === 'true';
}

function getEnvVarAsNumber(key: string, defaultValue: number): number {
  const value = process.env[key];
  if (value === undefined) {
    return defaultValue;
  }
  const parsed = parseInt(value, 10);
  if (isNaN(parsed)) {
    throw new Error(`Environment variable ${key} must be a number`);
  }
  return parsed;
}

export const config = {
  gotflowers: {
    url: getEnvVar('GOTFLOWERS_URL'),
    email: getEnvVar('GOTFLOWERS_EMAIL'),
    password: getEnvVar('GOTFLOWERS_PASSWORD'),
  },
  scraper: {
    headless: getEnvVarAsBoolean('HEADLESS', true),
    timeout: getEnvVarAsNumber('TIMEOUT_MS', 30000),
    retryAttempts: getEnvVarAsNumber('RETRY_ATTEMPTS', 3),
    retryDelay: getEnvVarAsNumber('RETRY_DELAY_MS', 2000),
  },
  output: {
    directory: getEnvVar('OUTPUT_DIR', './output'),
    filename: getEnvVar('OUTPUT_FILENAME', 'orders.json'),
  },
  cron: {
    enabled: getEnvVarAsBoolean('CRON_ENABLED', false),
    schedule: getEnvVar('CRON_SCHEDULE', '*/5 * * * *'),
  },
} as const;

export type Config = typeof config;
