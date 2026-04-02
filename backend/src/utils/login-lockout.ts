import { logger } from './logger';

interface LoginAttempt {
  count: number;
  firstAttempt: number;
  lockedUntil: number | null;
}

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;  // 15 minutes
const LOCKOUT_MS = 30 * 60 * 1000; // 30 minutes lockout
const store = new Map<string, LoginAttempt>();

// Clean up expired entries periodically (unref so it doesn't keep process alive)
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of store) {
    if (entry.lockedUntil && now > entry.lockedUntil) {
      store.delete(key);
    } else if (now - entry.firstAttempt > WINDOW_MS) {
      store.delete(key);
    }
  }
}, 60 * 1000); // every minute
cleanupTimer.unref();

export function checkLoginLockout(identifier: string): { locked: boolean; retryAfterMs?: number } {
  const entry = store.get(identifier);
  if (!entry) return { locked: false };

  if (entry.lockedUntil) {
    const now = Date.now();
    if (now < entry.lockedUntil) {
      return { locked: true, retryAfterMs: entry.lockedUntil - now };
    }
    // Lockout expired
    store.delete(identifier);
    return { locked: false };
  }

  return { locked: false };
}

export function recordFailedLogin(identifier: string): void {
  const now = Date.now();
  const entry = store.get(identifier);

  if (!entry || now - entry.firstAttempt > WINDOW_MS) {
    store.set(identifier, { count: 1, firstAttempt: now, lockedUntil: null });
    return;
  }

  entry.count += 1;

  if (entry.count >= MAX_ATTEMPTS) {
    entry.lockedUntil = now + LOCKOUT_MS;
    logger.warn('LoginLockout', `Account locked for identifier: ${identifier.substring(0, 8)}*** after ${entry.count} failed attempts`);
  }
}

export function clearLoginAttempts(identifier: string): void {
  store.delete(identifier);
}
