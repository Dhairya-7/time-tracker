import { Router, Response } from 'express';
import mongoose from 'mongoose';
import { Sprint } from '../models/sprint.model';
import { Ticket } from '../models/ticket.model';
import { ActivityLog } from '../models/activity-log.model';
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth.middleware';
import { logger } from '../utils/logger';
import { sanitizeString, requireParamId } from '../middleware/validation.middleware';

const router = Router();
router.use(authenticate);

// GET /api/sprints?projectId=xxx&status=active
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { projectId, status } = req.query;
    const filter: Record<string, unknown> = {};
    if (projectId && mongoose.Types.ObjectId.isValid(projectId as string)) {
      filter.projectId = projectId;
    }
    if (status && ['planning', 'active', 'completed', 'cancelled'].includes(status as string)) {
      filter.status = status;
    }

    const sprints = await Sprint.find(filter)
      .populate('createdBy', 'name')
      .sort({ startDate: -1 });

    // Attach ticket counts per sprint
    const sprintIds = sprints.map((s) => s._id);
    const ticketCounts = await Ticket.aggregate([
      { $match: { sprintId: { $in: sprintIds } } },
      {
        $group: {
          _id: { sprintId: '$sprintId', status: '$status' },
          count: { $sum: 1 },
          totalPoints: { $sum: '$storyPoints' },
        },
      },
    ]);

    const countMap = new Map<string, { total: number; done: number; totalPoints: number; donePoints: number }>();
    for (const t of ticketCounts) {
      const key = t._id.sprintId.toString();
      if (!countMap.has(key)) countMap.set(key, { total: 0, done: 0, totalPoints: 0, donePoints: 0 });
      const entry = countMap.get(key)!;
      entry.total += t.count;
      entry.totalPoints += t.totalPoints;
      if (t._id.status === 'done') {
        entry.done += t.count;
        entry.donePoints += t.totalPoints;
      }
    }

    const sprintsWithStats = sprints.map((s) => {
      const stats = countMap.get(s._id.toString()) || { total: 0, done: 0, totalPoints: 0, donePoints: 0 };
      const now = new Date();
      const daysRemaining = s.endDate > now ? Math.ceil((s.endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)) : 0;
      return {
        ...s.toObject(),
        ticketCount: stats.total,
        doneCount: stats.done,
        totalPoints: stats.totalPoints,
        donePoints: stats.donePoints,
        daysRemaining,
        velocity: stats.donePoints, // completed story points
      };
    });

    res.json({ sprints: sprintsWithStats });
  } catch (err) {
    logger.error('Sprint', 'List sprints error', { error: String(err) });
    res.status(500).json({ error: 'Failed to fetch sprints' });
  }
});

// GET /api/sprints/:id
router.get('/:id', requireParamId(), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const sprint = await Sprint.findById(req.params.id).populate('createdBy', 'name');
    if (!sprint) {
      res.status(404).json({ error: 'Sprint not found' });
      return;
    }
    const tickets = await Ticket.find({ sprintId: sprint._id })
      .populate('assignee', 'name')
      .populate('reporter', 'name')
      .sort({ updatedAt: -1 });

    const now = new Date();
    const daysRemaining = sprint.endDate > now
      ? Math.ceil((sprint.endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      : 0;
    const totalPoints = tickets.reduce((s, t) => s + t.storyPoints, 0);
    const donePoints = tickets.filter((t) => t.status === 'done').reduce((s, t) => s + t.storyPoints, 0);

    res.json({
      sprint: { ...sprint.toObject(), daysRemaining, totalPoints, donePoints, velocity: donePoints },
      tickets,
    });
  } catch (err) {
    logger.error('Sprint', 'Get sprint error', { error: String(err) });
    res.status(500).json({ error: 'Failed to fetch sprint' });
  }
});

// POST /api/sprints (admin only)
router.post('/', requireAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { projectId, name, goal, startDate, endDate } = req.body;
    if (!projectId || !name || !startDate || !endDate) {
      res.status(400).json({ error: 'projectId, name, startDate, and endDate are required' });
      return;
    }
    if (new Date(endDate) <= new Date(startDate)) {
      res.status(400).json({ error: 'endDate must be after startDate' });
      return;
    }

    const sprint = await Sprint.create({
      projectId,
      name: sanitizeString(name),
      goal: goal ? sanitizeString(goal) : '',
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      createdBy: req.userId,
    });

    res.status(201).json({ sprint, message: 'Sprint created' });
  } catch (err) {
    logger.error('Sprint', 'Create sprint error', { error: String(err) });
    res.status(500).json({ error: 'Failed to create sprint' });
  }
});

// PATCH /api/sprints/:id (admin only)
router.patch('/:id', requireAdmin, requireParamId(), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const sprint = await Sprint.findById(req.params.id);
    if (!sprint) {
      res.status(404).json({ error: 'Sprint not found' });
      return;
    }

    const { name, goal, startDate, endDate, status } = req.body;
    if (name) sprint.name = sanitizeString(name);
    if (goal !== undefined) sprint.goal = sanitizeString(goal);
    if (startDate) sprint.startDate = new Date(startDate);
    if (endDate) sprint.endDate = new Date(endDate);
    if (status && ['planning', 'active', 'completed', 'cancelled'].includes(status)) {
      sprint.status = status;
    }

    await sprint.save();
    res.json({ sprint, message: 'Sprint updated' });
  } catch (err) {
    logger.error('Sprint', 'Update sprint error', { error: String(err) });
    res.status(500).json({ error: 'Failed to update sprint' });
  }
});

// DELETE /api/sprints/:id
// DELETE /api/sprints/:id (admin only)
router.delete('/:id', requireAdmin, requireParamId(), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    // Unassign tickets from this sprint
    await Ticket.updateMany({ sprintId: req.params.id }, { $set: { sprintId: null } });
    const sprint = await Sprint.findByIdAndDelete(req.params.id);
    if (!sprint) {
      res.status(404).json({ error: 'Sprint not found' });
      return;
    }
    res.json({ message: `Sprint "${sprint.name}" deleted` });
  } catch (err) {
    logger.error('Sprint', 'Delete sprint error', { error: String(err) });
    res.status(500).json({ error: 'Failed to delete sprint' });
  }
});

// GET /api/sprints/:id/burndown — burndown data for a sprint
router.get('/:id/burndown', requireParamId(), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const sprint = await Sprint.findById(req.params.id);
    if (!sprint) {
      res.status(404).json({ error: 'Sprint not found' });
      return;
    }

    const tickets = await Ticket.find({ sprintId: sprint._id });
    const totalPoints = tickets.reduce((s, t) => s + t.storyPoints, 0);

    // Get activity logs within sprint date range grouped by day
    const logs = await ActivityLog.aggregate([
      {
        $match: {
          sprintId: sprint._id,
          date: {
            $gte: sprint.startDate.toISOString().slice(0, 10),
            $lte: sprint.endDate.toISOString().slice(0, 10),
          },
        },
      },
      { $group: { _id: '$date', totalHours: { $sum: '$hours' } } },
      { $sort: { _id: 1 } },
    ]);

    // Build daily remaining points based on ticket completion dates
    const doneTickets = tickets.filter((t) => t.status === 'done');
    const completionMap = new Map<string, number>();
    for (const t of doneTickets) {
      const day = t.updatedAt.toISOString().slice(0, 10);
      completionMap.set(day, (completionMap.get(day) || 0) + t.storyPoints);
    }

    // Generate burndown data points day by day
    const burndown: { date: string; ideal: number; actual: number }[] = [];
    const start = new Date(sprint.startDate);
    const end = new Date(Math.min(sprint.endDate.getTime(), Date.now()));
    const totalDays = Math.ceil((sprint.endDate.getTime() - sprint.startDate.getTime()) / (1000 * 60 * 60 * 24));
    let remaining = totalPoints;

    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const dayStr = d.toISOString().slice(0, 10);
      const dayIndex = Math.ceil((d.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      remaining -= completionMap.get(dayStr) || 0;
      burndown.push({
        date: dayStr,
        ideal: Math.max(0, totalPoints - (totalPoints / totalDays) * dayIndex),
        actual: Math.max(0, remaining),
      });
    }

    res.json({ totalPoints, burndown, activityByDay: logs });
  } catch (err) {
    logger.error('Sprint', 'Burndown error', { error: String(err) });
    res.status(500).json({ error: 'Failed to generate burndown data' });
  }
});

export { router as sprintRouter };
