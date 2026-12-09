import { describe, it, expect, mock } from 'bun:test';
import type { Request, Response, NextFunction } from 'express';
import { createRequireDb } from './middleware';

function makeMockRes() {
  const res = {} as unknown as Response;
  (res as unknown as Record<string, unknown>).json = mock(() => res);
  (res as unknown as Record<string, unknown>).status = mock(() => res);
  return res as Response & {
    json: ReturnType<typeof mock>;
    status: ReturnType<typeof mock>;
  };
}

const mockReq = {} as Request;

describe('requireDb middleware', () => {
  it('returns 503 when DB is not connected (readyState 0)', () => {
    const requireDb = createRequireDb(() => 0);
    const res = makeMockRes();
    const next = mock(() => {});
    requireDb(mockReq, res, next as unknown as NextFunction);

    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith({ error: 'Database unavailable' });
    expect(next).not.toHaveBeenCalled();
  });

  it('calls next() when DB is connected (readyState 1)', () => {
    const requireDb = createRequireDb(() => 1);
    const res = makeMockRes();
    const next = mock(() => {});
    requireDb(mockReq, res, next as unknown as NextFunction);

    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });

  it('returns 503 when DB is connecting (readyState 2)', () => {
    const requireDb = createRequireDb(() => 2);
    const res = makeMockRes();
    const next = mock(() => {});
    requireDb(mockReq, res, next as unknown as NextFunction);

    expect(res.status).toHaveBeenCalledWith(503);
    expect(next).not.toHaveBeenCalled();
  });

  it('reads the state on every request, not once at creation', () => {
    let state = 0;
    const requireDb = createRequireDb(() => state);

    const first = makeMockRes();
    const firstNext = mock(() => {});
    requireDb(mockReq, first, firstNext as unknown as NextFunction);
    expect(first.status).toHaveBeenCalledWith(503);

    state = 1;
    const second = makeMockRes();
    const secondNext = mock(() => {});
    requireDb(mockReq, second, secondNext as unknown as NextFunction);
    expect(secondNext).toHaveBeenCalled();
  });

  it('exports a default middleware wired to mongoose', async () => {
    const { requireDb } = await import('./middleware');
    expect(typeof requireDb).toBe('function');
  });
});
