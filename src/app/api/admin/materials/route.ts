import { NextRequest } from "next/server";
import { MaterialStatus, MaterialType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { materialMetaSchema } from "@/lib/validations";
import {
  AppError,
  getClientIp,
  handleApiError,
  jsonOk,
  parsePagination,
  verifySameOrigin,
} from "@/lib/http";
import { requireAdmin } from "@/services/auth.service";
import { getAppSettings } from "@/services/settings.service";
import { uploadPrivateFile, validateUploadBuffer } from "@/services/storage.service";
import { recordAuditLog } from "@/services/audit.service";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin(req);
    const sp = req.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp);

    const materialType = sp.get("materialType") as MaterialType | null;
    const branchId = sp.get("branchId") || undefined;
    const semesterId = sp.get("semesterId") || undefined;
    const status = sp.get("status") as MaterialStatus | null;
    const q = sp.get("q")?.trim() || undefined;

    const where: Prisma.StudyMaterialWhereInput = {
      ...(materialType ? { materialType } : {}),
      ...(branchId ? { branchId } : {}),
      ...(semesterId ? { semesterId } : {}),
      ...(status ? { status } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { subject: { name: { contains: q, mode: "insensitive" } } },
              { subject: { code: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {}),
    };

    const [materials, total] = await Promise.all([
      prisma.studyMaterial.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          course: { select: { id: true, code: true, name: true } },
          branch: { select: { id: true, code: true, name: true } },
          semester: { select: { id: true, name: true, number: true } },
          subject: { select: { id: true, code: true, name: true } },
          unit: { select: { id: true, number: true, title: true } },
          uploader: { select: { id: true, name: true } },
        },
      }),
      prisma.studyMaterial.count({ where }),
    ]);

    return jsonOk({
      materials,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    verifySameOrigin(req);
    const admin = await requireAdmin(req);
    const formData = await req.formData();

    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new AppError("Study material file is required.", 400, "MISSING_FILE");
    }

    const parsed = materialMetaSchema.parse({
      title: formData.get("title"),
      description: formData.get("description") || "",
      materialType: formData.get("materialType"),
      courseId: formData.get("courseId"),
      branchId: formData.get("branchId"),
      semesterId: formData.get("semesterId"),
      subjectId: formData.get("subjectId"),
      unitId: formData.get("unitId") || null,
      allowDownload: formData.get("allowDownload") !== "false",
      status: formData.get("status") || "PUBLISHED",
    });

    const settings = await getAppSettings();
    const allowedMimes = settings.allowed_file_types
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const buffer = Buffer.from(await file.arrayBuffer());
    const validated = validateUploadBuffer({
      buffer,
      declaredMime: file.type,
      fileName: file.name,
      allowedMimes,
      maxSizeBytes: settings.max_upload_size_mb * 1024 * 1024,
    });

    // Duplicate detection within the same subject & material type
    const duplicate = await prisma.studyMaterial.findFirst({
      where: {
        fileHash: validated.fileHash,
        subjectId: parsed.subjectId,
        materialType: parsed.materialType,
      },
      select: { id: true, title: true },
    });
    if (duplicate && formData.get("allowDuplicate") !== "true") {
      throw new AppError(
        `A file with identical contents already exists for this subject ("${duplicate.title}").`,
        409,
        "DUPLICATE_FILE"
      );
    }

    const { storagePath } = await uploadPrivateFile({
      folder: "materials",
      buffer,
      fileName: validated.safeFileName,
      mimeType: validated.realMime,
    });

    const material = await prisma.studyMaterial.create({
      data: {
        title: parsed.title,
        description: parsed.description || null,
        materialType: parsed.materialType,
        courseId: parsed.courseId,
        branchId: parsed.branchId,
        semesterId: parsed.semesterId,
        subjectId: parsed.subjectId,
        unitId: parsed.unitId || null,
        filePath: storagePath,
        fileName: validated.safeFileName,
        fileFormat: validated.fileFormat,
        mimeType: validated.realMime,
        fileSize: buffer.length,
        fileHash: validated.fileHash,
        allowDownload: parsed.allowDownload,
        status: parsed.status,
        uploadedBy: admin.id,
      },
      include: {
        branch: { select: { code: true } },
        semester: { select: { name: true } },
        subject: { select: { code: true, name: true } },
      },
    });

    await recordAuditLog({
      actorId: admin.id,
      action: "MATERIAL_UPLOADED",
      entityType: "StudyMaterial",
      entityId: material.id,
      details: {
        title: material.title,
        materialType: material.materialType,
        fileFormat: material.fileFormat,
      },
      ipAddress: getClientIp(req),
    });

    return jsonOk({ material }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
