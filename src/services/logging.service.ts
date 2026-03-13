// Logging service with Winston + Database integration
// Provides structured logging with context

import winston from 'winston';
import path from 'path';
import { LogsRepository } from '../database/repositories/logs.repository';
import { SCRAPE_STATUS } from '../config/constants.config';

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
        
        // Add metadata if present
        if (Object.keys(metadata).length > 0) {
          log += ` ${JSON.stringify(metadata)}`;
        }
        
        // Add stack trace if present
        if (stack) {
          log += `\n${stack}`;
        }
        
        return log;
      })
    );

    this.logger = winston.createLogger({
      level: process.env.LOG_LEVEL || 'info',
      format: logFormat,
      transports: [
        new winston.transports.Console({
          format: winston.format.combine(
            winston.format.colorize(),
            logFormat
          ),
        }),
        new winston.transports.File({
          filename: path.join(process.cwd(), 'logs', 'error.log'),
          level: 'error',
        }),
        new winston.transports.File({
          filename: path.join(process.cwd(), 'logs', 'combined.log'),
        }),
      ],
    });
  }

  info(message: string, metadata?: Record<string, unknown>): void {
    this.logger.info(message, metadata);
  }

  warn(message: string, metadata?: Record<string, unknown>): void {
    this.logger.warn(message, metadata);
  }

  error(message: string, metadata?: Record<string, unknown>): void {
    this.logger.error(message, metadata);
  }

  debug(message: string, metadata?: Record<string, unknown>): void {
    this.logger.debug(message, metadata);
  }

  /**
   * Logs successful scrape run to database
   */
  async logSuccessfulScrape(
    totalOrders: number,
    startedAt: Date,
    completedAt: Date,
    context?: Record<string, unknown>
  ): Promise<void> {
    try {
      await this.logsRepository.create({
        status: SCRAPE_STATUS.SUCCESS,
        totalOrders,
        startedAt,
        completedAt,
        context,
      });
      
      this.info('Scrape run logged to database', {
        status: SCRAPE_STATUS.SUCCESS,
        totalOrders,
      });
    } catch (error) {
      this.error('Failed to log successful scrape to database', {
        error: error instanceof Error ? error.message : 'Unknown',
      });
    }
  }

  /**
   * Logs failed scrape run to database
   */
  async logFailedScrape(
    errorMessage: string,
    errorCode: string,
    startedAt: Date,
    completedAt: Date,
    context?: Record<string, unknown>
  ): Promise<void> {
    try {
      await this.logsRepository.create({
        status: SCRAPE_STATUS.ERROR,
        totalOrders: 0,
        errorMessage,
        errorCode,
        startedAt,
        completedAt,
        context,
      });
      
      this.info('Scrape error logged to database', {
        status: SCRAPE_STATUS.ERROR,
        errorCode,
      });
    } catch (error) {
      this.error('Failed to log scrape error to database', {
        error: error instanceof Error ? error.message : 'Unknown',
      });
    }
  }
}

// Export singleton instance
export const loggingService = new LoggingService();
