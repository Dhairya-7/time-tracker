import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoSanitize from 'express-mongo-sanitize';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import { authRouter } from './routes/auth.routes';
import { sessionRouter } from './routes/session.routes';
import { editRequestRouter } from './routes/edit-request.routes';
import { adminRouter } from './routes/admin.routes';
import { projectRouter } from './routes/project.routes';
import { sprintRouter } from './routes/sprint.routes';
import { ticketRouter } from './routes/ticket.routes';
import { activityLogRouter } from './routes/activity-log.routes';
import { analyticsRouter } from './routes/analytics.routes';
import { exportRouter } from './routes/export.routes';
import { savedFilterRouter } from './routes/saved-filter.routes';
import { logConfigRouter } from './routes/log-config.routes';
import { errorHandler } from './middleware/error.middleware';
import { logger, requestLogger } from './utils/logger';

const app = express();
const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/time-tracker';

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN?.split(',').map(s => s.trim()) || 'http://localhost:4200',
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
  maxAge: 86400, // 24h preflight cache
}));
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: false, limit: '10kb' }));
app.use(mongoSanitize());
app.use(requestLogger);

// Rate limiting — configurable via env
const globalLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // default 15 min
  max: Number(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later' },
});
app.use('/api/', globalLimiter);

// Stricter rate limit for auth endpoints (login/register)
const authLimiter = rateLimit({
  windowMs: Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: Number(process.env.AUTH_RATE_LIMIT_MAX_REQUESTS) || 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts, please try again later' },
  keyGenerator: (req) => req.ip || req.headers['x-forwarded-for'] as string || 'unknown',
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

// Routes
logger.info('Server', 'Mounting routes...');
app.use('/api/auth', authRouter);
logger.info('Server', 'Mounted /api/auth');
app.use('/api/sessions', sessionRouter);
logger.info('Server', 'Mounted /api/sessions');
app.use('/api/edit-requests', editRequestRouter);
logger.info('Server', 'Mounted /api/edit-requests');
app.use('/api/admin', adminRouter);
logger.info('Server', 'Mounted /api/admin');
app.use('/api/projects', projectRouter);
logger.info('Server', 'Mounted /api/projects');
app.use('/api/sprints', sprintRouter);
logger.info('Server', 'Mounted /api/sprints');
app.use('/api/tickets', ticketRouter);
logger.info('Server', 'Mounted /api/tickets');
app.use('/api/activity-logs', activityLogRouter);
logger.info('Server', 'Mounted /api/activity-logs');
app.use('/api/analytics', analyticsRouter);
logger.info('Server', 'Mounted /api/analytics');
app.use('/api/exports', exportRouter);
logger.info('Server', 'Mounted /api/exports');
app.use('/api/saved-filters', savedFilterRouter);
logger.info('Server', 'Mounted /api/saved-filters');
app.use('/api/log-config', logConfigRouter);
logger.info('Server', 'Mounted /api/log-config');

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 404 catch-all for unmatched routes
app.use('/api', (_req, res) => {
  logger.warn('Server', `404 — No route matched: ${_req.method} ${_req.originalUrl}`);
  res.status(404).json({ error: 'Route not found' });
});

// Error handler
app.use(errorHandler);

// Connect and start
mongoose
  .connect(MONGODB_URI)
  .then(() => {
    logger.info('Server', 'Connected to MongoDB');
    const server = app.listen(PORT, () => {
      logger.info('Server', `Server running on port ${PORT}`);
    });

    // Graceful shutdown
    const shutdown = async (signal: string) => {
      logger.info('Server', `${signal} received — shutting down gracefully...`);
      server.close(() => {
        logger.info('Server', 'HTTP server closed');
        mongoose.connection.close(false).then(() => {
          logger.info('Server', 'MongoDB connection closed');
          process.exit(0);
        });
      });
      // Force shutdown after 10s if graceful fails
      setTimeout(() => {
        logger.error('Server', 'Forced shutdown after timeout');
        process.exit(1);
      }, 10000);
    };
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  })
  .catch((err) => {
    logger.error('Server', 'MongoDB connection error', { error: String(err) });
    process.exit(1);
  });

export default app;
