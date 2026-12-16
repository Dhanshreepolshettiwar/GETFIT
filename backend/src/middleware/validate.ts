import { NextFunction, Request, Response } from 'express';
import { ZodSchema } from 'zod';

export function validateBody<T>(schema: ZodSchema<T>, body: unknown): T {
  return schema.parse(body);
}

export function requireParamId(req: Request, _res: Response, next: NextFunction) {
  const id = req.params.id;
  if (typeof id === 'string' && !/^[0-9a-f-]{36}$/i.test(id)) {
    next(new Error('Invalid UUID parameter'));
    return;
  }
  next();
}
