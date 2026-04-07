import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import path from 'path';
import { LogsRepository } from '../database/repositories/logs.repository';
import { SCRAPE_STATUS } from '../config/constants.config';
import { config } from '../config/environment.config';

class LoggingService {
  private logger: winston.Logger;
  private logsRepository: LogsRepository;

  constructor() {
    this.logsRepository = new LogsRepository();

    const logFormat = winston.format.combine(
      winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
      winston.format.errors({ stack: true }),
      winston.format.printf(({ level, message, timestamp, stack, ...metadata }) => {
        let log = `[${timestamp}] ${level.toUpperCase()}: ${message}`;
        if (Object.keys(metadata).length > 0) log += ` ${JSON.stringify(metadata)}`;
        if (stack) log += `\n${stack}`;
        return log;
      })
    );

    const logsDir = path.join(process.cwd(), 'logs');

    this.logger = winston.createLogger({
      level: process.env.LOG_LEVEL || 'info',
      format: logFormat,
      transports: [
        new winston.transports.Console({
          format: winston.format.combine(winston.format.colorize(), logFormat),
        }),
        new DailyRotateFile({
          filename: path.join(logsDir, 'error-%DATE%.log'),
          datePattern: 'YYYY-MM-DD',
          level: 'error',
          maxFiles: config.logRetentionDays,
        }),
        new DailyRotateFile({
          filename: path.join(logsDir, 'combined-%DATE%.log'),
          datePattern: 'YYYY-MM-DD',
          maxFiles: config.logRetentionDays,
        }),
      ],
    });
  }

  info(message: string, metadata?: Record<string, unknown>): void { this.logger.info(message, metadata); }
  warn(message: string, metadata?: Record<string, unknown>): void { this.logger.warn(message, metadata); }
  error(message: string, metadata?: Record<string, unknown>): void { this.logger.error(message, metadata); }
  debug(message: string, metadata?: Record<string, unknown>): void { this.logger.debug(message, metadata); }

  async logSuccessfulScrape(totalOrders: number, startedAt: Date, completedAt: Date, scrapeDate: string): Promise<void> {
    try {
      await this.logsRepository.create({ status: SCRAPE_STATUS.SUCCESS, totalOrders, scrapeDate, startedAt, completedAt });
      this.info('Scrape run logged to database', { status: SCRAPE_STATUS.SUCCESS, totalOrders });
    } catch (error) {
      this.error('Failed to log successful scrape to database', { error: error instanceof Error ? error.message : 'Unknown' });
    }
  }

  async logFailedScrape(errorMessage: string, errorCode: string, startedAt: Date, completedAt: Date, scrapeDate: string): Promise<void> {
    try {
      await this.logsRepository.create({ status: SCRAPE_STATUS.ERROR, totalOrders: 0, scrapeDate, errorMessage, errorCode, startedAt, completedAt });
      this.info('Scrape error logged to database', { status: SCRAPE_STATUS.ERROR, errorCode });
    } catch (error) {
      this.error('Failed to log scrape error to database', { error: error instanceof Error ? error.message : 'Unknown' });
    }
  }
}

export const loggingService = new LoggingService();
