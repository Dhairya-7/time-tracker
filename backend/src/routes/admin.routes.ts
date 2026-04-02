import { Router, Response } from 'express';
import mongoose from 'mongoose';
import { User } from '../models/user.model';
import { Session } from '../models/session.model';
import { EditRequest } from '../models/edit-request.model';
import {
  authenticate,
  requireAdmin,
  AuthRequest,
} from '../middleware/auth.middleware';
import { getISTDayStart, getISTDayEnd } from '../utils/timezone';
import { logger } from '../utils/logger';
import { hashEmail } from '../utils/encryption';
import { requireParamId, sanitizeString } from '../middleware/validation.middleware';

const router = Router();
router.use(authenticate);
router.use(requireAdmin);

// GET /api/admin/users — list users with pagination and summary stats
router.get(
  '/users',
  async (req: AuthRequest, res: Response): Promise<void> => {
    logger.info('Admin', 'GET /users called');
    try {
      const page = Math.max(1, Number.parseInt(req.query.page as string, 10) || 1);
      const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit as string, 10) || 20));
      const search = (req.query.search as string ?? '').trim();
      const skip = (page - 1) * limit;

      const filter: Record<string, unknown> = {};
      if (search) {
        filter.name = { $regex: search, $options: 'i' };
      }

      const [users, total] = await Promise.all([
        User.find(filter).select('-password').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        User.countDocuments(filter),
      ]);

      // Get summary stats for the current page's users
      const userIds = users.map((u) => u._id);

      const [pendingCounts, openSessionCounts] = await Promise.all([
        EditRequest.aggregate([
          { $match: { userId: { $in: userIds }, status: 'pending' } },
          { $group: { _id: '$userId', count: { $sum: 1 } } },
        ]),
        Session.aggregate([
          { $match: { userId: { $in: userIds }, status: 'open' } },
          { $group: { _id: '$userId', count: { $sum: 1 } } },
        ]),
      ]);

      const pendingMap = new Map(pendingCounts.map((p: any) => [p._id.toString(), p.count]));
      const openMap = new Map(openSessionCounts.map((o: any) => [o._id.toString(), o.count]));

      const usersWithStats = users.map((u) => ({
        ...u,
        pendingEditRequests: pendingMap.get(u._id.toString()) || 0,
        hasActiveSession: (openMap.get(u._id.toString()) || 0) > 0,
      }));

      res.json({
        users: usersWithStats,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      });
    } catch (err) {
      logger.error('Admin', 'List users error', { error: String(err) });
      res.status(500).json({ error: 'Failed to fetch users' });
    }
  }
);

// GET /api/admin/users/:id/report — get time report for a specific user
router.get(
  '/users/:id/report',
  requireParamId(),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const period = (req.query.period as string) || 'week'; // day, week, month

      const user = await User.findById(id).select('-password');
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      const now = new Date();
      let startDate: Date;

      switch (period) {
        case 'day':
          startDate = getISTDayStart(now);
          break;
        case 'month': {
          const d = new Date(now);
          d.setDate(1);
          startDate = getISTDayStart(d);
          break;
        }
        case 'week':
        default: {
          const d = new Date(now);
          const day = d.getDay();
          d.setDate(d.getDate() - ((day + 6) % 7)); // Monday
          startDate = getISTDayStart(d);
          break;
        }
      }

      const endDate = getISTDayEnd(now);

      // Daily totals
      const dailyTotals = await Session.aggregate([
        {
          $match: {
            userId: new mongoose.Types.ObjectId(id),
            status: 'closed',
            punchIn: { $gte: startDate, $lte: endDate },
          },
        },
        {
          $group: {
            _id: '$istDate',
            totalDuration: { $sum: '$duration' },
            sessionCount: { $sum: 1 },
          },
        },
        { $sort: { _id: -1 } },
      ]);

      // Overall totals
      const overallTotal = dailyTotals.reduce((sum: number, d: any) => sum + d.totalDuration, 0);
      const totalSessions = dailyTotals.reduce((sum: number, d: any) => sum + d.sessionCount, 0);

      // Pending edit requests
      const pendingEdits = await EditRequest.find({ userId: id, status: 'pending' })
        .populate('sessionId')
        .sort({ createdAt: -1 });

      res.json({
        user,
        period,
        report: {
          dailyTotals: dailyTotals.map((d: any) => ({
            date: d._id,
            totalDuration: d.totalDuration,
            sessionCount: d.sessionCount,
          })),
          overallTotalDuration: overallTotal,
          totalSessions,
          averageDailyDuration: dailyTotals.length > 0 ? Math.round(overallTotal / dailyTotals.length) : 0,
        },
        pendingEdits,
      });
    } catch (err) {
      logger.error('Admin', 'User report error', { error: String(err) });
      res.status(500).json({ error: 'Failed to generate report' });
    }
  }
);

// PATCH /api/admin/users/:id/name — update a user's name
router.patch(
  '/users/:id/name',
  requireParamId(),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { name } = req.body;

      if (!name || typeof name !== 'string' || !name.trim()) {
        res.status(400).json({ error: 'Name is required' });
        return;
      }
      const sanitizedName = sanitizeString(name);
      if (sanitizedName.length > 100) {
        res.status(400).json({ error: 'Name must be 100 characters or less' });
        return;
      }

      const user = await User.findByIdAndUpdate(
        id,
        { name: sanitizedName },
        { new: true }
      ).select('-password');

      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      logger.info('Admin', `Updated name for user ${user.email} to "${user.name}"`);
      res.json({ user, message: `User name updated to "${user.name}"` });
    } catch (err) {
      logger.error('Admin', 'Update user name error', { error: String(err) });
      res.status(500).json({ error: 'Failed to update user name' });
    }
  }
);

// PATCH /api/admin/users/:id/role — promote/demote user
router.patch(
  '/users/:id/role',
  requireParamId(),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { role } = req.body;

      if (!['user', 'admin'].includes(role)) {
        res.status(400).json({ error: 'Role must be "user" or "admin"' });
        return;
      }

      if (id === req.userId && role !== 'admin') {
        res.status(400).json({ error: 'Cannot demote yourself' });
        return;
      }

      const user = await User.findByIdAndUpdate(
        id,
        { role },
        { new: true }
      ).select('-password');

      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      res.json({ user, message: `User role updated to ${role}` });
    } catch (err) {
      logger.error('Admin', 'Update role error', { error: String(err) });
      res.status(500).json({ error: 'Failed to update user role' });
    }
  }
);

// PATCH /api/admin/users/:id/status — activate/deactivate user
router.patch(
  '/users/:id/status',
  requireParamId(),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { isActive } = req.body;

      if (typeof isActive !== 'boolean') {
        res.status(400).json({ error: 'isActive must be a boolean' });
        return;
      }

      // Prevent self-deactivation
      if (id === req.userId && !isActive) {
        res.status(400).json({ error: 'Cannot deactivate yourself' });
        return;
      }

      const user = await User.findByIdAndUpdate(
        id,
        { isActive },
        { new: true }
      ).select('-password');

      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      res.json({ user, message: `User ${isActive ? 'activated' : 'deactivated'}` });
    } catch (err) {
      logger.error('Admin', 'Toggle status error', { error: String(err) });
      res.status(500).json({ error: 'Failed to update user status' });
    }
  }
);

// DELETE /api/admin/users/:id — delete user and their data
router.delete(
  '/users/:id',
  requireParamId(),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { id } = req.params;

      // Prevent self-deletion
      if (id === req.userId) {
        res.status(400).json({ error: 'Cannot delete yourself' });
        return;
      }

      const user = await User.findById(id);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      // Delete user's sessions, edit requests, then the user
      await Promise.all([
        Session.deleteMany({ userId: id }),
        EditRequest.deleteMany({ userId: id }),
        User.findByIdAndDelete(id),
      ]);

      res.json({ message: `User ${user.email} and all related data deleted` });
    } catch (err) {
      logger.error('Admin', 'Delete user error', { error: String(err) });
      res.status(500).json({ error: 'Failed to delete user' });
    }
  }
);

// GET /api/admin/overview — overall stats for the admin dashboard
router.get(
  '/overview',
  async (_req: AuthRequest, res: Response): Promise<void> => {
    logger.info('Admin', 'GET /overview called');
    try {
      const [totalUsers, activeUsers, pendingApprovals, pendingRequests, activeSessions] = await Promise.all([
        User.countDocuments(),
        User.countDocuments({ isActive: true, isApproved: true }),
        User.countDocuments({ isApproved: false }),
        EditRequest.countDocuments({ status: 'pending' }),
        Session.countDocuments({ status: 'open' }),
      ]);

      res.json({
        totalUsers,
        activeUsers,
        inactiveUsers: totalUsers - activeUsers,
        pendingApprovals,
        pendingRequests,
        activeSessions,
      });
    } catch (err) {
      logger.error('Admin', 'Admin overview error', { error: String(err) });
      res.status(500).json({ error: 'Failed to fetch overview' });
    }
  }
);

// POST /api/admin/users — admin creates a new user (auto-approved)
router.post(
  '/users',
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { email, password, name, role } = req.body;

      if (!email || !password || !name) {
        res.status(400).json({ error: 'Email, password, and name are required' });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters' });
        return;
      }

      const emailDigest = hashEmail(email);
      const existing = await User.findOne({ emailHash: emailDigest });
      if (existing) {
        res.status(409).json({ error: 'Email already registered' });
        return;
      }

      const user = new User({
        email,
        password,
        name: sanitizeString(name),
        role: role === 'admin' ? 'admin' : 'user',
        isApproved: true,
        isActive: true,
      });
      await user.save();

      logger.info('Admin', `Admin created user: ${user.email}`);
      res.status(201).json({ user, message: `User ${user.email} created successfully` });
    } catch (err) {
      logger.error('Admin', 'Create user error', { error: String(err) });
      res.status(500).json({ error: 'Failed to create user' });
    }
  }
);

// PATCH /api/admin/users/:id/approve — approve or reject a pending user
router.patch(
  '/users/:id/approve',
  requireParamId(),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { approved } = req.body;

      if (typeof approved !== 'boolean') {
        res.status(400).json({ error: 'approved must be a boolean' });
        return;
      }

      if (!approved) {
        // Reject = delete the pending user
        const user = await User.findById(id);
        if (!user) {
          res.status(404).json({ error: 'User not found' });
          return;
        }
        await User.findByIdAndDelete(id);
        logger.info('Admin', `Rejected and deleted pending user: ${user.email}`);
        res.json({ message: `User ${user.email} has been rejected and removed` });
        return;
      }

      const user = await User.findByIdAndUpdate(
        id,
        { isApproved: true },
        { new: true }
      ).select('-password');

      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      logger.info('Admin', `Approved user: ${user.email}`);
      res.json({ user, message: `User ${user.email} has been approved` });
    } catch (err) {
      logger.error('Admin', 'Approve user error', { error: String(err) });
      res.status(500).json({ error: 'Failed to approve user' });
    }
  }
);

export { router as adminRouter };
