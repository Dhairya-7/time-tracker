import { Router, Response } from 'express';
import { SavedFilter } from '../models/saved-filter.model';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { logger } from '../utils/logger';
import { sanitizeString, requireParamId } from '../middleware/validation.middleware';

const router = Router();
router.use(authenticate);

// GET /api/saved-filters
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const filters = await SavedFilter.find({ userId: req.userId }).sort({ updatedAt: -1 });
    res.json({ filters });
  } catch (err) {
    logger.error('SavedFilter', 'List error', { error: String(err) });
    res.status(500).json({ error: 'Failed to fetch saved filters' });
  }
});

// POST /api/saved-filters
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, filters } = req.body;
    if (!name || !filters) {
      res.status(400).json({ error: 'name and filters are required' });
      return;
    }

    const saved = await SavedFilter.create({
      userId: req.userId,
      name: sanitizeString(name),
      filters,
    });

    res.status(201).json({ filter: saved, message: 'Filter saved' });
  } catch (err: any) {
    if (err.code === 11000) {
      res.status(409).json({ error: 'A filter with that name already exists' });
      return;
    }
    logger.error('SavedFilter', 'Create error', { error: String(err) });
    res.status(500).json({ error: 'Failed to save filter' });
  }
});

// DELETE /api/saved-filters/:id
router.delete('/:id', requireParamId(), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const filter = await SavedFilter.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    if (!filter) {
      res.status(404).json({ error: 'Filter not found' });
      return;
    }
    res.json({ message: 'Filter deleted' });
  } catch (err) {
    logger.error('SavedFilter', 'Delete error', { error: String(err) });
    res.status(500).json({ error: 'Failed to delete filter' });
  }
});

export { router as savedFilterRouter };
