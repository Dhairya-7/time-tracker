import { Router, Response } from 'express';
import mongoose from 'mongoose';
import { ActivityLog } from '../models/activity-log.model';
import { Project } from '../models/project.model';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { logger } from '../utils/logger';
import { sanitizeString, requireParamId } from '../middleware/validation.middleware';

const router = Router();
router.use(authenticate);

// GET /api/activity-logs?projectId=&sprintId=&startDate=&endDate=&userId=&keyword=&page=&limit=
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { projectId, sprintId, startDate, endDate, userId, keyword } = req.query;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = {};
    if (projectId && mongoose.Types.ObjectId.isValid(projectId as string)) filter.projectId = projectId;
    if (sprintId && mongoose.Types.ObjectId.isValid(sprintId as string)) filter.sprintId = sprintId;
    if (userId && mongoose.Types.ObjectId.isValid(userId as string)) {
      filter.userId = userId;
    } else if (req.userRole !== 'admin') {
      filter.userId = req.userId;
    }
    if (startDate) filter.date = { ...((filter.date as object) || {}), $gte: startDate };
    if (endDate) filter.date = { ...((filter.date as object) || {}), $lte: endDate };
    if (keyword) {
      filter.$or = [
        { task: { $regex: keyword, $options: 'i' } },
        { notes: { $regex: keyword, $options: 'i' } },
      ];
    }

    const [logs, total] = await Promise.all([
      ActivityLog.find(filter)
        .populate('userId', 'name')
        .populate('ticketId', 'ticketKey title')
        .populate('projectId', 'name key')
        .sort({ date: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit),
      ActivityLog.countDocuments(filter),
    ]);

    res.json({
      logs,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) {
    logger.error('ActivityLog', 'List logs error', { error: String(err) });
    res.status(500).json({ error: 'Failed to fetch activity logs' });
  }
});

// POST /api/activity-logs — single entry
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { projectId, ticketId, sprintId, date, startTime, hours, task, notes, status, entryType } = req.body;
    if (!projectId || !date || !hours || !task) {
      res.status(400).json({ error: 'projectId, date, hours, and task are required' });
      return;
    }

    // Check project has logging enabled
    const project = await Project.findById(projectId);
    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    if (!project.loggingEnabled) {
      res.status(403).json({ error: 'Activity logging is disabled for this project' });
      return;
    }

    const log = await ActivityLog.create({
      projectId,
      ticketId: ticketId && mongoose.Types.ObjectId.isValid(ticketId) ? ticketId : null,
      sprintId: sprintId && mongoose.Types.ObjectId.isValid(sprintId) ? sprintId : null,
      userId: req.userId,
      date,
      startTime: startTime || '',
      hours: Number(hours),
      task: sanitizeString(task),
      notes: notes ? sanitizeString(notes) : '',
      status: status || 'logged',
      entryType: entryType || 'form',
    });

    const populated = await ActivityLog.findById(log._id)
      .populate('userId', 'name')
      .populate('ticketId', 'ticketKey title')
      .populate('projectId', 'name key');

    res.status(201).json({ log: populated, message: 'Activity logged' });
  } catch (err) {
    logger.error('ActivityLog', 'Create log error', { error: String(err) });
    res.status(500).json({ error: 'Failed to create activity log' });
  }
});

// POST /api/activity-logs/bulk — grid/bulk entry
router.post('/bulk', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { entries } = req.body;
    if (!Array.isArray(entries) || entries.length === 0) {
      res.status(400).json({ error: 'entries array is required' });
      return;
    }
    if (entries.length > 50) {
      res.status(400).json({ error: 'Maximum 50 entries per bulk request' });
      return;
    }

    const docs = entries.map((e: any) => ({
      projectId: e.projectId,
      ticketId: e.ticketId && mongoose.Types.ObjectId.isValid(e.ticketId) ? e.ticketId : null,
      sprintId: e.sprintId && mongoose.Types.ObjectId.isValid(e.sprintId) ? e.sprintId : null,
      userId: req.userId,
      date: e.date,
      startTime: e.startTime || '',
      hours: Number(e.hours) || 0,
      task: sanitizeString(e.task || ''),
      notes: e.notes ? sanitizeString(e.notes) : '',
      status: e.status || 'logged',
      entryType: 'grid',
    }));

    const logs = await ActivityLog.insertMany(docs);
    res.status(201).json({ logs, message: `${logs.length} entries logged` });
  } catch (err) {
    logger.error('ActivityLog', 'Bulk create error', { error: String(err) });
    res.status(500).json({ error: 'Failed to create bulk entries' });
  }
});

// PATCH /api/activity-logs/:id
router.patch('/:id', requireParamId(), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const log = await ActivityLog.findById(req.params.id);
    if (!log) {
      res.status(404).json({ error: 'Activity log not found' });
      return;
    }
    if (log.userId.toString() !== req.userId && req.userRole !== 'admin') {
      res.status(403).json({ error: 'Not authorized' });
      return;
    }

    const { date, startTime, hours, task, notes, status, ticketId, sprintId } = req.body;
    if (date) log.date = date;
    if (startTime !== undefined) log.startTime = startTime;
    if (typeof hours === 'number') log.hours = hours;
    if (task) log.task = sanitizeString(task);
    if (notes !== undefined) log.notes = sanitizeString(notes);
    if (status && ['logged', 'in-progress', 'completed'].includes(status)) log.status = status;
    if (ticketId !== undefined) {
      log.ticketId = ticketId && mongoose.Types.ObjectId.isValid(ticketId)
        ? new mongoose.Types.ObjectId(ticketId) : null;
    }
    if (sprintId !== undefined) {
      log.sprintId = sprintId && mongoose.Types.ObjectId.isValid(sprintId)
        ? new mongoose.Types.ObjectId(sprintId) : null;
    }

    await log.save();
    res.json({ log, message: 'Activity log updated' });
  } catch (err) {
    logger.error('ActivityLog', 'Update log error', { error: String(err) });
    res.status(500).json({ error: 'Failed to update activity log' });
  }
});

// DELETE /api/activity-logs/:id
router.delete('/:id', requireParamId(), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const log = await ActivityLog.findById(req.params.id);
    if (!log) {
      res.status(404).json({ error: 'Activity log not found' });
      return;
    }
    if (log.userId.toString() !== req.userId && req.userRole !== 'admin') {
      res.status(403).json({ error: 'Not authorized' });
      return;
    }
    await ActivityLog.findByIdAndDelete(req.params.id);
    res.json({ message: 'Activity log deleted' });
  } catch (err) {
    logger.error('ActivityLog', 'Delete log error', { error: String(err) });
    res.status(500).json({ error: 'Failed to delete activity log' });
  }
});

export { router as activityLogRouter };
