import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { logger } from '../utils/logger';

export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public isOperational = true
  ) {
    super(message);
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Known operational error
  if (err instanceof AppError) {
    logger.warn('ErrorHandler', `${req.method} ${req.originalUrl} — ${err.message}`, { statusCode: err.statusCode });
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  // Mongoose validation error
  if (err instanceof mongoose.Error.ValidationError) {
    const messages = Object.values(err.errors).map(e => e.message).join(', ');
    logger.warn('ErrorHandler', `Validation error: ${messages}`);
    res.status(400).json({ error: `Validation failed: ${messages}` });
    return;
  }

  // Mongoose cast error (e.g. invalid ObjectId)
  if (err instanceof mongoose.Error.CastError) {
    logger.warn('ErrorHandler', `Cast error on ${err.path}: ${err.value}`);
    res.status(400).json({ error: `Invalid value for ${err.path}` });
    return;
  }

  // MongoDB duplicate key
  if ((err as any).code === 11000) {
    logger.warn('ErrorHandler', `Duplicate key error`, { keyPattern: (err as any).keyPattern });
    res.status(409).json({ error: 'A record with that value already exists' });
    return;
  }

  // JSON parse error (malformed body)
  if ((err as any).type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Invalid JSON in request body' });
    return;
  }

  // Payload too large
  if ((err as any).type === 'entity.too.large') {
    res.status(413).json({ error: 'Request body too large' });
    return;
  }

  // Unexpected error — log full stack, return generic message
  logger.error('ErrorHandler', `${req.method} ${req.originalUrl} — ${err.message}`, { stack: err.stack });
  res.status(500).json({
    error: process.env.NODE_ENV === 'production'
      ? 'An unexpected error occurred'
      : err.message,
  });
}
