import { Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { SESSION_COOKIE_NAME } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';
import {
  changePassword,
  getSetupStatus,
  getUserBundle,
  loginUser,
  logoutSession,
  registerPublicUser,
  setupOwnerAccount,
} from '../services/authService';

const authCredentialsSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

const setupSchema = authCredentialsSchema.extend({
  name: z.string().trim().min(1, 'Name is required').max(120),
});

function setSessionCookie(res: Response, token: string) {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProduction,
    maxAge: env.sessionTtlDays * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export const getStatusHandler = asyncHandler(
  async (_req: Request, res: Response) => {
    const status = await getSetupStatus();
    res.json(status);
  }
);

export const setupHandler = asyncHandler(async (req: Request, res: Response) => {
  const body = setupSchema.parse(req.body);
  const { user, token } = await setupOwnerAccount(body);
  setSessionCookie(res, token);
  const bundle = await getUserBundle(user.id);
  res.status(201).json(bundle);
});

export const registerHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = setupSchema.parse(req.body);
    const { user, token } = await registerPublicUser(body);
    setSessionCookie(res, token);
    const bundle = await getUserBundle(user.id);
    res.status(201).json(bundle);
  }
);

export const loginHandler = asyncHandler(async (req: Request, res: Response) => {
  const body = authCredentialsSchema.parse(req.body);
  const { user, token } = await loginUser(body);
  setSessionCookie(res, token);
  const bundle = await getUserBundle(user.id);
  res.json(bundle);
});

export const logoutHandler = asyncHandler(
  async (req: Request, res: Response) => {
    if (req.sessionId) {
      await logoutSession(req.sessionId);
    }
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    res.json({ ok: true });
  }
);

export const meHandler = asyncHandler(async (req: Request, res: Response) => {
  const bundle = await getUserBundle(req.user!.id);
  res.json(bundle);
});

export const changePasswordHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const schema = z.object({
      current_password: z.string().min(1),
      new_password: z.string().min(8, 'New password must be at least 8 characters'),
    });
    const body = schema.parse(req.body);
    await changePassword(
      req.user!.id,
      body.current_password,
      body.new_password
    );
    res.json({ ok: true });
  }
);
