import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

export class AppError extends Error {
  statusCode: number;
  code: string;
  details?: unknown;

  constructor(message: string, statusCode = 400, code = "BAD_REQUEST", details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json({ success: true, data }, { status });
}

export function jsonError(
  message: string,
  status = 400,
  code = "ERROR",
  details?: unknown
) {
  return NextResponse.json(
    {
      success: false,
      error: { message, code, ...(details !== undefined ? { details } : {}) },
    },
    { status }
  );
}

export function handleApiError(err: unknown) {
  if (err instanceof AppError) {
    return jsonError(err.message, err.statusCode, err.code, err.details);
  }
  if (err instanceof ZodError) {
    return jsonError(
      err.issues[0]?.message || "Validation failed",
      400,
      "VALIDATION_ERROR",
      err.issues.map((i) => ({ path: i.path.join("."), message: i.message }))
    );
  }
  console.error("[API_ERROR]", err);
  return jsonError("An unexpected server error occurred", 500, "INTERNAL_SERVER_ERROR");
}

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return req.headers.get("x-real-ip") || "unknown";
}

/**
 * Verifies same-origin for browser state-changing requests (CSRF defense-in-depth alongside SameSite=Lax).
 */
export function verifySameOrigin(req: NextRequest): void {
  const origin = req.headers.get("origin");
  if (!origin) return; // Non-browser clients / curl / webhooks without Origin header
  const host = req.headers.get("host");
  if (!host) return;
  try {
    const originUrl = new URL(origin);
    if (originUrl.host !== host) {
      throw new AppError("Invalid request origin", 403, "CSRF_ORIGIN_MISMATCH");
    }
  } catch (e) {
    if (e instanceof AppError) throw e;
    throw new AppError("Invalid origin header", 403, "CSRF_INVALID_ORIGIN");
  }
}

export function parsePagination(searchParams: URLSearchParams) {
  const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
  const limit = Math.min(
    100,
    Math.max(1, Number.parseInt(searchParams.get("limit") || "20", 10) || 20)
  );
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}
