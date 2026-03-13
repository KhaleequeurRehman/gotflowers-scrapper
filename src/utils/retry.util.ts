export interface RetryOptions {
  attempts: number;
  delay: number;
  backoff?: 'fixed' | 'exponential';
  onRetry?: (error: Error, attempt: number) => void;
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions
): Promise<T> {
  const { attempts, delay, backoff = 'fixed', onRetry } = options;
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      if (attempt === attempts) {
        throw lastError;
      }

      const waitTime = backoff === 'exponential' ? delay * Math.pow(2, attempt - 1) : delay;

      if (onRetry) {
        onRetry(lastError, attempt);
      }

      await sleep(waitTime);
    }
  }

  throw lastError || new Error('Unexpected retry failure');
}

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
