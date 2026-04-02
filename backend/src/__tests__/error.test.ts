import { AppError } from '../middleware/error.middleware';

describe('AppError', () => {
  it('should create an error with status code and message', () => {
    const err = new AppError(404, 'Not found');
    expect(err.statusCode).toBe(404);
    expect(err.message).toBe('Not found');
    expect(err.isOperational).toBe(true);
    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(AppError);
  });

  it('should support non-operational errors', () => {
    const err = new AppError(500, 'DB crashed', false);
    expect(err.isOperational).toBe(false);
  });
});
