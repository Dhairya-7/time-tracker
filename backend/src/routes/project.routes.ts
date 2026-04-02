import { Router, Response } from 'express';
import { Project } from '../models/project.model';
import { User } from '../models/user.model';
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth.middleware';
import { logger } from '../utils/logger';
import { sanitizeString, requireParamId } from '../middleware/validation.middleware';

const router = Router();
router.use(authenticate);

// GET /api/projects/users — lightweight list of all approved users (for member assignment)
router.get('/users', async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const users = await User.find({ isApproved: true, isActive: true })
      .select('_id name email')
      .sort({ name: 1 })
      .lean();
    res.json({ users });
  } catch (err) {
    logger.error('Project', 'List users error', { error: String(err) });
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// GET /api/projects — list projects the current user belongs to (admin sees all)
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const filter =
      req.userRole === 'admin'
        ? {}
        : { $or: [{ owner: req.userId }, { members: req.userId }] };

    const projects = await Project.find(filter)
      .populate('owner', 'name')
      .populate('members', '_id name')
      .sort({ updatedAt: -1 });
    res.json({ projects });
  } catch (err) {
    logger.error('Project', 'List projects error', { error: String(err) });
    res.status(500).json({ error: 'Failed to fetch projects' });
  }
});

// GET /api/projects/:id
router.get('/:id', requireParamId(), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const project = await Project.findById(req.params.id)
      .populate('owner', 'name')
      .populate('members', 'name');
    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    res.json({ project });
  } catch (err) {
    logger.error('Project', 'Get project error', { error: String(err) });
    res.status(500).json({ error: 'Failed to fetch project' });
  }
});

// POST /api/projects — create project (admin only)
router.post('/', requireAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, key, description, loggingEnabled, loggingLevel, retentionDays } = req.body;
    if (!name || !key) {
      res.status(400).json({ error: 'Name and key are required' });
      return;
    }
    if (!/^[A-Z][A-Z0-9]{1,9}$/.test(key.toUpperCase())) {
      res.status(400).json({ error: 'Key must be 2-10 uppercase alphanumeric chars starting with a letter' });
      return;
    }

    const project = await Project.create({
      name: sanitizeString(name),
      key: key.toUpperCase(),
      description: description ? sanitizeString(description) : '',
      owner: req.userId,
      members: [req.userId],
      loggingEnabled: loggingEnabled !== false,
      loggingLevel: loggingLevel === 'detailed' ? 'detailed' : 'basic',
      retentionDays: Number(retentionDays) || 0,
    });

    res.status(201).json({ project, message: 'Project created' });
  } catch (err: any) {
    if (err.code === 11000) {
      res.status(409).json({ error: 'Project key already exists' });
      return;
    }
    logger.error('Project', 'Create project error', { error: String(err) });
    res.status(500).json({ error: 'Failed to create project' });
  }
});

// PATCH /api/projects/:id — update project settings (admin or owner)
router.patch('/:id', requireParamId(), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    if (req.userRole !== 'admin' && project.owner.toString() !== req.userId) {
      res.status(403).json({ error: 'Not authorized' });
      return;
    }

    const { name, description, loggingEnabled, loggingLevel, retentionDays, members, isActive } = req.body;
    if (name) project.name = sanitizeString(name);
    if (description !== undefined) project.description = sanitizeString(description);
    if (typeof loggingEnabled === 'boolean') project.loggingEnabled = loggingEnabled;
    if (loggingLevel === 'basic' || loggingLevel === 'detailed') project.loggingLevel = loggingLevel;
    if (typeof retentionDays === 'number' && retentionDays >= 0) project.retentionDays = retentionDays;
    if (Array.isArray(members)) project.members = members;
    if (typeof isActive === 'boolean') project.isActive = isActive;

    await project.save();
    res.json({ project, message: 'Project updated' });
  } catch (err) {
    logger.error('Project', 'Update project error', { error: String(err) });
    res.status(500).json({ error: 'Failed to update project' });
  }
});

// DELETE /api/projects/:id — delete project (admin only)
router.delete('/:id', requireParamId(), requireAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const project = await Project.findByIdAndDelete(req.params.id);
    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    // Cascade delete related data
    const projectId = project._id;
    await Promise.all([
      require('../models/ticket.model').Ticket.deleteMany({ projectId }),
      require('../models/sprint.model').Sprint.deleteMany({ projectId }),
      require('../models/activity-log.model').ActivityLog.deleteMany({ projectId }),
      require('../models/session.model').Session.deleteMany({ projectId }),
      require('../models/saved-filter.model').SavedFilter.deleteMany({ 'filters.projectId': String(projectId) }),
      require('../models/edit-request.model').EditRequest.deleteMany({ projectId }),
    ]);
    res.json({ message: `Project "${project.name}" and all related data deleted` });
  } catch (err) {
    logger.error('Project', 'Delete project error', { error: String(err) });
    res.status(500).json({ error: 'Failed to delete project' });
  }
});

export { router as projectRouter };
