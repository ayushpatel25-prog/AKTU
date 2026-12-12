import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/crypto";
import { changePasswordSchema, updateProfileSchema } from "@/lib/validations";
import { AppError, handleApiError, jsonOk, verifySameOrigin } from "@/lib/http";
import { hasEffectiveBasicAccess, getSessionUser, requireAuthenticatedUser } from "@/services/auth.service";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return jsonOk({
        user: {
          id: "guest",
          name: "AKTU Student",
          email: "",
          role: "STUDENT",
          basicAccess: false,
          aiPremium: false,
          effectiveBasicAccess: false,
        },
      });
    }
    if (user.isBlocked) {
      throw new AppError("Account suspended", 403, "ACCOUNT_BLOCKED");
    }
    return jsonOk({
      user: {
        ...user,
        effectiveBasicAccess: hasEffectiveBasicAccess(user),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    verifySameOrigin(req);
    const user = await requireAuthenticatedUser(req);
    const body = await req.json();

    if (body?.action === "CHANGE_PASSWORD") {
      const parsed = changePasswordSchema.parse(body);
      const dbUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { passwordHash: true },
      });
      if (!dbUser) throw new AppError("User not found", 404, "USER_NOT_FOUND");
      const ok = await verifyPassword(parsed.currentPassword, dbUser.passwordHash);
      if (!ok) throw new AppError("Current password is incorrect", 400, "WRONG_PASSWORD");

      const newHash = await hashPassword(parsed.newPassword);
      await prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: newHash },
      });
      return jsonOk({ message: "Password updated successfully" });
    }

    // Explicitly pick ONLY safe profile fields; never trust role/basicAccess/aiPremium/isBlocked
    const parsed = updateProfileSchema.parse(body);
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        name: parsed.name,
        collegeName: parsed.collegeName,
        rollNumber: parsed.rollNumber || null,
        branchId: parsed.branchId,
        semesterId: parsed.semesterId,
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
        branch: { select: { id: true, name: true, code: true } },
        semester: { select: { id: true, name: true, number: true, year: true } },
      },
    });

    return jsonOk({ user: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
