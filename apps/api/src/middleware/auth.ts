import type { NextFunction, Request, Response } from 'express';
import type { UserProfile } from '@twiggy/shared';
import { verifyBearerToken } from '../services/auth.service.js';
import { AppError } from '../utils/errors.js';

declare global {
  namespace Express {
    interface Request {
      user?: UserProfile;
      bearerToken?: string;
    }
  }
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header && typeof header === 'string' && header.toLowerCase().startsWith('bearer ')) {
    const token = header.slice(7).trim();
    if (token) return token;
  }
  // Support token query param strictly for EventSource SSE streams where headers cannot be set
  if (typeof req.query.token === 'string' && req.query.token.trim()) {
    return req.query.token.trim();
  }
  return null;
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw AppError.unauthorized('Missing Authorization: Bearer <token> header.');
    }
    const user = await verifyBearerToken(token);
    req.user = user;
    req.bearerToken = token;
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (token) {
      req.user = await verifyBearerToken(token);
      req.bearerToken = token;
    }
  } catch {
    // Ignore invalid optional token for public restaurant browsing
  }
  next();
}
