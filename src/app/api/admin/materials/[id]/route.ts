import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { materialMetaSchema } from "@/lib/validations";
import {
  AppError,
  getClientIp,
  handleApiError,
  jsonOk,
  verifySameOrigin,
} from "@/lib/http";
import { requireAdmin } from "@/services/auth.service";
import { getAppSettings } from "@/services/settings.service";
import {
  deletePrivateFile,
  uploadPrivateFile,
  validateUploadBuffer,
} from "@/services/storage.service";
import { recordAuditLog } from "@/services/audit.service";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    verifySameOrigin(req);
    const admin = await requireAdmin(req);
    const { id } = await context.params;

    const existing = await prisma.studyMaterial.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError("Study material not found", 404, "MATERIAL_NOT_FOUND");
    }

    const contentType = req.headers.get("content-type") || "";
    let updateData: Record<string, unknown> = {};

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const parsed = materialMetaSchema.partial().parse({
        title: formData.get("title") || existing.title,
        description: formData.get("description") ?? existing.description ?? "",
        materialType: formData.get("materialType") || existing.materialType,
        courseId: formData.get("courseId") || existing.courseId,
        branchId: formData.get("branchId") || existing.branchId,
        semesterId: formData.get("semesterId") || existing.semesterId,
        subjectId: formData.get("subjectId") || existing.subjectId,
        unitId: formData.get("unitId") === "" ? null : formData.get("unitId") || existing.unitId,
        allowDownload:
          formData.has("allowDownload")
            ? formData.get("allowDownload") !== "false"
            : existing.allowDownload,
        status: formData.get("status") || existing.status,
      });

      updateData = { ...parsed };

      const newFile = formData.get("file");
      if (newFile instanceof File && newFile.size > 0) {
        const settings = await getAppSettings();
        const allowedMimes = settings.allowed_file_types
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        const buffer = Buffer.from(await newFile.arrayBuffer());
        const validated = validateUploadBuffer({
          buffer,
          declaredMime: newFile.type,
          fileName: newFile.name,
          allowedMimes,
          maxSizeBytes: settings.max_upload_size_mb * 1024 * 1024,
        });

        const { storagePath } = await uploadPrivateFile({
          folder: "materials",
          buffer,
          fileName: validated.safeFileName,
          mimeType: validated.realMime,
        });

        await deletePrivateFile(existing.filePath);

        updateData.filePath = storagePath;
        updateData.fileName = validated.safeFileName;
        updateData.fileFormat = validated.fileFormat;
        updateData.mimeType = validated.realMime;
        updateData.fileSize = buffer.length;
        updateData.fileHash = validated.fileHash;
      }
    } else {
      const body = await req.json();
      const parsed = materialMetaSchema.partial().parse(body);
      updateData = { ...parsed };
    }

    const material = await prisma.studyMaterial.update({
      where: { id },
      data: updateData,
    });

    await recordAuditLog({
      actorId: admin.id,
      action: "MATERIAL_UPDATED",
      entityType: "StudyMaterial",
      entityId: id,
      details: { title: material.title, status: material.status },
      ipAddress: getClientIp(req),
    });

    return jsonOk({ material });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    verifySameOrigin(req);
    const admin = await requireAdmin(req);
    const { id } = await context.params;

    const existing = await prisma.studyMaterial.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError("Study material not found", 404, "MATERIAL_NOT_FOUND");
    }

    await prisma.studyMaterial.delete({ where: { id } });
    await deletePrivateFile(existing.filePath);

    await recordAuditLog({
      actorId: admin.id,
      action: "MATERIAL_DELETED",
      entityType: "StudyMaterial",
      entityId: id,
      details: { title: existing.title },
      ipAddress: getClientIp(req),
    });

    return jsonOk({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
