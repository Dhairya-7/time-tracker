import { Request } from 'express';

// Import after setup.ts sets env vars
import { sanitizeString } from '../middleware/validation.middleware';

// Helper to create a mock request
function mockReq(body: Record<string, unknown>): Request {
  return { body } as Request;
}

describe('Validation Middleware', () => {
  // We test the validators that are plain functions
  // (the middleware wrappers are tested via integration tests)

  describe('sanitizeString', () => {
    it('should strip HTML tags', () => {
      expect(sanitizeString('<script>alert("xss")</script>Hello'))
        .toBe('alert("xss")Hello');
    });

    it('should strip nested HTML tags', () => {
      expect(sanitizeString('<div><b>bold</b></div>'))
        .toBe('bold');
    });

    it('should trim whitespace', () => {
      expect(sanitizeString('  hello  ')).toBe('hello');
    });

    it('should return empty string for empty input', () => {
      expect(sanitizeString('')).toBe('');
    });

    it('should leave normal text unchanged', () => {
      expect(sanitizeString('John Doe')).toBe('John Doe');
    });

    it('should handle angle brackets in normal text', () => {
      expect(sanitizeString('5 > 3 and 2 < 4')).toBe('5 > 3 and 2 < 4');
    });
  });

  describe('requireEmail', () => {
    // Import dynamically to ensure env is set
    let requireEmail: (req: Request) => string | null;

    beforeAll(async () => {
      const mod = await import('../middleware/validation.middleware');
      requireEmail = mod.requireEmail;
    });

    it('should return null for valid email', () => {
      expect(requireEmail(mockReq({ email: 'test@example.com' }))).toBeNull();
    });

    it('should reject missing email', () => {
      expect(requireEmail(mockReq({}))).toBeTruthy();
    });

    it('should reject invalid email format', () => {
      expect(requireEmail(mockReq({ email: 'notanemail' }))).toBeTruthy();
    });

    it('should reject email without domain', () => {
      expect(requireEmail(mockReq({ email: 'test@' }))).toBeTruthy();
    });
  });

  describe('requirePassword', () => {
    let requirePassword: (req: Request) => string | null;

    beforeAll(async () => {
      const mod = await import('../middleware/validation.middleware');
      requirePassword = mod.requirePassword;
    });

    it('should return null for strong password', () => {
      expect(requirePassword(mockReq({ password: 'StrongP@ss1' }))).toBeNull();
    });

    it('should reject short password', () => {
      const result = requirePassword(mockReq({ password: 'Sh@1' }));
      expect(result).toContain('at least');
    });

    it('should reject password without uppercase', () => {
      const result = requirePassword(mockReq({ password: 'weakpass@1' }));
      expect(result).toContain('uppercase');
    });

    it('should reject password without special character', () => {
      const result = requirePassword(mockReq({ password: 'StrongPass1' }));
      expect(result).toContain('special');
    });

    it('should reject password without number', () => {
      const result = requirePassword(mockReq({ password: 'StrongP@ss' }));
      expect(result).toContain('uppercase');
    });
  });

  describe('requireName', () => {
    let requireName: (req: Request) => string | null;

    beforeAll(async () => {
      const mod = await import('../middleware/validation.middleware');
      requireName = mod.requireName;
    });

    it('should return null for valid name', () => {
      expect(requireName(mockReq({ name: 'John' }))).toBeNull();
    });

    it('should reject empty name', () => {
      expect(requireName(mockReq({ name: '  ' }))).toBeTruthy();
    });

    it('should reject missing name', () => {
      expect(requireName(mockReq({}))).toBeTruthy();
    });
  });
});
