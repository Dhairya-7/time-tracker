import { Router, Response } from 'express';
import path from 'path';
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth.middleware';
import { getLogConfig, updateLogConfig, LogConfig } from '../utils/logger';

const router = Router();
router.use(authenticate);
router.use(requireAdmin);

const VALID_LEVELS = ['error', 'warn', 'info', 'http', 'verbose', 'debug', 'silly'];

// GET /api/log-config — get current logging configuration
router.get('/', (_req: AuthRequest, res: Response): void => {
  res.json({ config: getLogConfig() });
});

// PATCH /api/log-config — update logging configuration at runtime
router.patch('/', (req: AuthRequest, res: Response): void => {
  const updates: Partial<LogConfig> = {};
  const { level, logDir, errorLogFile, combinedLogFile, errorMaxSize, errorMaxFiles, combinedMaxSize, combinedMaxFiles, fileLoggingEnabled } = req.body;

  if (level !== undefined) {
    if (!VALID_LEVELS.includes(level)) {
      res.status(400).json({ error: `Invalid log level. Must be one of: ${VALID_LEVELS.join(', ')}` });
      return;
    }
    updates.level = level;
  }

  if (logDir !== undefined) {
    // Sanitize: no path traversal
    const normalized = path.normalize(logDir).replace(/\.\./g, '');
    updates.logDir = normalized;
  }

  if (errorLogFile !== undefined) {
    updates.errorLogFile = path.basename(errorLogFile);
  }
  if (combinedLogFile !== undefined) {
    updates.combinedLogFile = path.basename(combinedLogFile);
  }

  if (typeof errorMaxSize === 'number' && errorMaxSize >= 1024) {
    updates.errorMaxSize = errorMaxSize;
  }
  if (typeof errorMaxFiles === 'number' && errorMaxFiles >= 1 && errorMaxFiles <= 100) {
    updates.errorMaxFiles = errorMaxFiles;
  }
  if (typeof combinedMaxSize === 'number' && combinedMaxSize >= 1024) {
    updates.combinedMaxSize = combinedMaxSize;
  }
  if (typeof combinedMaxFiles === 'number' && combinedMaxFiles >= 1 && combinedMaxFiles <= 100) {
    updates.combinedMaxFiles = combinedMaxFiles;
  }
  if (typeof fileLoggingEnabled === 'boolean') {
    updates.fileLoggingEnabled = fileLoggingEnabled;
  }

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: 'No valid updates provided' });
    return;
  }

  const config = updateLogConfig(updates);
  res.json({ config, message: 'Log configuration updated' });
});

export { router as logConfigRouter };
