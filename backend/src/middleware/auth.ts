import { NextFunction, Request, Response } from 'express';
import { query } from '../db/pool';
import { hashSessionToken } from '../utils/crypto';
import { AppError, asyncHandler } from './errorHandler';

export const SESSION_COOKIE_NAME = 'myfit_session';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: 'owner' | 'member';
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      sessionId?: string;
    }
  }
}

export const requireAuth = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction) => {
    const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
    const authHeader = req.headers.authorization;
    const bearerToken =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : undefined;
    const rawToken = cookieToken || bearerToken;

    if (!rawToken) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }

    const tokenHash = hashSessionToken(rawToken);
    const res = await query<{
      session_id: string;
      user_id: string;
      email: string;
      name: string;
      role: 'owner' | 'member';
      is_active: boolean;
    }>(
      `SELECT s.id AS session_id, u.id AS user_id, u.email, u.name, u.role, u.is_active
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1 AND s.expires_at > NOW()`,
      [tokenHash]
    );

    if (res.rows.length === 0) {
      throw new AppError(401, 'Session expired or invalid', 'UNAUTHORIZED');
    }

    const row = res.rows[0];
    if (!row.is_active) {
      throw new AppError(403, 'Account is disabled', 'ACCOUNT_DISABLED');
    }

    req.user = {
      id: row.user_id,
      email: row.email,
      name: row.name,
      role: row.role,
    };
    req.sessionId = row.session_id;

    // Best-effort touch last_active_at
    await query('UPDATE sessions SET last_active_at = NOW() WHERE id = $1', [
      row.session_id,
    ]);

    next();
  }
);

export function requireOwner(req: Request, _res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'owner') {
    next(new AppError(403, 'Owner permission required', 'FORBIDDEN'));
    return;
  }
  next();
}
