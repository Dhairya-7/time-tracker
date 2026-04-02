import { checkLoginLockout, recordFailedLogin, clearLoginAttempts } from '../utils/login-lockout';

describe('Login Lockout', () => {
  const testId = 'test-lockout-id';

  beforeEach(() => {
    // Clear any existing lockout state
    clearLoginAttempts(testId);
  });

  it('should not be locked initially', () => {
    const result = checkLoginLockout(testId);
    expect(result.locked).toBe(false);
  });

  it('should not lock after fewer than 5 failures', () => {
    for (let i = 0; i < 4; i++) {
      recordFailedLogin(testId);
    }
    const result = checkLoginLockout(testId);
    expect(result.locked).toBe(false);
  });

  it('should lock after 5 failed attempts', () => {
    for (let i = 0; i < 5; i++) {
      recordFailedLogin(testId);
    }
    const result = checkLoginLockout(testId);
    expect(result.locked).toBe(true);
    expect(result.retryAfterMs).toBeGreaterThan(0);
  });

  it('should clear lockout after successful login', () => {
    for (let i = 0; i < 5; i++) {
      recordFailedLogin(testId);
    }
    expect(checkLoginLockout(testId).locked).toBe(true);

    clearLoginAttempts(testId);
    expect(checkLoginLockout(testId).locked).toBe(false);
  });

  it('should track different identifiers independently', () => {
    const idA = 'user-a';
    const idB = 'user-b';

    for (let i = 0; i < 5; i++) {
      recordFailedLogin(idA);
    }
    expect(checkLoginLockout(idA).locked).toBe(true);
    expect(checkLoginLockout(idB).locked).toBe(false);

    clearLoginAttempts(idA);
    clearLoginAttempts(idB);
  });
});
