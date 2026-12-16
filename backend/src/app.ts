import fs from 'node:fs';
import path from 'node:path';
import express, { Request, Response } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { env } from './config/env';
import { checkDbHealth } from './db/pool';
import { errorHandler } from './middleware/errorHandler';
import authRoutes from './routes/authRoutes';
import settingsRoutes from './routes/settingsRoutes';
import foodRoutes from './routes/foodRoutes';
import mealPlanRoutes from './routes/mealPlanRoutes';
import groceryRoutes from './routes/groceryRoutes';
import trackingRoutes from './routes/trackingRoutes';
import workoutRoutes from './routes/workoutRoutes';
import habitRoutes from './routes/habitRoutes';
import dashboardRoutes from './routes/dashboardRoutes';

function resolveFrontendDist(): string | null {
  const candidates = [
    path.resolve(__dirname, '../../../../frontend/dist'),
    path.resolve(__dirname, '../../../frontend/dist'),
    path.resolve(process.cwd(), 'frontend/dist'),
    path.resolve(process.cwd(), '../frontend/dist'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'index.html'))) {
      return dir;
    }
  }
  return null;
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
    })
  );

  if (!env.isProduction) {
    app.use(
      cors({
        origin: env.corsOrigin,
        credentials: true,
      })
    );
  }

  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  // Health-check endpoint (verifies server + PostgreSQL connection)
  app.get('/api/health', async (_req: Request, res: Response) => {
    try {
      const db = await checkDbHealth();
      res.json({
        status: 'ok',
        service: 'myfit-wellness-tracker',
        database: db.engine,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      res.status(503).json({
        status: 'error',
        service: 'myfit-wellness-tracker',
        error: 'Database unavailable',
      });
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/foods', foodRoutes);
  app.use('/api/meal-plans', mealPlanRoutes);
  app.use('/api/groceries', groceryRoutes);
  app.use('/api/tracking', trackingRoutes);
  app.use('/api/workouts', workoutRoutes);
  app.use('/api/habits', habitRoutes);
  app.use('/api', dashboardRoutes);

  // Unknown API routes return JSON 404
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found', code: 'NOT_FOUND' });
  });

  // Serve compiled frontend static assets in production (or when built)
  const frontendDist = resolveFrontendDist();
  if (frontendDist) {
    app.use(express.static(frontendDist));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(frontendDist, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
