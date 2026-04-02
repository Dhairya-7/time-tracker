import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { logger } from '../utils/logger';

export interface AuthRequest extends Request {
  userId?: string;
  userRole?: string;
}

interface JwtPayload {
  userId: string;
  role: string;
}

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error('FATAL: JWT_SECRET environment variable is not set. Server cannot start.');
}
const JWT_SECRET_VALUE: string = JWT_SECRET;

export function authenticate(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    logger.warn('Auth', `No token provided for ${req.method} ${req.originalUrl}`);
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET_VALUE) as unknown as JwtPayload;
    req.userId = decoded.userId;
    req.userRole = decoded.role;
    logger.debug('Auth', `Authenticated user ${decoded.userId} (${decoded.role})`);
    next();
  } catch (err) {
    logger.warn('Auth', `Token verification failed for ${req.method} ${req.originalUrl}`, { error: String(err) });
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function requireAdmin(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void {
  if (req.userRole !== 'admin') {
    logger.warn('Auth', `Non-admin user ${req.userId} attempted admin route ${req.originalUrl}`);
    res.status(403).json({ error: 'Admin access required' });
    return;
  }
  logger.debug('Auth', `Admin access granted for user ${req.userId}`);
  next();
}
