// Prisma client singleton
// Ensures single database connection throughout application lifecycle

import { PrismaClient } from '@prisma/client';
import { ApplicationError } from '../errors/application.error';
import { ERROR_CODES, HTTP_STATUS } from './constants.config';

// Extend PrismaClient type for global
declare global {
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined;
}

// Create Prisma client instance
function createPrismaClient(): PrismaClient {
  return new PrismaClient({
    log: process.env.NODE_ENV === 'development' 
      ? ['query', 'error', 'warn'] 
      : ['error'],
  });
}

// Singleton pattern - reuse existing client or create new one
export const prisma = global.prisma || createPrismaClient();

// In development, store client in global to prevent multiple instances during hot reload
if (process.env.NODE_ENV !== 'production') {
  global.prisma = prisma;
}

/**
 * Connects to database and verifies connection
 */
export async function connectDatabase(): Promise<void> {
  try {
    await prisma.$connect();
    console.log('✓ Database connected successfully');
  } catch (error) {
    throw new ApplicationError(
      'Failed to connect to database',
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      ERROR_CODES.DATABASE_ERROR,
      false,
      { originalError: error instanceof Error ? error.message : 'Unknown' }
    );
  }
}

/**
 * Disconnects from database gracefully
 */
export async function disconnectDatabase(): Promise<void> {
  try {
    await prisma.$disconnect();
    console.log('✓ Database disconnected successfully');
  } catch (error) {
    console.error('Failed to disconnect from database:', error);
  }
}
