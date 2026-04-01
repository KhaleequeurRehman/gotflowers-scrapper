// Repository for scraping_logs table
// Handles all database operations for scrape logs

import { ScrapeLog } from '@prisma/client';
import { prisma } from '../../config/database.config';
import { CreateScrapeLogInput } from '../../types/database.types';
import { ApplicationError } from '../../errors/application.error';
import { ERROR_CODES, HTTP_STATUS } from '../../config/constants.config';

export class LogsRepository {
  /**
   * Creates a new scrape log entry
   */
  async create(data: CreateScrapeLogInput): Promise<ScrapeLog> {
    try {
      return await prisma.scrapeLog.create({
        data: {
          status: data.status,
          totalOrders: data.totalOrders,
          errorMessage: data.errorMessage,
          errorCode: data.errorCode,
          context: data.context as any || {},
          startedAt: data.startedAt,
          completedAt: data.completedAt,
        },
      });
    } catch (error) {
      throw new ApplicationError(
        'Failed to create scrape log',
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODES.DATABASE_ERROR,
        false,
        { originalError: error instanceof Error ? error.message : 'Unknown' }
      );
    }
  }

  /**
   * Finds a scrape log by ID
   */
  async findById(id: string): Promise<ScrapeLog | null> {
    try {
      return await prisma.scrapeLog.findUnique({
        where: { id },
      });
    } catch (error) {
      throw new ApplicationError(
        'Failed to find scrape log',
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODES.DATABASE_ERROR,
        false,
        { originalError: error instanceof Error ? error.message : 'Unknown' }
      );
    }
  }

  /**
   * Finds recent scrape logs (limit: 100)
   */
  async findRecent(limit: number = 100): Promise<ScrapeLog[]> {
    try {
      return await prisma.scrapeLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: limit,
      });
    } catch (error) {
      throw new ApplicationError(
        'Failed to fetch recent scrape logs',
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODES.DATABASE_ERROR,
        false,
        { originalError: error instanceof Error ? error.message : 'Unknown' }
      );
    }
  }

  /**
   * Counts total scrape logs
   */
  async count(): Promise<number> {
    try {
      return await prisma.scrapeLog.count();
    } catch (error) {
      throw new ApplicationError(
        'Failed to count scrape logs',
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODES.DATABASE_ERROR,
        false,
        { originalError: error instanceof Error ? error.message : 'Unknown' }
      );
    }
  }

  /**
   * Finds the last successful scrape log for a specific date
   * Used to determine the offset for incremental order fetching within the same day
   */
  async findLastSuccessfulForDate(scrapeDate: string): Promise<ScrapeLog | null> {
    try {
      return await prisma.scrapeLog.findFirst({
        where: {
          status: 'success',
          context: { path: ['scrapeDate'], equals: scrapeDate },
        },
        orderBy: { completedAt: 'desc' },
      });
    } catch (error) {
      throw new ApplicationError(
        'Failed to fetch last successful scrape log for date',
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODES.DATABASE_ERROR,
        false,
        { scrapeDate, originalError: error instanceof Error ? error.message : 'Unknown' }
      );
    }
  }

  /**
   * Finds scrape logs by status
   */
  async findByStatus(status: string, limit: number = 100): Promise<ScrapeLog[]> {
    try {
      return await prisma.scrapeLog.findMany({
        where: { status },
        orderBy: { createdAt: 'desc' },
        take: limit,
      });
    } catch (error) {
      throw new ApplicationError(
        'Failed to fetch scrape logs by status',
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODES.DATABASE_ERROR,
        false,
        { originalError: error instanceof Error ? error.message : 'Unknown' }
      );
    }
  }
}
