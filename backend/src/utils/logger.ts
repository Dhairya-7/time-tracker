import { Request, Response, NextFunction } from 'express';
import winston from 'winston';
import fs from 'fs';
import path from 'path';

const { combine, timestamp, printf, colorize, json } = winston.format;

// ─── Log configuration persistence ──────────────────────────────────

export interface LogConfig {
  level: string;
  logDir: string;
  errorLogFile: string;
  combinedLogFile: string;
  errorMaxSize: number;   // bytes
  errorMaxFiles: number;
  combinedMaxSize: number; // bytes
  combinedMaxFiles: number;
  fileLoggingEnabled: boolean;
}

const CONFIG_FILE = path.resolve(process.cwd(), 'log-config.json');

const DEFAULT_CONFIG: LogConfig = {
  level: process.env.LOG_LEVEL?.toLowerCase() || (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
  logDir: 'logs',
  errorLogFile: 'error.log',
  combinedLogFile: 'combined.log',
  errorMaxSize: 5 * 1024 * 1024,   // 5MB
  errorMaxFiles: 5,
  combinedMaxSize: 10 * 1024 * 1024, // 10MB
  combinedMaxFiles: 10,
  fileLoggingEnabled: process.env.NODE_ENV === 'production',
};

function loadConfig(): LogConfig {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const raw = fs.readFileSync(CONFIG_FILE, 'utf-8');
      return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
    }
  } catch { /* ignore parse errors, use defaults */ }
  return { ...DEFAULT_CONFIG };
}

function saveConfig(cfg: LogConfig): void {
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2), 'utf-8');
}

let currentConfig = loadConfig();

// ─── Custom format for console (development) ────────────────────────

const devFormat = printf(({ level, message, timestamp: ts, context, meta }) => {
  const ctx = context ? `[${context}] ` : '';
  const metaStr = meta && Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
  return `${ts} [${level}] ${ctx}${message}${metaStr}`;
});

// ─── Build transports from config ───────────────────────────────────

function buildTransports(cfg: LogConfig): winston.transport[] {
  const list: winston.transport[] = [
    new winston.transports.Console({
      format: process.env.NODE_ENV === 'production'
        ? combine(timestamp(), json())
        : combine(colorize(), timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }), devFormat),
    }),
  ];

  if (cfg.fileLoggingEnabled) {
    const dir = path.resolve(process.cwd(), cfg.logDir);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    list.push(
      new winston.transports.File({
        filename: path.join(dir, cfg.errorLogFile),
        level: 'error',
        maxsize: cfg.errorMaxSize,
        maxFiles: cfg.errorMaxFiles,
        format: combine(timestamp(), json()),
      }),
      new winston.transports.File({
        filename: path.join(dir, cfg.combinedLogFile),
        maxsize: cfg.combinedMaxSize,
        maxFiles: cfg.combinedMaxFiles,
        format: combine(timestamp(), json()),
      })
    );
  }

  return list;
}

// ─── Create Winston logger ──────────────────────────────────────────

let winstonLogger = winston.createLogger({
  level: currentConfig.level,
  defaultMeta: { service: 'time-tracker' },
  transports: buildTransports(currentConfig),
});

// ─── Public API: reconfigure at runtime ─────────────────────────────

export function getLogConfig(): LogConfig {
  return { ...currentConfig };
}

export function updateLogConfig(updates: Partial<LogConfig>): LogConfig {
  currentConfig = { ...currentConfig, ...updates };
  saveConfig(currentConfig);

  // Rebuild the Winston logger entirely
  winstonLogger.close();
  winstonLogger = winston.createLogger({
    level: currentConfig.level,
    defaultMeta: { service: 'time-tracker' },
    transports: buildTransports(currentConfig),
  });

  winstonLogger.info('Logger reconfigured', { context: 'Logger', meta: { config: currentConfig } });
  return { ...currentConfig };
}

// ─── Wrapper that adds context parameter ────────────────────────────

export const logger = {
  debug(context: string, message: string, meta?: Record<string, unknown>): void {
    winstonLogger.debug(message, { context, meta });
  },
  info(context: string, message: string, meta?: Record<string, unknown>): void {
    winstonLogger.info(message, { context, meta });
  },
  warn(context: string, message: string, meta?: Record<string, unknown>): void {
    winstonLogger.warn(message, { context, meta });
  },
  error(context: string, message: string, meta?: Record<string, unknown>): void {
    winstonLogger.error(message, { context, meta });
  },
};

/**
 * Express middleware: logs every incoming request and its response status/time.
 */
export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const start = Date.now();
  const { method, originalUrl } = req;

  logger.info('HTTP', `→ ${method} ${originalUrl}`, {
    ip: req.ip,
    userAgent: req.get('user-agent')?.substring(0, 80),
  });

  res.on('finish', () => {
    const duration = Date.now() - start;
    const level = res.statusCode >= 500 ? 'error'
      : res.statusCode >= 400 ? 'warn'
      : 'info';

    logger[level]('HTTP', `← ${method} ${originalUrl} ${res.statusCode} (${duration}ms)`);
  });

  next();
}
