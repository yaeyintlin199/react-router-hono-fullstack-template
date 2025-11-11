import { Env } from '../types';

interface LogEntry {
  level: 'info' | 'warn' | 'error' | 'debug';
  message: string;
  timestamp: number;
  context?: Record<string, any>;
  userId?: string;
  requestId?: string;
}

export class Logger {
  constructor(private env: Env, private requestId?: string) {}

  private log(entry: LogEntry): void {
    const logEntry = {
      ...entry,
      timestamp: Date.now(),
      requestId: this.requestId,
    };

    console.log(JSON.stringify(logEntry));

    // In production, you might want to send logs to a service like Sentry
    if (this.env.SENTRY_DSN) {
      // Implement Sentry logging here
    }
  }

  info(message: string, context?: Record<string, any>): void {
    this.log({ level: 'info', message, context });
  }

  warn(message: string, context?: Record<string, any>): void {
    this.log({ level: 'warn', message, context });
  }

  error(message: string, context?: Record<string, any>): void {
    this.log({ level: 'error', message, context });
  }

  debug(message: string, context?: Record<string, any>): void {
    if (this.env.NODE_ENV !== 'production') {
      this.log({ level: 'debug', message, context });
    }
  }

  withContext(context: Record<string, any>): Logger {
    return new Logger(this.env, this.requestId);
  }

  withUserId(userId: string): Logger {
    const logger = new Logger(this.env, this.requestId);
    (logger as any).userId = userId;
    return logger;
  }
}

export function createLogger(env: Env, requestId?: string): Logger {
  return new Logger(env, requestId);
}