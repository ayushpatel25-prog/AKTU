import { NextRequest } from "next/server";
import { MaterialStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AppError, handleApiError, jsonOk } from "@/lib/http";
import { hasEffectiveBasicAccess, requireAuthenticatedUser } from "@/services/auth.service";
import { generatePrivateSignedUrl } from "@/services/storage.service";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser(req);
    const { id } = await context.params;
    const wantDownload = req.nextUrl.searchParams.get("download") === "true";

    if (!hasEffectiveBasicAccess(user)) {
      throw new AppError(
        "Basic Access is required to view or download study materials. Activate Basic Access (₹20) to unlock all resources.",
        403,
        "BASIC_ACCESS_REQUIRED"
      );
    }

    const material = await prisma.studyMaterial.findUnique({
      where: { id },
      include: {
        course: { select: { id: true, name: true, code: true } },
        branch: { select: { id: true, name: true, code: true } },
        semester: { select: { id: true, name: true, number: true, year: true } },
        subject: { select: { id: true, name: true, code: true } },
        unit: { select: { id: true, number: true, title: true } },
      },
    });

    if (!material || (material.status !== MaterialStatus.PUBLISHED && user.role !== "ADMIN")) {
      throw new AppError("Study material not found", 404, "MATERIAL_NOT_FOUND");
    }

    if (wantDownload && !material.allowDownload && user.role !== "ADMIN") {
      throw new AppError(
        "Download is disabled for this material. You may view it securely online.",
        403,
        "DOWNLOAD_DISABLED"
      );
    }

    const signedUrl = await generatePrivateSignedUrl({
      storagePath: material.filePath,
      userId: user.id,
      download: wantDownload,
      fileName: material.fileName,
      mimeType: material.mimeType,
      ttlSeconds: 180,
    });

    // Track view/download in DB
    await prisma.$transaction([
      prisma.materialView.upsert({
        where: { userId_materialId: { userId: user.id, materialId: material.id } },
        update: { viewedAt: new Date() },
        create: { userId: user.id, materialId: material.id },
      }),
      prisma.studyMaterial.update({
        where: { id: material.id },
        data: wantDownload
          ? { downloadCount: { increment: 1 } }
          : { viewCount: { increment: 1 } },
      }),
    ]);

    return jsonOk({
      material: {
        id: material.id,
        title: material.title,
        description: material.description,
        materialType: material.materialType,
        fileName: material.fileName,
        fileFormat: material.fileFormat,
        mimeType: material.mimeType,
        fileSize: material.fileSize,
        allowDownload: material.allowDownload,
        course: material.course,
        branch: material.branch,
        semester: material.semester,
        subject: material.subject,
        unit: material.unit,
        createdAt: material.createdAt,
      },
      signedUrl,
      expiresInSeconds: 180,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
