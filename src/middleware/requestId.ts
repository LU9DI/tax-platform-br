import type { Request, Response, NextFunction } from "express";
import { randomUUID } from "node:crypto";

/**
 * Client-supplied request IDs are reflected in the response header and in
 * error logs, so only a conservative charset is accepted; anything else
 * (control characters, whitespace, oversized values) is replaced.
 */
const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{1,128}$/;

export function sanitizeRequestId(value: string | undefined): string {
  return value && REQUEST_ID_PATTERN.test(value) ? value : randomUUID();
}

export function requestId(req: Request, res: Response, next: NextFunction) {
  const id = sanitizeRequestId(req.header("x-request-id"));
  (req as any).requestId = id;
  res.setHeader("X-Request-Id", id);
  next();
}
