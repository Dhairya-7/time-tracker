// Test environment setup — set env vars before any imports
process.env.JWT_SECRET = 'test-jwt-secret-for-unit-tests';
process.env.EMAIL_ENCRYPTION_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'error'; // suppress log noise in tests
