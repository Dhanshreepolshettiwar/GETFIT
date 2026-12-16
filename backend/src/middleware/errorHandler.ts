import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    statusCode: number,
    message: string,
    code = 'BAD_REQUEST',
    details?: unknown
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      details: err.details,
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation failed',
      code: 'VALIDATION_ERROR',
      details: err.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
    return;
  }

  const pgErr = err as { code?: string; message?: string; detail?: string };
  if (pgErr?.code === '23505') {
    res.status(409).json({
      error: 'A duplicate record already exists.',
      code: 'DUPLICATE_RECORD',
    });
    return;
  }
  if (pgErr?.code === '22P02' || pgErr?.code === '23503' || pgErr?.code === '23514') {
    res.status(400).json({
      error: 'Invalid data or reference.',
      code: 'INVALID_DATA',
    });
    return;
  }

  console.error('Unhandled error:', err);
  res.status(500).json({
    error: env.isProduction
      ? 'Internal server error'
      : pgErr?.message || 'Internal server error',
    code: 'INTERNAL_ERROR',
  });
}
