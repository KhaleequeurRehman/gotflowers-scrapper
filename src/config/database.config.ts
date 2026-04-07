import { PrismaClient } from '@prisma/client';
import { ApplicationError } from '../errors/application.error';
import { ERROR_CODES, HTTP_STATUS } from './constants.config';

declare global {
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined;
}

function createPrismaClient(): PrismaClient {
  return new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });
}

export const prisma = global.prisma || createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
  global.prisma = prisma;
}

export async function connectDatabase(): Promise<void> {
  try {
    await prisma.$connect();
    console.log('✓ Database connected successfully');
  } catch (error) {
    throw new ApplicationError('Failed to connect to database', HTTP_STATUS.SERVICE_UNAVAILABLE, ERROR_CODES.DATABASE_ERROR, false, { originalError: error instanceof Error ? error.message : 'Unknown' });
  }
}

export async function disconnectDatabase(): Promise<void> {
  try {
    await prisma.$disconnect();
    console.log('✓ Database disconnected successfully');
  } catch (error) {
    console.error('Failed to disconnect from database:', error);
  }
}
