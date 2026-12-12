import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { announcementSchema } from "@/lib/validations";
import {
  AppError,
  getClientIp,
  handleApiError,
  jsonOk,
  verifySameOrigin,
} from "@/lib/http";
import { requireAdmin } from "@/services/auth.service";
import { recordAuditLog } from "@/services/audit.service";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin(req);
    const announcements = await prisma.announcement.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        author: { select: { name: true } },
        targetBranch: { select: { id: true, name: true, code: true } },
        targetSemester: { select: { id: true, name: true } },
      },
    });
    return jsonOk({ announcements });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    verifySameOrigin(req);
    const admin = await requireAdmin(req);
    const body = await req.json();
    const parsed = announcementSchema.parse(body);

    const announcement = await prisma.announcement.create({
      data: {
        title: parsed.title,
        description: parsed.description,
        priority: parsed.priority,
        targetAudience: parsed.targetAudience,
        targetBranchId: parsed.targetAudience === "BRANCH" ? parsed.targetBranchId || null : null,
        targetSemesterId:
          parsed.targetAudience === "SEMESTER" ? parsed.targetSemesterId || null : null,
        publishDate: parsed.publishDate ? new Date(parsed.publishDate) : new Date(),
        expiryDate: parsed.expiryDate ? new Date(parsed.expiryDate) : null,
        isActive: parsed.isActive,
        createdBy: admin.id,
      },
    });

    await recordAuditLog({
      actorId: admin.id,
      action: "ANNOUNCEMENT_CREATED",
      entityType: "Announcement",
      entityId: announcement.id,
      details: { title: announcement.title, targetAudience: announcement.targetAudience },
      ipAddress: getClientIp(req),
    });

    return jsonOk({ announcement }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    verifySameOrigin(req);
    const admin = await requireAdmin(req);
    const body = await req.json();
    const id = body?.id as string;
    if (!id) throw new AppError("Announcement ID is required", 400, "MISSING_ID");

    const parsed = announcementSchema.partial().parse(body);
    const updated = await prisma.announcement.update({
      where: { id },
      data: {
        ...parsed,
        publishDate: parsed.publishDate ? new Date(parsed.publishDate) : undefined,
        expiryDate:
          parsed.expiryDate === null
            ? null
            : parsed.expiryDate
            ? new Date(parsed.expiryDate)
            : undefined,
      },
    });

    await recordAuditLog({
      actorId: admin.id,
      action: "ANNOUNCEMENT_UPDATED",
      entityType: "Announcement",
      entityId: id,
      ipAddress: getClientIp(req),
    });

    return jsonOk({ announcement: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    verifySameOrigin(req);
    const admin = await requireAdmin(req);
    const id = req.nextUrl.searchParams.get("id");
    if (!id) throw new AppError("Announcement ID is required", 400, "MISSING_ID");

    await prisma.announcement.delete({ where: { id } });
    await recordAuditLog({
      actorId: admin.id,
      action: "ANNOUNCEMENT_DELETED",
      entityType: "Announcement",
      entityId: id,
      ipAddress: getClientIp(req),
    });

    return jsonOk({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
