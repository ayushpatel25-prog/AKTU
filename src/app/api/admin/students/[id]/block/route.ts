import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { adminStudentBlockSchema } from "@/lib/validations";
import {
  AppError,
  getClientIp,
  handleApiError,
  jsonOk,
  verifySameOrigin,
} from "@/lib/http";
import { requireAdmin } from "@/services/auth.service";
import { recordAuditLog } from "@/services/audit.service";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    verifySameOrigin(req);
    const admin = await requireAdmin(req);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = adminStudentBlockSchema.parse(body);

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) {
      throw new AppError("Student not found", 404, "STUDENT_NOT_FOUND");
    }
    if (target.role === "ADMIN") {
      throw new AppError("Cannot block an administrator account.", 400, "CANNOT_BLOCK_ADMIN");
    }

    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id },
        data: {
          isBlocked: parsed.isBlocked,
          blockedReason: parsed.isBlocked ? parsed.blockedReason || "Suspended by admin" : null,
        },
        select: {
          id: true,
          name: true,
          email: true,
          isBlocked: true,
          blockedReason: true,
        },
      });

      if (parsed.isBlocked) {
        // Immediately terminate all active sessions for the blocked student
        await tx.session.deleteMany({ where: { userId: id } });
      }

      await recordAuditLog(
        {
          actorId: admin.id,
          targetUserId: id,
          action: parsed.isBlocked ? "ADMIN_BLOCK_STUDENT" : "ADMIN_UNBLOCK_STUDENT",
          entityType: "User",
          entityId: id,
          details: { reason: parsed.blockedReason },
          ipAddress: getClientIp(req),
        },
        tx
      );

      return user;
    });

    return jsonOk({ student: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
