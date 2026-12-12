import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { AppError, handleApiError, jsonOk, verifySameOrigin } from "@/lib/http";
import { getOrCreateStudentSession, getSessionUser } from "@/services/auth.service";

const bookmarkSchema = z.object({
  materialId: z.string().min(1),
});

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) return jsonOk({ bookmarks: [] });
    if (user.isBlocked) throw new AppError("Account suspended", 403, "ACCOUNT_BLOCKED");

    const bookmarks = await prisma.bookmark.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: {
        material: {
          select: {
            id: true,
            title: true,
            materialType: true,
            fileFormat: true,
            fileSize: true,
            allowDownload: true,
            createdAt: true,
            subject: { select: { id: true, name: true, code: true } },
            semester: { select: { id: true, name: true, number: true } },
            branch: { select: { id: true, name: true, code: true } },
            unit: { select: { id: true, number: true, title: true } },
          },
        },
      },
    });

    return jsonOk({
      bookmarks: bookmarks.map((b) => ({
        bookmarkId: b.id,
        bookmarkedAt: b.createdAt,
        ...b.material,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    verifySameOrigin(req);
    const user = await getOrCreateStudentSession(req);
    const body = await req.json();
    const { materialId } = bookmarkSchema.parse(body);

    const material = await prisma.studyMaterial.findUnique({
      where: { id: materialId },
      select: { id: true },
    });
    if (!material) {
      throw new AppError("Material not found", 404, "MATERIAL_NOT_FOUND");
    }

    const existing = await prisma.bookmark.findUnique({
      where: { userId_materialId: { userId: user.id, materialId } },
    });

    if (existing) {
      await prisma.bookmark.delete({ where: { id: existing.id } });
      return jsonOk({ bookmarked: false, materialId });
    }

    await prisma.bookmark.create({
      data: { userId: user.id, materialId },
    });
    return jsonOk({ bookmarked: true, materialId }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
