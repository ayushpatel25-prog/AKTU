import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";
import { getFileSigningSecret, isSupabaseConfigured } from "@/lib/env";
import { hmacSha256Hex, sha256, timingSafeEqualHex } from "@/lib/crypto";
import { AppError } from "@/lib/http";

const LOCAL_STORAGE_ROOT = process.env.PRIVATE_STORAGE_DIR
  ? path.resolve(process.env.PRIVATE_STORAGE_DIR)
  : path.resolve(process.cwd(), ".private-storage");

const MAGIC_BYTES: Record<string, (buf: Buffer) => boolean> = {
  "application/pdf": (buf) => buf.subarray(0, 5).toString("ascii") === "%PDF-",
  "image/png": (buf) =>
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47,
  "image/jpeg": (buf) =>
    buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff,
  "image/webp": (buf) =>
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP",
  "application/msword": (buf) =>
    buf.length >= 4 &&
    buf[0] === 0xd0 &&
    buf[1] === 0xcf &&
    buf[2] === 0x11 &&
    buf[3] === 0xe0,
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": (buf) =>
    buf.length >= 4 &&
    buf[0] === 0x50 &&
    buf[1] === 0x4b &&
    buf[2] === 0x03 &&
    buf[3] === 0x04,
};

export function detectRealMimeType(buffer: Buffer, declaredMime: string): string | null {
  for (const [mime, checker] of Object.entries(MAGIC_BYTES)) {
    if (checker(buffer)) {
      return mime;
    }
  }
  // Allow plain text only when explicitly declared and valid UTF-8 without null bytes
  if (declaredMime === "text/plain" && !buffer.includes(0x00)) {
    return "text/plain";
  }
  return null;
}

export function validateUploadBuffer(params: {
  buffer: Buffer;
  declaredMime: string;
  fileName: string;
  allowedMimes: string[];
  maxSizeBytes: number;
}): { realMime: string; fileFormat: string; fileHash: string; safeFileName: string } {
  const { buffer, declaredMime, fileName, allowedMimes, maxSizeBytes } = params;

  if (!buffer || buffer.length === 0) {
    throw new AppError("Uploaded file is empty", 400, "EMPTY_FILE");
  }
  if (buffer.length > maxSizeBytes) {
    throw new AppError(
      `File exceeds maximum size of ${Math.round(maxSizeBytes / (1024 * 1024))} MB`,
      400,
      "FILE_TOO_LARGE"
    );
  }

  const realMime = detectRealMimeType(buffer, declaredMime);
  if (!realMime) {
    throw new AppError(
      "Unsupported or corrupted file signature. File content does not match a valid document or image format.",
      400,
      "INVALID_FILE_SIGNATURE"
    );
  }

  if (!allowedMimes.includes(realMime)) {
    throw new AppError(
      `File type ${realMime} is not permitted for this upload.`,
      400,
      "DISALLOWED_MIME_TYPE"
    );
  }

  const baseName = path
    .basename(fileName)
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 120);
  const ext = path.extname(baseName).replace(".", "").toUpperCase() || mimeToExt(realMime);
  const fileHash = sha256(buffer);

  return {
    realMime,
    fileFormat: ext,
    fileHash,
    safeFileName: baseName || `file.${ext.toLowerCase()}`,
  };
}

function mimeToExt(mime: string): string {
  switch (mime) {
    case "application/pdf":
      return "PDF";
    case "image/png":
      return "PNG";
    case "image/jpeg":
      return "JPG";
    case "image/webp":
      return "WEBP";
    case "application/msword":
      return "DOC";
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      return "DOCX";
    default:
      return "FILE";
  }
}

function getSupabaseAdmin() {
  return createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}

export async function uploadPrivateFile(params: {
  folder: "materials" | "payment-proofs";
  buffer: Buffer;
  fileName: string;
  mimeType: string;
}): Promise<{ storagePath: string }> {
  const uniquePrefix = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}`;
  const cleanName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = `${params.folder}/${uniquePrefix}-${cleanName}`;

  if (isSupabaseConfigured()) {
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || "aktu-private-files";
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.storage.from(bucket).upload(storagePath, params.buffer, {
      contentType: params.mimeType,
      upsert: false,
    });
    if (error) {
      throw new AppError(`Private storage upload failed: ${error.message}`, 500, "STORAGE_ERROR");
    }
    return { storagePath };
  }

  // Local private storage fallback (outside /public)
  const targetPath = path.resolve(LOCAL_STORAGE_ROOT, storagePath);
  if (!targetPath.startsWith(LOCAL_STORAGE_ROOT)) {
    throw new AppError("Invalid storage path", 400, "INVALID_STORAGE_PATH");
  }
  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.writeFile(targetPath, params.buffer);
  return { storagePath };
}

export async function deletePrivateFile(storagePath: string): Promise<void> {
  if (!storagePath) return;
  if (isSupabaseConfigured()) {
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || "aktu-private-files";
    const supabase = getSupabaseAdmin();
    await supabase.storage.from(bucket).remove([storagePath]).catch(() => {});
    return;
  }
  const targetPath = path.resolve(LOCAL_STORAGE_ROOT, storagePath);
  if (targetPath.startsWith(LOCAL_STORAGE_ROOT)) {
    await fs.unlink(targetPath).catch(() => {});
  }
}

export async function readLocalPrivateFile(storagePath: string): Promise<Buffer> {
  const targetPath = path.resolve(LOCAL_STORAGE_ROOT, storagePath);
  if (!targetPath.startsWith(LOCAL_STORAGE_ROOT)) {
    throw new AppError("Invalid file path", 403, "FORBIDDEN");
  }
  return fs.readFile(targetPath);
}

export interface SignedUrlPayload {
  storagePath: string;
  userId: string;
  download: boolean;
  fileName: string;
  mimeType: string;
  exp: number;
}

export function createSignedFileToken(payload: Omit<SignedUrlPayload, "exp">, ttlSeconds = 120): string {
  const fullPayload: SignedUrlPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const sig = hmacSha256Hex(encoded, getFileSigningSecret());
  return `${encoded}.${sig}`;
}

export function verifySignedFileToken(token: string): SignedUrlPayload {
  const parts = token.split(".");
  if (parts.length !== 2) {
    throw new AppError("Invalid signed file token", 403, "INVALID_SIGNED_URL");
  }
  const [encoded, sig] = parts;
  const expectedSig = hmacSha256Hex(encoded, getFileSigningSecret());
  if (!timingSafeEqualHex(sig, expectedSig)) {
    throw new AppError("Tampered or invalid file signature", 403, "INVALID_SIGNED_URL");
  }
  let payload: SignedUrlPayload;
  try {
    payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    throw new AppError("Malformed signed file token", 403, "INVALID_SIGNED_URL");
  }
  if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
    throw new AppError("Signed URL has expired", 403, "SIGNED_URL_EXPIRED");
  }
  return payload;
}

export async function generatePrivateSignedUrl(params: {
  storagePath: string;
  userId: string;
  download: boolean;
  fileName: string;
  mimeType: string;
  ttlSeconds?: number;
}): Promise<string> {
  const ttl = params.ttlSeconds ?? 120;
  if (isSupabaseConfigured()) {
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || "aktu-private-files";
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrl(params.storagePath, ttl, {
        download: params.download ? params.fileName : false,
      });
    if (error || !data?.signedUrl) {
      throw new AppError("Failed to generate signed storage URL", 500, "SIGNED_URL_ERROR");
    }
    return data.signedUrl;
  }

  const token = createSignedFileToken(
    {
      storagePath: params.storagePath,
      userId: params.userId,
      download: params.download,
      fileName: params.fileName,
      mimeType: params.mimeType,
    },
    ttl
  );
  return `/api/files/signed?token=${encodeURIComponent(token)}`;
}
