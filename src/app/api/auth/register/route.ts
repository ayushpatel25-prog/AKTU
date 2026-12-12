import { NextRequest } from "next/server";
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/crypto";
import { registerSchema } from "@/lib/validations";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  AppError,
  getClientIp,
  handleApiError,
  jsonOk,
  verifySameOrigin,
} from "@/lib/http";
import { createSession, setSessionCookie } from "@/services/auth.service";
import { createNotification, recordAuditLog } from "@/services/audit.service";

export async function POST(req: NextRequest) {
  try {
    verifySameOrigin(req);
    const ip = getClientIp(req);
    const rl = checkRateLimit(`register:${ip}`, 10, 15 * 60 * 1000);
    if (!rl.allowed) {
      throw new AppError(
        `Too many registration attempts. Try again in ${rl.retryAfterSeconds}s.`,
        429,
        "RATE_LIMITED"
      );
    }

    const body = await req.json();
    const parsed = registerSchema.parse(body);

    const existing = await prisma.user.findUnique({
      where: { email: parsed.email },
      select: { id: true },
    });
    if (existing) {
      throw new AppError("An account with this email already exists.", 409, "EMAIL_EXISTS");
    }

    const [branch, semester] = await Promise.all([
      prisma.branch.findUnique({ where: { id: parsed.branchId } }),
      prisma.semester.findUnique({ where: { id: parsed.semesterId } }),
    ]);

    if (!branch) throw new AppError("Selected branch is invalid.", 400, "INVALID_BRANCH");
    if (!semester) throw new AppError("Selected semester is invalid.", 400, "INVALID_SEMESTER");

    const passwordHash = await hashPassword(parsed.password);

    // Strictly enforce STUDENT role and false privilege flags regardless of request body
    const user = await prisma.user.create({
      data: {
        name: parsed.name,
        email: parsed.email,
        passwordHash,
        role: UserRole.STUDENT,
        collegeName: parsed.collegeName,
        rollNumber: parsed.rollNumber || null,
        branchId: parsed.branchId,
        semesterId: parsed.semesterId,
        basicAccess: false,
        aiPremium: false,
        isBlocked: false,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        collegeName: true,
        rollNumber: true,
        branchId: true,
        semesterId: true,
        basicAccess: true,
        aiPremium: true,
      },
    });

    await createNotification({
      userId: user.id,
      title: "Welcome to AKTU Study Hub",
      message:
        "Your student account is ready! You have 4 free AI summaries. Activate Basic Access (₹20) to unlock all AKTU Notes & PYQs.",
      type: "INFO",
      link: "/dashboard/requests",
    });

    await recordAuditLog({
      actorId: user.id,
      targetUserId: user.id,
      action: "STUDENT_REGISTERED",
      entityType: "User",
      entityId: user.id,
      ipAddress: ip,
    });

    const { rawToken, expiresAt } = await createSession({
      userId: user.id,
      rememberMe: false,
      userAgent: req.headers.get("user-agent"),
      ipAddress: ip,
    });
    await setSessionCookie(rawToken, expiresAt);

    return jsonOk({ user }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
