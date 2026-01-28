import { Request, Response, NextFunction } from 'express';
import { cache } from '../utils/cache';

// Extend Express Request to include user from auth middleware
interface AuthRequest extends Request {
  user?: {
    id: number;
    email: string;
  };
}

export const checkCache = (req: AuthRequest, res: Response, next: NextFunction) => {
  // Only cache GET requests
  if (req.method !== 'GET') {
    return next();
  }

  const userId = req.user?.id;
  if (!userId) {
    return next();
  }

  const key = `${userId}:${req.originalUrl}`;
  const cachedData = cache.get(key);

  if (cachedData) {
    res.json(cachedData);
    return;
  }

  // Intercept res.json to cache the response
  const originalJson = res.json;
  res.json = function (body) {
    cache.set(key, body, 300); // Cache for 5 minutes
    return originalJson.call(this, body);
  };

  next();
};
