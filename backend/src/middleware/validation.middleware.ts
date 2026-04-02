import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';

type Validator = (req: Request) => string | null;

export function validate(...validators: Validator[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    for (const validator of validators) {
      const error = validator(req);
      if (error) {
        res.status(400).json({ error });
        return;
      }
    }
    next();
  };
}

const EMAIL_RE = /^\S+@\S+\.\S+$/;

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,}$/;

export const requireEmail: Validator = (req) =>
  EMAIL_RE.test(req.body?.email) ? null : 'Valid email is required';

export const requirePassword: Validator = (req) => {
  const pw = req.body?.password;
  if (typeof pw !== 'string' || pw.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters`;
  }
  if (!PASSWORD_RE.test(pw)) {
    return 'Password must contain uppercase, lowercase, number, and special character';
  }
  return null;
};

export const requireName: Validator = (req) =>
  typeof req.body?.name === 'string' && req.body.name.trim().length > 0
    ? null
    : 'Name is required';

export const requireNonEmptyPassword: Validator = (req) =>
  typeof req.body?.password === 'string' && req.body.password.length > 0
    ? null
    : 'Password is required';

// Validate that a route param is a valid MongoDB ObjectId
export function requireParamId(paramName = 'id') {
  return (req: Request, res: Response, next: NextFunction): void => {
    const value = req.params[paramName];
    if (!value || !mongoose.Types.ObjectId.isValid(value)) {
      res.status(400).json({ error: `Invalid ${paramName} format` });
      return;
    }
    next();
  };
}

// Strip HTML tags from a string to prevent stored XSS
export function sanitizeString(str: string): string {
  return str.replace(/<[^>]*>/g, '').trim();
}
