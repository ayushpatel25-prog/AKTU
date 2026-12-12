import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, sha256 } from "@/lib/crypto";
import { resetPasswordSchema } from "@/lib/validations";
import { AppError, getClientIp, handleApiError, jsonOk, verifySameOrigin } from "@/lib/http";
import { recordAuditLog } from "@/services/audit.service";

export async function POST(req: NextRequest) {
  try {
    verifySameOrigin(req);
    const body = await req.json();
    const parsed = resetPasswordSchema.parse(body);

    const tokenHash = sha256(parsed.token);
    const user = await prisma.user.findFirst({
      where: {
        resetTokenHash: tokenHash,
        resetTokenExpiresAt: { gt: new Date() },
      },
      select: { id: true, isBlocked: true },
    });

    if (!user) {
      throw new AppError("Reset token is invalid or has expired.", 400, "INVALID_RESET_TOKEN");
    }
    if (user.isBlocked) {
      throw new AppError("Account is suspended.", 403, "ACCOUNT_BLOCKED");
    }

    const passwordHash = await hashPassword(parsed.password);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          resetTokenHash: null,
          resetTokenExpiresAt: null,
        },
      }),
      prisma.session.deleteMany({ where: { userId: user.id } }),
    ]);

    await recordAuditLog({
      actorId: user.id,
      targetUserId: user.id,
      action: "PASSWORD_RESET",
      entityType: "User",
      entityId: user.id,
      ipAddress: getClientIp(req),
    });

    return jsonOk({ message: "Password has been reset successfully. Please sign in." });
  } catch (err) {
    return handleApiError(err);
  }
}
