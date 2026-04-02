import { Router, Response } from 'express';
import mongoose from 'mongoose';
import { ActivityLog } from '../models/activity-log.model';
import { Ticket } from '../models/ticket.model';
import { Sprint } from '../models/sprint.model';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { logger } from '../utils/logger';

const router = Router();
router.use(authenticate);

// GET /api/exports/activity-logs?format=csv|json&projectId=&startDate=&endDate=
router.get('/activity-logs', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { format, projectId, startDate, endDate } = req.query;
    const filter: Record<string, unknown> = {};
    if (projectId && mongoose.Types.ObjectId.isValid(projectId as string)) filter.projectId = projectId;
    if (req.userRole !== 'admin') filter.userId = req.userId;
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) (filter.date as any).$gte = startDate;
      if (endDate) (filter.date as any).$lte = endDate;
    }

    const logs = await ActivityLog.find(filter)
      .populate('userId', 'name')
      .populate('ticketId', 'ticketKey title')
      .populate('projectId', 'name key')
      .sort({ date: -1 })
      .limit(5000)
      .lean();

    if (format === 'csv') {
      const header = 'Date,Start Time,Hours,Task,Notes,Status,Project,Ticket,User\n';
      const rows = logs.map((l: any) =>
        [
          l.date,
          l.startTime || '',
          l.hours,
          `"${(l.task || '').replace(/"/g, '""')}"`,
          `"${(l.notes || '').replace(/"/g, '""')}"`,
          l.status,
          l.projectId?.name || '',
          l.ticketId?.ticketKey || '',
          l.userId?.name || '',
        ].join(',')
      );
      const csv = header + rows.join('\n');
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=activity-logs.csv');
      res.send(csv);
      return;
    }

    // Default JSON
    res.json({ logs, count: logs.length });
  } catch (err) {
    logger.error('Export', 'Activity logs export error', { error: String(err) });
    res.status(500).json({ error: 'Failed to export activity logs' });
  }
});

// GET /api/exports/tickets?format=csv|json&projectId=&sprintId=
router.get('/tickets', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { format, projectId, sprintId } = req.query;
    const filter: Record<string, unknown> = {};
    if (projectId && mongoose.Types.ObjectId.isValid(projectId as string)) filter.projectId = projectId;
    if (sprintId && mongoose.Types.ObjectId.isValid(sprintId as string)) filter.sprintId = sprintId;

    const tickets = await Ticket.find(filter)
      .populate('assignee', 'name')
      .populate('reporter', 'name')
      .sort({ updatedAt: -1 })
      .limit(5000)
      .lean();

    if (format === 'csv') {
      const header = 'Key,Title,Status,Priority,Story Points,Assignee,Reporter,Fix Version,Created,Updated\n';
      const rows = tickets.map((t: any) =>
        [
          t.ticketKey,
          `"${(t.title || '').replace(/"/g, '""')}"`,
          t.status,
          t.priority,
          t.storyPoints,
          t.assignee?.name || 'Unassigned',
          t.reporter?.name || '',
          t.fixVersion || '',
          t.createdAt?.toISOString().slice(0, 10) || '',
          t.updatedAt?.toISOString().slice(0, 10) || '',
        ].join(',')
      );
      const csv = header + rows.join('\n');
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=tickets.csv');
      res.send(csv);
      return;
    }

    res.json({ tickets, count: tickets.length });
  } catch (err) {
    logger.error('Export', 'Tickets export error', { error: String(err) });
    res.status(500).json({ error: 'Failed to export tickets' });
  }
});

// GET /api/exports/sprint-report/:sprintId?format=csv|json
router.get('/sprint-report/:sprintId', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { sprintId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(sprintId)) {
      res.status(400).json({ error: 'Invalid sprint ID' });
      return;
    }
    const { format } = req.query;

    const [sprint, tickets, logs] = await Promise.all([
      Sprint.findById(sprintId).lean(),
      Ticket.find({ sprintId }).populate('assignee', 'name').lean(),
      ActivityLog.find({ sprintId }).populate('userId', 'name').lean(),
    ]);

    if (!sprint) {
      res.status(404).json({ error: 'Sprint not found' });
      return;
    }

    const totalPoints = tickets.reduce((s, t) => s + t.storyPoints, 0);
    const donePoints = tickets.filter((t) => t.status === 'done').reduce((s, t) => s + t.storyPoints, 0);
    const totalHours = logs.reduce((s, l) => s + l.hours, 0);

    if (format === 'csv') {
      let csv = `Sprint: ${sprint.name}\nStart: ${sprint.startDate}\nEnd: ${sprint.endDate}\nTotal Points: ${totalPoints}\nDone Points: ${donePoints}\nTotal Hours Logged: ${totalHours}\n\n`;
      csv += 'Key,Title,Status,Priority,Points,Assignee\n';
      csv += tickets.map((t: any) =>
        [t.ticketKey, `"${t.title}"`, t.status, t.priority, t.storyPoints, t.assignee?.name || ''].join(',')
      ).join('\n');

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=sprint-${sprint.name}.csv`);
      res.send(csv);
      return;
    }

    res.json({
      sprint,
      tickets,
      logs,
      summary: { totalPoints, donePoints, totalHours, ticketCount: tickets.length },
    });
  } catch (err) {
    logger.error('Export', 'Sprint report export error', { error: String(err) });
    res.status(500).json({ error: 'Failed to export sprint report' });
  }
});

export { router as exportRouter };
