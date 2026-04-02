import { Router, Response } from 'express';
import mongoose from 'mongoose';
import { EditRequest } from '../models/edit-request.model';
import { Session } from '../models/session.model';
import {
  authenticate,
  requireAdmin,
  AuthRequest,
} from '../middleware/auth.middleware';
import { getISTDateString, computeDurationSeconds } from '../utils/timezone';
import { logger } from '../utils/logger';
import { requireParamId, sanitizeString } from '../middleware/validation.middleware';

const router = Router();
router.use(authenticate);

// POST /api/edit-requests — create an edit request
router.post(
  '/',
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const userId = req.userId;
      const { sessionId, requestedPunchIn, requestedPunchOut, reason } =
        req.body;

      if (!sessionId || !reason?.trim()) {
        res.status(400).json({ error: 'sessionId and reason are required' });
        return;
      }

      if (!mongoose.Types.ObjectId.isValid(sessionId)) {
        res.status(400).json({ error: 'Invalid sessionId format' });
        return;
      }

      const sanitizedReason = sanitizeString(reason);

      // Verify session belongs to user
      const session = await Session.findOne({ _id: sessionId, userId });
      if (!session) {
        res.status(404).json({ error: 'Session not found' });
        return;
      }

      // Check for existing pending edit request for this session
      const existingPending = await EditRequest.findOne({
        sessionId,
        status: 'pending',
      });
      if (existingPending) {
        res.status(409).json({
          error: 'A pending edit request already exists for this session',
        });
        return;
      }

      const editRequest = await EditRequest.create({
        sessionId,
        userId,
        requestedPunchIn: requestedPunchIn ? new Date(requestedPunchIn) : null,
        requestedPunchOut: requestedPunchOut
          ? new Date(requestedPunchOut)
          : null,
        reason: sanitizedReason,
      });

      res.status(201).json({ editRequest });
    } catch (err) {
      logger.error('EditRequest', 'Create edit request error', { error: String(err) });
      res.status(500).json({ error: 'Failed to create edit request' });
    }
  }
);

// GET /api/edit-requests — list edit requests for current user
router.get(
  '/',
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page as string) || 1);
      const limit = Math.min(
        50,
        Math.max(1, Number.parseInt(req.query.limit as string) || 10)
      );
      const skip = (page - 1) * limit;

      const filter: any = {};

      // Admin sees all, user sees only their own
      if (req.userRole !== 'admin') {
        filter.userId = req.userId;
      }

      const statusFilter = req.query.status as string;
      if (
        statusFilter &&
        ['pending', 'approved', 'rejected'].includes(statusFilter)
      ) {
        filter.status = statusFilter;
      }

      const [editRequests, total] = await Promise.all([
        EditRequest.find(filter)
          .populate('sessionId')
          .populate('userId', 'name email')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit),
        EditRequest.countDocuments(filter),
      ]);

      res.json({
        editRequests,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      });
    } catch (err) {
      logger.error('EditRequest', 'Get edit requests error', { error: String(err) });
      res.status(500).json({ error: 'Failed to fetch edit requests' });
    }
  }
);

// PATCH /api/edit-requests/:id/review — approve or reject (admin only)
router.patch(
  '/:id/review',
  requireAdmin,
  requireParamId(),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { status, reviewNote } = req.body;

      if (!['approved', 'rejected'].includes(status)) {
        res
          .status(400)
          .json({ error: 'Status must be "approved" or "rejected"' });
        return;
      }

      const editRequest = await EditRequest.findById(id);
      if (!editRequest) {
        res.status(404).json({ error: 'Edit request not found' });
        return;
      }

      if (editRequest.status !== 'pending') {
        res
          .status(409)
          .json({ error: 'Edit request has already been reviewed' });
        return;
      }

      // If approving, apply changes to the session
      if (status === 'approved') {
        const session = await Session.findById(editRequest.sessionId);
        if (!session) {
          res.status(404).json({ error: 'Associated session not found' });
          return;
        }

        if (editRequest.requestedPunchIn) {
          session.punchIn = editRequest.requestedPunchIn;
          session.istDate = getISTDateString(editRequest.requestedPunchIn);
        }
        if (editRequest.requestedPunchOut) {
          session.punchOut = editRequest.requestedPunchOut;
        }

        // Recompute duration if session is closed and both times exist
        if (session.punchIn && session.punchOut) {
          session.duration = computeDurationSeconds(
            session.punchIn,
            session.punchOut
          );
          session.status = 'closed';
        }

        await session.save();
      }

      editRequest.status = status;
      editRequest.reviewedBy = new mongoose.Types.ObjectId(req.userId);
      editRequest.reviewedAt = new Date();
      editRequest.reviewNote = reviewNote ? sanitizeString(reviewNote) : null;
      await editRequest.save();

      res.json({ editRequest });
    } catch (err) {
      logger.error('EditRequest', 'Review edit request error', { error: String(err) });
      res.status(500).json({ error: 'Failed to review edit request' });
    }
  }
);

export { router as editRequestRouter };
