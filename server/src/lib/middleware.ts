import type { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';

/** Reads the current Mongoose connection state (1 = connected). */
export type ReadConnectionState = () => number;

/**
 * The connection state is injected rather than read from the mongoose module
 * directly, so tests can supply a stub without patching the module registry.
 * A `mock.module` override is global to the test process and outlives the file
 * that registers it, which previously let a mongoose stub from this file's
 * tests leak into `lib/db.test.ts` whenever the runner evaluated this file
 * first.
 */
export function createRequireDb(
  readConnectionState: ReadConnectionState,
): (req: Request, res: Response, next: NextFunction) => void {
  return function requireDb(_req: Request, res: Response, next: NextFunction): void {
    if (readConnectionState() !== 1) {
      res.status(503).json({ error: 'Database unavailable' });
      return;
    }
    next();
  };
}

export const requireDb = createRequireDb(() => mongoose.connection.readyState);
