import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { generateOpaqueToken, sha256 } from "@/lib/crypto";
import { AppError } from "@/lib/http";

export const SESSION_COOKIE_NAME = "aktu_study_hub_session";
const SHORT_SESSION_HOURS = 24;
const REMEMBER_ME_DAYS = 30;

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  collegeName: string | null;
  rollNumber: string | null;
  branchId: string | null;
  semesterId: string | null;
  basicAccess: boolean;
  basicAccessExpiresAt: Date | null;
  aiPremium: boolean;
  isBlocked: boolean;
  blockedReason: string | null;
  branch?: { id: string; name: string; code: string } | null;
  semester?: { id: string; name: string; number: number; year: number } | null;
}

export async function createSession(params: {
  userId: string;
  rememberMe?: boolean;
  userAgent?: string | null;
  ipAddress?: string | null;
}) {
  const rawToken = generateOpaqueToken(32);
  const tokenHash = sha256(rawToken);
  const expiresAt = new Date();
  if (params.rememberMe) {
    expiresAt.setDate(expiresAt.getDate() + REMEMBER_ME_DAYS);
  } else {
    expiresAt.setHours(expiresAt.getHours() + SHORT_SESSION_HOURS);
  }

  await prisma.session.create({
    data: {
      userId: params.userId,
      tokenHash,
      rememberMe: Boolean(params.rememberMe),
      userAgent: params.userAgent ?? null,
      ipAddress: params.ipAddress ?? null,
      expiresAt,
    },
  });

  return { rawToken, expiresAt };
}

export async function setSessionCookie(rawToken: string, expiresAt: Date) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function revokeSessionToken(rawToken: string | undefined) {
  if (!rawToken) return;
  const tokenHash = sha256(rawToken);
  await prisma.session.deleteMany({ where: { tokenHash } });
}

export async function getSessionUser(req?: NextRequest): Promise<AuthenticatedUser | null> {
  let rawToken: string | undefined;
  if (req) {
    rawToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  } else {
    const cookieStore = await cookies();
    rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  }

  if (!rawToken) return null;

  const tokenHash = sha256(rawToken);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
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
          basicAccessExpiresAt: true,
          aiPremium: true,
          isBlocked: true,
          blockedReason: true,
          branch: { select: { id: true, name: true, code: true } },
          semester: { select: { id: true, name: true, number: true, year: true } },
        },
      },
    },
  });

  if (!session) return null;

  if (session.expiresAt.getTime() <= Date.now()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  return session.user;
}

export function hasEffectiveBasicAccess(user: Pick<AuthenticatedUser, "basicAccess" | "basicAccessExpiresAt" | "role">): boolean {
  if (user.role === UserRole.ADMIN) return true;
  if (!user.basicAccess) return false;
  if (user.basicAccessExpiresAt && user.basicAccessExpiresAt.getTime() <= Date.now()) {
    return false;
  }
  return true;
}

export async function requireAuthenticatedUser(req?: NextRequest): Promise<AuthenticatedUser> {
  const user = await getSessionUser(req);
  if (!user) {
    throw new AppError("Authentication required. Please log in.", 401, "UNAUTHORIZED");
  }
  if (user.isBlocked) {
    throw new AppError(
      user.blockedReason
        ? `Your account has been suspended: ${user.blockedReason}`
        : "Your account has been suspended. Please contact support.",
      403,
      "ACCOUNT_BLOCKED"
    );
  }
  return user;
}

export async function requireAdmin(req?: NextRequest): Promise<AuthenticatedUser> {
  const user = await requireAuthenticatedUser(req);
  if (user.role !== UserRole.ADMIN) {
    throw new AppError("Forbidden: Admin privileges required.", 403, "FORBIDDEN_ADMIN_ONLY");
  }
  return user;
}

export async function requireStudent(req?: NextRequest): Promise<AuthenticatedUser> {
  const user = await requireAuthenticatedUser(req);
  if (user.role !== UserRole.STUDENT) {
    throw new AppError("Student account required for this action.", 403, "FORBIDDEN_STUDENT_ONLY");
  }
  return user;
}

/**
 * Resolves an existing authenticated student session, or transparently creates a
 * lightweight student account + HTTP-only session cookie so students never need to register/login.
 */
export async function getOrCreateStudentSession(
  req: NextRequest,
  preferredName?: string
): Promise<AuthenticatedUser> {
  const existing = await getSessionUser(req);
  if (existing) {
    if (existing.isBlocked) {
      throw new AppError(
        existing.blockedReason
          ? `Your account has been suspended: ${existing.blockedReason}`
          : "Your account has been suspended. Please contact support.",
        403,
        "ACCOUNT_BLOCKED"
      );
    }
    if (preferredName && preferredName.trim().length >= 2 && existing.role === UserRole.STUDENT) {
      await prisma.user.update({
        where: { id: existing.id },
        data: { name: preferredName.trim() },
      });
      existing.name = preferredName.trim();
    }
    return existing;
  }

  const cleanName = preferredName?.trim() || "AKTU Student";
  const suffix = generateOpaqueToken(6);
  const user = await prisma.user.create({
    data: {
      name: cleanName,
      email: `student_${suffix}@guest.aktustudyhub.local`,
      passwordHash: "guest-no-login",
      role: UserRole.STUDENT,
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
      basicAccessExpiresAt: true,
      aiPremium: true,
      isBlocked: true,
      blockedReason: true,
      branch: { select: { id: true, name: true, code: true } },
      semester: { select: { id: true, name: true, number: true, year: true } },
    },
  });

  const { rawToken, expiresAt } = await createSession({
    userId: user.id,
    rememberMe: true,
    userAgent: req.headers.get("user-agent"),
    ipAddress: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null,
  });
  await setSessionCookie(rawToken, expiresAt);

  return user;
}
