// Environment configuration with Zod validation
// Validates all environment variables at startup

import { z } from 'zod';
import dotenv from 'dotenv';
import path from 'path';
import { AppConfig } from '../types/config.types';

// Load environment variables
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

// Zod schema for environment variables
const envSchema = z.object({
  // GotFlowers credentials
  GOTFLOWERS_URL: z.string().url('Invalid GOTFLOWERS_URL'),
  GOTFLOWERS_EMAIL: z.string().min(1, 'GOTFLOWERS_EMAIL is required'),
  GOTFLOWERS_PASSWORD: z.string().min(1, 'GOTFLOWERS_PASSWORD is required'),
  
  // Scraper configuration
  HEADLESS: z
    .string()
    .optional()
    .default('true')
    .transform((val) => val.toLowerCase() === 'true'),
  TIMEOUT_MS: z
    .string()
    .optional()
    .default('30000')
    .transform((val) => parseInt(val, 10))
    .pipe(z.number().positive()),
  RETRY_ATTEMPTS: z
    .string()
    .optional()
    .default('3')
    .transform((val) => parseInt(val, 10))
    .pipe(z.number().positive()),
  RETRY_DELAY_MS: z
    .string()
    .optional()
    .default('2000')
    .transform((val) => parseInt(val, 10))
    .pipe(z.number().positive()),
  
  // Output configuration
  OUTPUT_DIR: z.string().optional().default('./output'),
  OUTPUT_FILENAME: z.string().optional().default('orders.json'),
  
  // Database configuration
  DATABASE_URL: z.string().url('Invalid DATABASE_URL'),

  // Onfleet configuration
  ONFLEET_API_KEY: z.string().min(1, 'ONFLEET_API_KEY is required'),
  
  // Logging
  LOG_LEVEL: z
    .enum(['error', 'warn', 'info', 'debug'])
    .optional()
    .default('info'),
});

// Validate environment variables
function validateEnv(): z.infer<typeof envSchema> {
  try {
    return envSchema.parse(process.env);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const errorMessages = error.issues
        .map((err) => `${err.path.join('.')}: ${err.message}`)
        .join('\n');
      
      throw new Error(
        `Environment validation failed:\n${errorMessages}`
      );
    }
    throw error;
  }
}

// Validate and export configuration
const env = validateEnv();

export const config: AppConfig = {
  gotflowers: {
    url: env.GOTFLOWERS_URL,
    email: env.GOTFLOWERS_EMAIL,
    password: env.GOTFLOWERS_PASSWORD,
  },
  scraper: {
    headless: env.HEADLESS,
    timeout: env.TIMEOUT_MS,
    retryAttempts: env.RETRY_ATTEMPTS,
    retryDelay: env.RETRY_DELAY_MS,
  },
  output: {
    directory: env.OUTPUT_DIR,
    filename: env.OUTPUT_FILENAME,
  },
  database: {
    url: env.DATABASE_URL,
  },
  onfleet: {
    apiKey: env.ONFLEET_API_KEY,
  },
  logLevel: env.LOG_LEVEL,
};
