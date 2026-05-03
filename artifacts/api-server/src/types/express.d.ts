/**
 * Express Request augmentation.
 *
 * `req.userId` is set by the auth middleware (when implemented) and read by
 * the error/Sentry middleware to tag exceptions with the responsible user.
 * It is intentionally typed as optional — most public routes never set it,
 * and the error middleware tolerates `undefined`.
 */
declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export {};
