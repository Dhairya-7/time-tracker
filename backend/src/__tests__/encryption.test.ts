import { encrypt, decrypt, hashEmail } from '../utils/encryption';

describe('Encryption Utils', () => {
  const testEmail = 'test@example.com';

  describe('encrypt / decrypt', () => {
    it('should encrypt and decrypt a string correctly', () => {
      const encrypted = encrypt(testEmail);
      const decrypted = decrypt(encrypted);
      expect(decrypted).toBe(testEmail);
    });

    it('should produce different ciphertexts for the same input (random IV)', () => {
      const enc1 = encrypt(testEmail);
      const enc2 = encrypt(testEmail);
      expect(enc1).not.toBe(enc2);
    });

    it('should produce format iv:authTag:ciphertext', () => {
      const encrypted = encrypt(testEmail);
      const parts = encrypted.split(':');
      expect(parts).toHaveLength(3);
      // IV = 16 bytes = 32 hex chars
      expect(parts[0]).toHaveLength(32);
      // Auth tag = 16 bytes = 32 hex chars
      expect(parts[1]).toHaveLength(32);
      // Ciphertext should be non-empty hex
      expect(parts[2].length).toBeGreaterThan(0);
    });

    it('should throw on invalid encrypted data format', () => {
      expect(() => decrypt('invalid')).toThrow('Invalid encrypted data format');
    });

    it('should handle empty string', () => {
      const encrypted = encrypt('');
      const decrypted = decrypt(encrypted);
      expect(decrypted).toBe('');
    });

    it('should handle special characters', () => {
      const special = 'user+tag@example.com';
      const encrypted = encrypt(special);
      expect(decrypt(encrypted)).toBe(special);
    });
  });

  describe('hashEmail', () => {
    it('should produce a deterministic hash', () => {
      const hash1 = hashEmail(testEmail);
      const hash2 = hashEmail(testEmail);
      expect(hash1).toBe(hash2);
    });

    it('should normalize email (lowercase + trim)', () => {
      const hash1 = hashEmail('TEST@Example.COM');
      const hash2 = hashEmail('test@example.com');
      expect(hash1).toBe(hash2);
    });

    it('should produce different hashes for different emails', () => {
      const hash1 = hashEmail('a@test.com');
      const hash2 = hashEmail('b@test.com');
      expect(hash1).not.toBe(hash2);
    });

    it('should return a 64-char hex string (SHA-256)', () => {
      const hash = hashEmail(testEmail);
      expect(hash).toMatch(/^[0-9a-f]{64}$/);
    });
  });
});
