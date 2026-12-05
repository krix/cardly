import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import multer from 'multer';
import { config } from '@server/config';
import { AppError, publicError } from '@server/http/errors';
import { healthRouter } from '@server/routes/health';
import { identifyRouter } from '@server/routes/identify';
import { priceRouter } from '@server/routes/price';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = resolve(rootDir, 'dist');

export function createApp() {
  const app = express();
  app.disable('x-powered-by');

  if (config.isProduction) {
    app.set('trust proxy', 1);
  }

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'blob:'],
          mediaSrc: ["'self'", 'blob:'],
          fontSrc: ["'self'", 'data:'],
          connectSrc: ["'self'", 'https://generativelanguage.googleapis.com'],
          workerSrc: ["'self'", 'blob:'],
          manifestSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
        },
      },
      crossOriginEmbedderPolicy: false,
    }),
  );

  app.use(express.json({ limit: '96kb' }));

  // Optional für getrenntes Hosting, z. B. GitHub Pages + eigene API.
  if (config.CORS_ORIGIN) {
    const allowedOrigins = new Set(
      config.CORS_ORIGIN.split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    );

    app.use((request, response, next) => {
      const origin = request.headers.origin;
      if (origin && allowedOrigins.has(origin)) {
        response.setHeader('Access-Control-Allow-Origin', origin);
        response.setHeader('Vary', 'Origin');
        response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
        if (request.method === 'OPTIONS') {
          response.sendStatus(204);
          return;
        }
      }
      next();
    });
  }

  app.use((request, response, next) => {
    const startedAt = Date.now();
    response.on('finish', () => {
      console.info(
        `[http] ${request.method} ${request.path} ${response.statusCode} ${Date.now() - startedAt}ms`,
      );
    });
    next();
  });

  const limiter = rateLimit({
    windowMs: config.RATE_LIMIT_WINDOW_MINUTES * 60 * 1_000,
    limit: config.RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_request, response) => {
      response.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: 'Zu viele Anfragen. Bitte kurz warten und erneut versuchen.',
        },
      });
    },
  });

  app.use('/api', limiter);
  app.use('/api/health', healthRouter);
  app.use('/api/identify', identifyRouter);
  app.use('/api/price', priceRouter);

  app.use('/api', (_request, _response, next) => {
    next(new AppError(404, 'NOT_FOUND', 'API-Endpunkt nicht gefunden.'));
  });

  if (existsSync(distDir)) {
    app.use(
      '/assets',
      express.static(resolve(distDir, 'assets'), {
        immutable: true,
        maxAge: '1y',
      }),
    );
    app.use(express.static(distDir, { index: false, maxAge: '1h' }));

    app.use((request, response, next) => {
      if (request.method !== 'GET' || !request.accepts('html')) {
        next();
        return;
      }
      response.sendFile(resolve(distDir, 'index.html'));
    });
  }

  app.use((_request, _response, next) => {
    next(new AppError(404, 'NOT_FOUND', 'Seite nicht gefunden.'));
  });

  app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
    if (error instanceof multer.MulterError) {
      const mapped =
        error.code === 'LIMIT_FILE_SIZE'
          ? new AppError(413, 'IMAGE_TOO_LARGE', 'Das Bild ist größer als 8 MB.')
          : new AppError(400, 'IMAGE_INVALID', 'Das Bild konnte nicht verarbeitet werden.');
      response.status(mapped.status).json(publicError(mapped).body);
      return;
    }

    const { status, body } = publicError(error);
    if (status >= 500) {
      console.error('[error]', error);
    }
    response.status(status).json(body);
  });

  return app;
}
