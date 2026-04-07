export class ApplicationError extends Error {
  public readonly statusCode: number;
  public readonly errorCode: string;
  public readonly isRetryable: boolean;
  public readonly context?: Record<string, unknown>;
  public readonly timestamp: Date;

  constructor(
    message: string,
    statusCode: number,
    errorCode: string,
    isRetryable: boolean = false,
    contextOrError?: Record<string, unknown> | unknown
  ) {
    super(message);
    this.name = 'ApplicationError';
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.isRetryable = isRetryable;
    this.timestamp = new Date();

    if (contextOrError instanceof Error) {
      this.context = { message: contextOrError.message, name: contextOrError.name, stack: contextOrError.stack };
    } else if (contextOrError !== undefined && contextOrError !== null) {
      this.context = contextOrError as Record<string, unknown>;
    }

    Error.captureStackTrace(this, this.constructor);
  }

  toJSON(): Record<string, unknown> {
    return {
      name: this.name,
      message: this.message,
      statusCode: this.statusCode,
      errorCode: this.errorCode,
      isRetryable: this.isRetryable,
      context: this.context,
      timestamp: this.timestamp.toISOString(),
      stack: this.stack,
    };
  }
}
