import { ScrapeLog } from '@prisma/client';
import { prisma } from '../../config/database.config';
import { CreateScrapeLogInput } from '../../types/database.types';
import { ApplicationError } from '../../errors/application.error';
import { ERROR_CODES, HTTP_STATUS } from '../../config/constants.config';
import { loggingService } from '../../services/logging.service';

export class LogsRepository {
  async create(data: CreateScrapeLogInput): Promise<ScrapeLog> {
    try {
      return await prisma.scrapeLog.create({
        data: {
          status: data.status,
          totalOrders: data.totalOrders,
          scrapeDate: data.scrapeDate,
          errorMessage: data.errorMessage,
          errorCode: data.errorCode,
          startedAt: data.startedAt,
          completedAt: data.completedAt,
        },
      });
    } catch (error) {
      throw new ApplicationError('Failed to create scrape log', HTTP_STATUS.INTERNAL_SERVER_ERROR, ERROR_CODES.DATABASE_ERROR, false, { originalError: error instanceof Error ? error.message : 'Unknown' });
    }
  }

  async findById(id: string): Promise<ScrapeLog | null> {
    try {
      return await prisma.scrapeLog.findUnique({ where: { id } });
    } catch (error) {
      throw new ApplicationError('Failed to find scrape log', HTTP_STATUS.INTERNAL_SERVER_ERROR, ERROR_CODES.DATABASE_ERROR, false, { originalError: error instanceof Error ? error.message : 'Unknown' });
    }
  }

  async findRecent(limit: number = 100): Promise<ScrapeLog[]> {
    try {
      return await prisma.scrapeLog.findMany({ orderBy: { createdAt: 'desc' }, take: limit });
    } catch (error) {
      throw new ApplicationError('Failed to fetch recent scrape logs', HTTP_STATUS.INTERNAL_SERVER_ERROR, ERROR_CODES.DATABASE_ERROR, false, { originalError: error instanceof Error ? error.message : 'Unknown' });
    }
  }

  async count(): Promise<number> {
    try {
      return await prisma.scrapeLog.count();
    } catch (error) {
      throw new ApplicationError('Failed to count scrape logs', HTTP_STATUS.INTERNAL_SERVER_ERROR, ERROR_CODES.DATABASE_ERROR, false, { originalError: error instanceof Error ? error.message : 'Unknown' });
    }
  }

  async findLastSuccessfulForDate(scrapeDate: string): Promise<ScrapeLog | null> {
    try {
      return await prisma.scrapeLog.findFirst({
        where: { status: 'success', scrapeDate },
        orderBy: { completedAt: 'desc' },
      });
    } catch (error) {
      throw new ApplicationError('Failed to fetch last successful scrape log for date', HTTP_STATUS.INTERNAL_SERVER_ERROR, ERROR_CODES.DATABASE_ERROR, false, { scrapeDate, originalError: error instanceof Error ? error.message : 'Unknown' });
    }
  }

  async deleteOlderThan(days: number): Promise<void> {
    try {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - days);
      cutoff.setHours(0, 0, 0, 0);

      const result = await prisma.scrapeLog.deleteMany({ where: { createdAt: { lt: cutoff } } });

      if (result.count > 0) {
        loggingService.info(`Deleted ${result.count} scrape logs older than ${days} days (before ${cutoff.toISOString().split('T')[0]})`);
      } else {
        loggingService.info(`No scrape logs found before ${cutoff.toISOString().split('T')[0]} to delete`);
      }
    } catch (error) {
      throw new ApplicationError('Failed to delete old scrape logs', HTTP_STATUS.INTERNAL_SERVER_ERROR, ERROR_CODES.DATABASE_ERROR, false, { originalError: error instanceof Error ? error.message : 'Unknown' });
    }
  }

  async findByStatus(status: string, limit: number = 100): Promise<ScrapeLog[]> {
    try {
      return await prisma.scrapeLog.findMany({ where: { status }, orderBy: { createdAt: 'desc' }, take: limit });
    } catch (error) {
      throw new ApplicationError('Failed to fetch scrape logs by status', HTTP_STATUS.INTERNAL_SERVER_ERROR, ERROR_CODES.DATABASE_ERROR, false, { originalError: error instanceof Error ? error.message : 'Unknown' });
    }
  }
}
