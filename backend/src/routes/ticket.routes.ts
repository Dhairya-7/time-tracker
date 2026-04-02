import { Router, Response } from 'express';
import mongoose from 'mongoose';
import { Ticket } from '../models/ticket.model';
import { Project } from '../models/project.model';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { logger } from '../utils/logger';
import { sanitizeString, requireParamId } from '../middleware/validation.middleware';

const router = Router();
router.use(authenticate);

// Auto-generate ticket key
async function nextTicketKey(projectId: string): Promise<string> {
  const project = await Project.findById(projectId).select('key');
  if (!project) throw new Error('Project not found');
  const count = await Ticket.countDocuments({ projectId });
  return `${project.key}-${count + 1}`;
}

// GET /api/tickets?projectId=&sprintId=&status=&assignee=&keyword=&fixVersion=&page=&limit=
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { projectId, sprintId, status, assignee, keyword, fixVersion } = req.query;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = {};
    if (projectId && mongoose.Types.ObjectId.isValid(projectId as string)) filter.projectId = projectId;
    if (sprintId === 'none') {
      filter.sprintId = null;
    } else if (sprintId && mongoose.Types.ObjectId.isValid(sprintId as string)) {
      filter.sprintId = sprintId;
    }
    if (status) filter.status = status;
    if (assignee && mongoose.Types.ObjectId.isValid(assignee as string)) filter.assignee = assignee;
    if (fixVersion) filter.fixVersion = fixVersion;
    if (keyword) {
      filter.$or = [
        { title: { $regex: keyword, $options: 'i' } },
        { ticketKey: { $regex: keyword, $options: 'i' } },
        { description: { $regex: keyword, $options: 'i' } },
      ];
    }

    const [tickets, total] = await Promise.all([
      Ticket.find(filter)
        .populate('assignee', 'name')
        .populate('reporter', 'name')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit),
      Ticket.countDocuments(filter),
    ]);

    res.json({
      tickets,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) {
    logger.error('Ticket', 'List tickets error', { error: String(err) });
    res.status(500).json({ error: 'Failed to fetch tickets' });
  }
});

// GET /api/tickets/:id
router.get('/:id', requireParamId(), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const ticket = await Ticket.findById(req.params.id)
      .populate('assignee', 'name')
      .populate('reporter', 'name')
      .populate('projectId', 'name key')
      .populate('sprintId', 'name status');
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found' });
      return;
    }
    res.json({ ticket });
  } catch (err) {
    logger.error('Ticket', 'Get ticket error', { error: String(err) });
    res.status(500).json({ error: 'Failed to fetch ticket' });
  }
});

// POST /api/tickets
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { projectId, sprintId, title, description, priority, assignee, fixVersion, storyPoints, tags } = req.body;
    if (!projectId || !title) {
      res.status(400).json({ error: 'projectId and title are required' });
      return;
    }

    const ticketKey = await nextTicketKey(projectId);

    const ticket = await Ticket.create({
      projectId,
      sprintId: sprintId && mongoose.Types.ObjectId.isValid(sprintId) ? sprintId : null,
      ticketKey,
      title: sanitizeString(title),
      description: description ? sanitizeString(description) : '',
      priority: priority || 'medium',
      assignee: assignee && mongoose.Types.ObjectId.isValid(assignee) ? assignee : null,
      reporter: req.userId,
      fixVersion: fixVersion ? sanitizeString(fixVersion) : '',
      storyPoints: Number(storyPoints) || 0,
      tags: Array.isArray(tags) ? tags.map((t: string) => sanitizeString(t)) : [],
    });

    const populated = await Ticket.findById(ticket._id)
      .populate('assignee', 'name')
      .populate('reporter', 'name');

    res.status(201).json({ ticket: populated, message: 'Ticket created' });
  } catch (err) {
    logger.error('Ticket', 'Create ticket error', { error: String(err) });
    res.status(500).json({ error: 'Failed to create ticket' });
  }
});

// PATCH /api/tickets/:id
router.patch('/:id', requireParamId(), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found' });
      return;
    }

    const { title, description, status, priority, assignee, sprintId, fixVersion, storyPoints, tags } = req.body;
    if (title) ticket.title = sanitizeString(title);
    if (description !== undefined) ticket.description = sanitizeString(description);
    if (status && ['backlog', 'todo', 'in-progress', 'review', 'done', 'cancelled'].includes(status)) {
      ticket.status = status;
    }
    if (priority && ['low', 'medium', 'high', 'critical'].includes(priority)) ticket.priority = priority;
    if (assignee !== undefined) {
      ticket.assignee = assignee && mongoose.Types.ObjectId.isValid(assignee)
        ? new mongoose.Types.ObjectId(assignee) : null;
    }
    if (sprintId !== undefined) {
      ticket.sprintId = sprintId && mongoose.Types.ObjectId.isValid(sprintId)
        ? new mongoose.Types.ObjectId(sprintId) : null;
    }
    if (fixVersion !== undefined) ticket.fixVersion = sanitizeString(fixVersion);
    if (typeof storyPoints === 'number') ticket.storyPoints = storyPoints;
    if (Array.isArray(tags)) ticket.tags = tags.map((t: string) => sanitizeString(t));

    await ticket.save();

    const populated = await Ticket.findById(ticket._id)
      .populate('assignee', 'name')
      .populate('reporter', 'name');

    res.json({ ticket: populated, message: 'Ticket updated' });
  } catch (err) {
    logger.error('Ticket', 'Update ticket error', { error: String(err) });
    res.status(500).json({ error: 'Failed to update ticket' });
  }
});

// DELETE /api/tickets/:id
router.delete('/:id', requireParamId(), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const ticket = await Ticket.findByIdAndDelete(req.params.id);
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found' });
      return;
    }
    res.json({ message: `Ticket ${ticket.ticketKey} deleted` });
  } catch (err) {
    logger.error('Ticket', 'Delete ticket error', { error: String(err) });
    res.status(500).json({ error: 'Failed to delete ticket' });
  }
});

// PATCH /api/tickets/bulk-move — move multiple tickets to a sprint
router.patch('/bulk-move', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { ticketIds, sprintId } = req.body;
    if (!Array.isArray(ticketIds) || ticketIds.length === 0) {
      res.status(400).json({ error: 'ticketIds array is required' });
      return;
    }
    const targetSprint = sprintId && mongoose.Types.ObjectId.isValid(sprintId) ? sprintId : null;
    await Ticket.updateMany(
      { _id: { $in: ticketIds } },
      { $set: { sprintId: targetSprint } }
    );
    res.json({ message: `${ticketIds.length} tickets moved` });
  } catch (err) {
    logger.error('Ticket', 'Bulk move error', { error: String(err) });
    res.status(500).json({ error: 'Failed to move tickets' });
  }
});

export { router as ticketRouter };
