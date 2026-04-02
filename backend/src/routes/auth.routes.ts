import { Router, Response } from 'express';
import jwt from 'jsonwebtoken';
import { User } from '../models/user.model';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { hashEmail } from '../utils/encryption';
import { logger } from '../utils/logger';
import { checkLoginLockout, recordFailedLogin, clearLoginAttempts } from '../utils/login-lockout';
import {
  validate,
  requireEmail,
  requirePassword,
  requireName,
  requireNonEmptyPassword,
  sanitizeString,
} from '../middleware/validation.middleware';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error('FATAL: JWT_SECRET environment variable is not set.');
}
const JWT_SECRET_VALUE: string = JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

function generateToken(userId: string, role: string): string {
  return jwt.sign({ userId, role }, JWT_SECRET_VALUE, {
    expiresIn: JWT_EXPIRES_IN,
  } as jwt.SignOptions);
}

// POST /api/auth/register
router.post(
  '/register',
  validate(requireEmail, requirePassword, requireName),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { email, password, name } = req.body;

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
        isApproved: false,
      });
      await user.save();

      res.status(201).json({
        message: 'Registration successful. Your account is pending admin approval.',
        user: { id: user._id, email: user.email, name: user.name, role: user.role, isActive: user.isActive, isApproved: user.isApproved },
      });
    } catch (err) {
      logger.error('Auth', 'Register error', { error: String(err) });
      res.status(500).json({ error: 'Registration failed' });
    }
  }
);

// POST /api/auth/login
router.post(
  '/login',
  validate(requireEmail, requireNonEmptyPassword),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { email, password } = req.body;

      const emailDigest = hashEmail(email);

      // Check lockout before attempting
      const lockout = checkLoginLockout(emailDigest);
      if (lockout.locked) {
        const retryMin = Math.ceil((lockout.retryAfterMs || 0) / 60000);
        res.status(429).json({ error: `Account temporarily locked. Try again in ${retryMin} minute(s).` });
        return;
      }

      const user = await User.findOne({ emailHash: emailDigest }).select(
        '+password'
      );
      if (!user) {
        recordFailedLogin(emailDigest);
        res.status(401).json({ error: 'Invalid credentials' });
        return;
      }

      if (!user.isActive) {
        res.status(403).json({ error: 'Account is deactivated. Contact admin.' });
        return;
      }

      if (!user.isApproved) {
        res.status(403).json({ error: 'Account is pending admin approval.' });
        return;
      }

      const isMatch = await user.comparePassword(password);
      if (!isMatch) {
        recordFailedLogin(emailDigest);
        res.status(401).json({ error: 'Invalid credentials' });
        return;
      }

      // Successful login — clear any failed attempts
      clearLoginAttempts(emailDigest);

      const token = generateToken(user._id.toString(), user.role);
      res.json({
        token,
        user: { id: user._id, email: user.email, name: user.name, role: user.role, isActive: user.isActive, isApproved: user.isApproved },
      });
    } catch (err) {
      logger.error('Auth', 'Login error', { error: String(err) });
      res.status(500).json({ error: 'Login failed' });
    }
  }
);

// PATCH /api/auth/profile — update own name
router.patch(
  '/profile',
  authenticate,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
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
        req.userId,
        { name: sanitizedName },
        { new: true }
      ).select('-password');

      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      res.json({
        user: { id: user._id, email: user.email, name: user.name, role: user.role, isActive: user.isActive, isApproved: user.isApproved },
        message: 'Name updated successfully',
      });
    } catch (err) {
      logger.error('Auth', 'Update profile error', { error: String(err) });
      res.status(500).json({ error: 'Failed to update profile' });
    }
  }
);

// GET /api/auth/me
router.get(
  '/me',
  authenticate,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const user = await User.findById(req.userId);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }
      res.json({
        user: { id: user._id, email: user.email, name: user.name, role: user.role, isActive: user.isActive, isApproved: user.isApproved },
      });
    } catch (err) {
      logger.error('Auth', 'Me error', { error: String(err) });
      res.status(500).json({ error: 'Failed to fetch user' });
    }
  }
);

export { router as authRouter };
