import { Router, Response } from 'express';
import mongoose from 'mongoose';
import { ActivityLog } from '../models/activity-log.model';
import { Ticket } from '../models/ticket.model';
import { Sprint } from '../models/sprint.model';
import { Session } from '../models/session.model';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { logger } from '../utils/logger';

const router = Router();
router.use(authenticate);

// GET /api/analytics/time-per-task?projectId=&startDate=&endDate=
router.get('/time-per-task', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { projectId, startDate, endDate } = req.query;
    const match: Record<string, unknown> = {};
    if (projectId && mongoose.Types.ObjectId.isValid(projectId as string)) {
      match.projectId = new mongoose.Types.ObjectId(projectId as string);
    }
    if (startDate || endDate) {
      match.date = {};
      if (startDate) (match.date as any).$gte = startDate;
      if (endDate) (match.date as any).$lte = endDate;
    }
    // Non-admin sees only own data
    if (req.userRole !== 'admin') {
      match.userId = new mongoose.Types.ObjectId(req.userId);
    }

    const data = await ActivityLog.aggregate([
      { $match: match },
      { $group: { _id: '$task', totalHours: { $sum: '$hours' }, count: { $sum: 1 } } },
      { $sort: { totalHours: -1 } },
      { $limit: 20 },
    ]);

    res.json({ data: data.map((d: any) => ({ task: d._id, totalHours: d.totalHours, count: d.count })) });
  } catch (err) {
    logger.error('Analytics', 'Time per task error', { error: String(err) });
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

// GET /api/analytics/team-workload?projectId=&startDate=&endDate=
router.get('/team-workload', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { projectId, startDate, endDate } = req.query;
    const match: Record<string, unknown> = {};
    if (projectId && mongoose.Types.ObjectId.isValid(projectId as string)) {
      match.projectId = new mongoose.Types.ObjectId(projectId as string);
    }
    if (startDate || endDate) {
      match.date = {};
      if (startDate) (match.date as any).$gte = startDate;
      if (endDate) (match.date as any).$lte = endDate;
    }

    const data = await ActivityLog.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$userId',
          totalHours: { $sum: '$hours' },
          logCount: { $sum: 1 },
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'user',
        },
      },
      { $unwind: '$user' },
      {
        $project: {
          _id: 1,
          totalHours: 1,
          logCount: 1,
          userName: '$user.name',
        },
      },
      { $sort: { totalHours: -1 } },
    ]);

    res.json({ data });
  } catch (err) {
    logger.error('Analytics', 'Team workload error', { error: String(err) });
    res.status(500).json({ error: 'Failed to fetch workload data' });
  }
});

// GET /api/analytics/velocity?projectId= — velocity across sprints
router.get('/velocity', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { projectId } = req.query;
    const filter: Record<string, unknown> = { status: 'completed' };
    if (projectId && mongoose.Types.ObjectId.isValid(projectId as string)) {
      filter.projectId = new mongoose.Types.ObjectId(projectId as string);
    }

    const sprints = await Sprint.find(filter).sort({ endDate: -1 }).limit(10);
    const sprintIds = sprints.map((s) => s._id);

    const ticketStats = await Ticket.aggregate([
      { $match: { sprintId: { $in: sprintIds }, status: 'done' } },
      {
        $group: {
          _id: '$sprintId',
          completedPoints: { $sum: '$storyPoints' },
          completedCount: { $sum: 1 },
        },
      },
    ]);

    const statsMap = new Map(ticketStats.map((t: any) => [t._id.toString(), t]));

    const data = sprints.map((s) => {
      const stats = statsMap.get(s._id.toString()) || { completedPoints: 0, completedCount: 0 };
      return {
        sprintId: s._id,
        sprintName: s.name,
        startDate: s.startDate,
        endDate: s.endDate,
        completedPoints: stats.completedPoints,
        completedCount: stats.completedCount,
      };
    });

    res.json({ data: data.reverse() }); // chronological order
  } catch (err) {
    logger.error('Analytics', 'Velocity error', { error: String(err) });
    res.status(500).json({ error: 'Failed to fetch velocity data' });
  }
});

// GET /api/analytics/personal-productivity?startDate=&endDate=
router.get('/personal-productivity', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { startDate, endDate } = req.query;
    const userId = new mongoose.Types.ObjectId(req.userId);

    const logMatch: Record<string, unknown> = { userId };
    if (startDate || endDate) {
      logMatch.date = {};
      if (startDate) (logMatch.date as any).$gte = startDate;
      if (endDate) (logMatch.date as any).$lte = endDate;
    }

    const [dailyLogs, sessionStats, ticketStats] = await Promise.all([
      // Activity logs by day
      ActivityLog.aggregate([
        { $match: logMatch },
        { $group: { _id: '$date', totalHours: { $sum: '$hours' }, logCount: { $sum: 1 } } },
        { $sort: { _id: -1 } },
        { $limit: 30 },
      ]),
      // Session stats (punch in/out hours)
      Session.aggregate([
        {
          $match: {
            userId,
            status: 'closed',
            ...(startDate ? { istDate: { $gte: startDate } } : {}),
            ...(endDate ? { istDate: { $lte: endDate } } : {}),
          },
        },
        { $group: { _id: '$istDate', totalDuration: { $sum: '$duration' }, sessionCount: { $sum: 1 } } },
        { $sort: { _id: -1 } },
        { $limit: 30 },
      ]),
      // Tickets assigned to user
      Ticket.aggregate([
        { $match: { assignee: userId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ]);

    const totalLogHours = dailyLogs.reduce((s: number, d: any) => s + d.totalHours, 0);
    const totalSessionSeconds = sessionStats.reduce((s: number, d: any) => s + d.totalDuration, 0);
    const ticketsByStatus: Record<string, number> = {};
    ticketStats.forEach((t: any) => { ticketsByStatus[t._id] = t.count; });

    res.json({
      dailyLogs: dailyLogs.map((d: any) => ({ date: d._id, hours: d.totalHours, logCount: d.logCount })),
      sessionsByDay: sessionStats.map((d: any) => ({
        date: d._id,
        duration: d.totalDuration,
        sessionCount: d.sessionCount,
      })),
      summary: {
        totalLogHours,
        totalSessionHours: Math.round(totalSessionSeconds / 3600 * 100) / 100,
        avgDailyLogHours: dailyLogs.length ? Math.round(totalLogHours / dailyLogs.length * 100) / 100 : 0,
        ticketsByStatus,
      },
    });
  } catch (err) {
    logger.error('Analytics', 'Personal productivity error', { error: String(err) });
    res.status(500).json({ error: 'Failed to fetch productivity data' });
  }
});

// GET /api/analytics/heatmap?startDate=&endDate=&userId=
router.get('/heatmap', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { startDate, endDate, userId } = req.query;
    const match: Record<string, unknown> = {};

    if (userId && mongoose.Types.ObjectId.isValid(userId as string) && req.userRole === 'admin') {
      match.userId = new mongoose.Types.ObjectId(userId as string);
    } else if (req.userRole !== 'admin') {
      match.userId = new mongoose.Types.ObjectId(req.userId);
    }

    if (startDate || endDate) {
      match.date = {};
      if (startDate) (match.date as any).$gte = startDate;
      if (endDate) (match.date as any).$lte = endDate;
    }

    const data = await ActivityLog.aggregate([
      { $match: match },
      { $group: { _id: '$date', totalHours: { $sum: '$hours' }, logCount: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);

    res.json({
      data: data.map((d: any) => ({ date: d._id, hours: d.totalHours, logCount: d.logCount })),
    });
  } catch (err) {
    logger.error('Analytics', 'Heatmap error', { error: String(err) });
    res.status(500).json({ error: 'Failed to fetch heatmap data' });
  }
});

// GET /api/analytics/resolution-time?projectId=
router.get('/resolution-time', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { projectId } = req.query;
    const match: Record<string, unknown> = { status: 'done' };
    if (projectId && mongoose.Types.ObjectId.isValid(projectId as string)) {
      match.projectId = new mongoose.Types.ObjectId(projectId as string);
    }

    const data = await Ticket.aggregate([
      { $match: match },
      {
        $project: {
          ticketKey: 1,
          title: 1,
          priority: 1,
          resolutionDays: {
            $divide: [{ $subtract: ['$updatedAt', '$createdAt'] }, 1000 * 60 * 60 * 24],
          },
        },
      },
      { $sort: { resolutionDays: -1 } },
      { $limit: 50 },
    ]);

    const avgResolution = data.length
      ? Math.round(data.reduce((s: number, d: any) => s + d.resolutionDays, 0) / data.length * 100) / 100
      : 0;

    res.json({ data, avgResolutionDays: avgResolution });
  } catch (err) {
    logger.error('Analytics', 'Resolution time error', { error: String(err) });
    res.status(500).json({ error: 'Failed to fetch resolution data' });
  }
});

// GET /api/analytics/project-health?projectId=
router.get('/project-health', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { projectId } = req.query;
    if (!projectId || !mongoose.Types.ObjectId.isValid(projectId as string)) {
      res.status(400).json({ error: 'Valid projectId is required' });
      return;
    }
    const pid = new mongoose.Types.ObjectId(projectId as string);

    const [ticketsByStatus, activeSprint, recentActivity, totalHours] = await Promise.all([
      Ticket.aggregate([
        { $match: { projectId: pid } },
        { $group: { _id: '$status', count: { $sum: 1 }, points: { $sum: '$storyPoints' } } },
      ]),
      Sprint.findOne({ projectId: pid, status: 'active' }),
      ActivityLog.countDocuments({
        projectId: pid,
        date: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10) },
      }),
      ActivityLog.aggregate([
        { $match: { projectId: pid } },
        { $group: { _id: null, total: { $sum: '$hours' } } },
      ]),
    ]);

    const statusMap: Record<string, { count: number; points: number }> = {};
    ticketsByStatus.forEach((t: any) => { statusMap[t._id] = { count: t.count, points: t.points }; });
    const totalTickets = Object.values(statusMap).reduce((s, v) => s + v.count, 0);
    const doneTickets = statusMap['done']?.count || 0;

    res.json({
      ticketsByStatus: statusMap,
      completionRate: totalTickets ? Math.round((doneTickets / totalTickets) * 100) : 0,
      activeSprint: activeSprint ? { name: activeSprint.name, endDate: activeSprint.endDate } : null,
      recentActivityCount: recentActivity,
      totalHoursLogged: totalHours[0]?.total || 0,
    });
  } catch (err) {
    logger.error('Analytics', 'Project health error', { error: String(err) });
    res.status(500).json({ error: 'Failed to fetch project health' });
  }
});

export { router as analyticsRouter };
