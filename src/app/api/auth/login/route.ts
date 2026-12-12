import { NextRequest } from "next/server";
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/crypto";
import { loginSchema } from "@/lib/validations";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  AppError,
  getClientIp,
  handleApiError,
  jsonOk,
  verifySameOrigin,
} from "@/lib/http";
import { createSession, setSessionCookie } from "@/services/auth.service";
import { recordAuditLog } from "@/services/audit.service";

export async function POST(req: NextRequest) {
  try {
    verifySameOrigin(req);
    const ip = getClientIp(req);
    const rl = checkRateLimit(`login:${ip}`, 20, 15 * 60 * 1000);
    if (!rl.allowed) {
      throw new AppError(
        `Too many login attempts. Try again in ${rl.retryAfterSeconds}s.`,
        429,
        "RATE_LIMITED"
      );
    }

    const body = await req.json();
    const portal = body?.portal === "ADMIN" ? "ADMIN" : "STUDENT";
    const parsed = loginSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { email: parsed.email },
      include: {
        branch: { select: { id: true, name: true, code: true } },
        semester: { select: { id: true, name: true, number: true, year: true } },
      },
    });

    if (!user) {
      throw new AppError("Invalid email or password.", 401, "INVALID_CREDENTIALS");
    }

    const validPassword = await verifyPassword(parsed.password, user.passwordHash);
    if (!validPassword) {
      throw new AppError("Invalid email or password.", 401, "INVALID_CREDENTIALS");
    }

    if (user.isBlocked) {
      throw new AppError(
        user.blockedReason
          ? `Account suspended: ${user.blockedReason}`
          : "Your account has been suspended. Please contact administrator.",
        403,
        "ACCOUNT_BLOCKED"
      );
    }

    if (portal === "ADMIN" && user.role !== UserRole.ADMIN) {
      throw new AppError(
        "Access denied. This portal is restricted to administrators.",
        403,
        "ADMIN_PORTAL_REQUIRED"
      );
    }

    if (portal === "STUDENT" && user.role === UserRole.ADMIN) {
      throw new AppError(
        "Administrators must sign in through the Admin Login portal.",
        403,
        "USE_ADMIN_LOGIN"
      );
    }

    const { rawToken, expiresAt } = await createSession({
      userId: user.id,
      rememberMe: parsed.rememberMe,
      userAgent: req.headers.get("user-agent"),
      ipAddress: ip,
    });

    await setSessionCookie(rawToken, expiresAt);

    await recordAuditLog({
      actorId: user.id,
      targetUserId: user.id,
      action: user.role === UserRole.ADMIN ? "ADMIN_LOGIN" : "STUDENT_LOGIN",
      entityType: "Session",
      ipAddress: ip,
    });

    return jsonOk({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        collegeName: user.collegeName,
        rollNumber: user.rollNumber,
        branchId: user.branchId,
        semesterId: user.semesterId,
        basicAccess: user.basicAccess,
        basicAccessExpiresAt: user.basicAccessExpiresAt,
        aiPremium: user.aiPremium,
        branch: user.branch,
        semester: user.semester,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
