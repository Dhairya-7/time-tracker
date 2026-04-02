import { Router, Response } from 'express';
import { Session } from '../models/session.model';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { logger } from '../utils/logger';
import {
  getISTDateString,
  getISTDayStart,
  getISTDayEnd,
  computeDurationSeconds,
} from '../utils/timezone';

const router = Router();
router.use(authenticate);

// POST /api/sessions/punch-in
router.post(
  '/punch-in',
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const userId = req.userId;

      // Check for existing open session — enforced by unique partial index too
      const openSession = await Session.findOne({ userId, status: 'open' });
      if (openSession) {
        res.status(409).json({
          error: 'An active session already exists. Punch out first.',
          activeSession: openSession,
        });
        return;
      }

      const now = new Date();
      const session = await Session.create({
        userId,
        punchIn: now,
        status: 'open',
        istDate: getISTDateString(now),
      });

      res.status(201).json({ session });
    } catch (err: any) {
      // Handle duplicate key from partial unique index
      if (err.code === 11000) {
        res.status(409).json({
          error: 'An active session already exists. Punch out first.',
        });
        return;
      }
      logger.error('Session', 'Punch-in error', { error: String(err) });
      res.status(500).json({ error: 'Failed to start session' });
    }
  }
);

// POST /api/sessions/punch-out
router.post(
  '/punch-out',
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const userId = req.userId;

      const openSession = await Session.findOne({ userId, status: 'open' });
      if (!openSession) {
        res.status(404).json({ error: 'No active session found' });
        return;
      }

      const now = new Date();
      const duration = computeDurationSeconds(openSession.punchIn, now);

      openSession.punchOut = now;
      openSession.duration = duration;
      openSession.status = 'closed';
      await openSession.save();

      res.json({ session: openSession });
    } catch (err) {
      logger.error('Session', 'Punch-out error', { error: String(err) });
      res.status(500).json({ error: 'Failed to stop session' });
    }
  }
);

// GET /api/sessions/active
router.get(
  '/active',
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const session = await Session.findOne({
        userId: req.userId,
        status: 'open',
      });
      res.json({ session: session ?? null });
    } catch (err) {
      logger.error('Session', 'Active session error', { error: String(err) });
      res.status(500).json({ error: 'Failed to fetch active session' });
    }
  }
);

// GET /api/sessions?date=YYYY-MM-DD&page=1&limit=10
router.get(
  '/',
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const userId = req.userId;
      const page = Math.max(1, Number.parseInt(req.query.page as string) || 1);
      const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit as string) || 10));
      const skip = (page - 1) * limit;

      const filter: any = { userId };
      const dateStr = req.query.date as string;

      if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        filter.istDate = dateStr;
      }

      const [sessions, total] = await Promise.all([
        Session.find(filter).sort({ punchIn: -1 }).skip(skip).limit(limit),
        Session.countDocuments(filter),
      ]);

      res.json({
        sessions,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      });
    } catch (err) {
      logger.error('Session', 'Get sessions error', { error: String(err) });
      res.status(500).json({ error: 'Failed to fetch sessions' });
    }
  }
);

// GET /api/sessions/daily-totals?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD
router.get(
  '/daily-totals',
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const userId = req.userId;
      const startDate = req.query.startDate as string;
      const endDate = req.query.endDate as string;

      const match: any = {
        userId: Session.schema.path('userId').cast(userId),
        status: 'closed',
      };

      if (startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
        match.punchIn = { ...match.punchIn, $gte: getISTDayStart(new Date(startDate)) };
      }
      if (endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
        match.punchIn = { ...match.punchIn, $lte: getISTDayEnd(new Date(endDate)) };
      }

      const totals = await Session.aggregate([
        { $match: match },
        {
          $group: {
            _id: '$istDate',
            totalDuration: { $sum: '$duration' },
            sessionCount: { $sum: 1 },
          },
        },
        { $sort: { _id: -1 } },
      ]);

      res.json({
        dailyTotals: totals.map((t) => ({
          date: t._id,
          totalDuration: t.totalDuration,
          sessionCount: t.sessionCount,
        })),
      });
    } catch (err) {
      logger.error('Session', 'Daily totals error', { error: String(err) });
      res.status(500).json({ error: 'Failed to fetch daily totals' });
    }
  }
);

export { router as sessionRouter };
