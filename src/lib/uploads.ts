import { fileTypeFromBuffer } from "file-type";
import { deleteObject, putObject } from "@/lib/storage";

const ALLOWED_EXTENSIONS = new Set([
  "doc",
  "docx",
  "xlsx",
  "csv",
  "pdf",
  "ppt",
  "pptx",
  "png",
  "jpg",
  "jpeg",
  "webp",
  "webm",
  "m4a",
  "mp3",
  "ogg",
  "opus",
  "wav",
]);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const EXTENSION_MIME_ALLOWLIST: Record<string, string[]> = {
  doc: ["application/x-cfb"],
  docx: ["application/zip", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  xlsx: ["application/zip", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  pdf: ["application/pdf"],
  ppt: ["application/x-cfb"],
  pptx: ["application/zip", "application/vnd.openxmlformats-officedocument.presentationml.presentation"],
  png: ["image/png"],
  jpg: ["image/jpeg"],
  jpeg: ["image/jpeg"],
  webp: ["image/webp"],
  webm: ["audio/webm", "video/webm"],
  m4a: ["audio/x-m4a", "audio/mp4", "video/mp4"],
  mp3: ["audio/mpeg"],
  ogg: ["audio/ogg", "video/ogg"],
  opus: ["audio/ogg"],
  wav: ["audio/wav", "audio/x-wav"],
};


function extensionOf(fileName: string): string {
  return fileName.split(".").pop()?.toLowerCase() ?? "";
}

function baseMime(mime: string): string {
  return mime.split(";")[0].trim().toLowerCase();
}

async function contentMatchesExtension(file: File, ext: string): Promise<boolean> {
  const allowedMimes = EXTENSION_MIME_ALLOWLIST[ext];
  if (!allowedMimes) return true;
  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = await fileTypeFromBuffer(buffer);
  return detected !== undefined && allowedMimes.includes(baseMime(detected.mime));
}

export function uploadKey(kind: string, storedName: string): string {
  return `uploads/${kind}/${storedName}`;
}

export type StoredUpload = {
  url: string;
  fileName: string;
  ext: string;
  storageKey: string;
  contentType: string;
  sizeBytes: number;
};

async function storeFile(
  kind: string,
  id: string,
  file: File,
): Promise<StoredUpload> {
  const ext = extensionOf(file.name) || "bin";
  const storedName = `${id}.${ext}`;
  const storageKey = uploadKey(kind, storedName);
  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = await fileTypeFromBuffer(buffer);
  const contentType = detected?.mime ?? "application/octet-stream";
  await putObject(storageKey, buffer, contentType);
  return {
    url: `/api/files/${kind}/${storedName}`,
    fileName: file.name,
    ext,
    storageKey,
    contentType,
    sizeBytes: buffer.byteLength,
  };
}

export async function storeUpload(
  kind: string,
  id: string,
  file: File,
): Promise<StoredUpload> {
  return storeFile(kind, id, file);
}

async function removeFile(kind: string, fileUrl: string): Promise<void> {
  const storedName = fileUrl.split("/").pop();
  if (!storedName) return;
  await deleteObject(uploadKey(kind, storedName));
}

async function checkUpload(
  file: File,
  allowedExtensions: Set<string>,
  maxBytes: number,
  rejectMessage: string,
  sizeMessage: string,
): Promise<string | null> {
  const ext = extensionOf(file.name);
  if (!allowedExtensions.has(ext)) return rejectMessage;
  if (file.size > maxBytes) return sizeMessage;
  if (!(await contentMatchesExtension(file, ext))) {
    return "That file's contents don't match its name — try re-saving and uploading it again.";
  }
  return null;
}

export async function checkHomeworkUpload(file: File): Promise<string | null> {
  return checkUpload(
    file,
    ALLOWED_EXTENSIONS,
    MAX_UPLOAD_BYTES,
    "Only Word, Excel, PowerPoint, PDF, CSV, image or audio files are accepted.",
    "Files must be under 10MB.",
  );
}

export async function checkHomeworkMaterialUpload(file: File): Promise<string | null> {
  return checkUpload(
    file,
    ALLOWED_EXTENSIONS,
    MAX_UPLOAD_BYTES,
    "Only Word, Excel, PowerPoint, PDF, CSV, image or audio files are accepted.",
    "Files must be under 10MB.",
  );
}

const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif"]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export async function checkCommentImage(file: File): Promise<string | null> {
  return checkUpload(
    file,
    IMAGE_EXTENSIONS,
    MAX_IMAGE_BYTES,
    "Only image files (PNG, JPG, WEBP, GIF) are accepted.",
    "Images must be under 5MB.",
  );
}

export async function checkPostAttachment(file: File): Promise<string | null> {
  return checkUpload(
    file,
    ALLOWED_EXTENSIONS,
    MAX_UPLOAD_BYTES,
    "Only Word, Excel, PowerPoint, PDF, CSV, image or audio files are accepted.",
    "Files must be under 10MB.",
  );
}

const MC_EXTENSIONS = new Set(["pdf", "png", "jpg", "jpeg", "webp"]);
const MAX_MC_BYTES = 10 * 1024 * 1024;

export async function checkMCUpload(file: File): Promise<string | null> {
  return checkUpload(
    file,
    MC_EXTENSIONS,
    MAX_MC_BYTES,
    "Only PDF or image files (PNG, JPG, WEBP) are accepted.",
    "Files must be under 10MB.",
  );
}

export async function checkClaimUpload(file: File): Promise<string | null> {
  return checkUpload(
    file,
    MC_EXTENSIONS,
    MAX_MC_BYTES,
    "Only PDF or image files (PNG, JPG, WEBP) are accepted.",
    "Files must be under 10MB.",
  );
}

export async function checkReportUpload(file: File): Promise<string | null> {
  return checkUpload(
    file,
    IMAGE_EXTENSIONS,
    MAX_IMAGE_BYTES,
    "Only image files (PNG, JPG, WEBP, GIF) are accepted.",
    "Images must be under 5MB.",
  );
}

export async function checkTestResultUpload(file: File): Promise<string | null> {
  return checkUpload(
    file,
    MC_EXTENSIONS,
    MAX_MC_BYTES,
    "Only PDF or image files (PNG, JPG, WEBP) are accepted.",
    "Files must be under 10MB.",
  );
}

const INVOICE_TEMPLATE_EXTENSIONS = new Set(["docx"]);
const MAX_INVOICE_TEMPLATE_BYTES = 10 * 1024 * 1024;

export async function checkInvoiceTemplate(file: File): Promise<string | null> {
  return checkUpload(
    file,
    INVOICE_TEMPLATE_EXTENSIONS,
    MAX_INVOICE_TEMPLATE_BYTES,
    "Only Word .docx files are accepted.",
    "Template must be under 10MB.",
  );
}

const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export async function saveInvoiceTemplate(file: File): Promise<{ url: string; fileName: string }> {
  const storedName = `template-${Date.now()}.docx`;
  const buffer = Buffer.from(await file.arrayBuffer());
  await putObject(uploadKey("invoice-templates", storedName), buffer, DOCX_MIME);
  return { url: `/api/files/invoice-templates/${storedName}`, fileName: file.name };
}

const QUIZ_IMPORT_EXTENSIONS = new Set(["xlsx", "csv"]);
const MAX_QUIZ_IMPORT_BYTES = 2 * 1024 * 1024;

export async function checkQuizImportUpload(file: File): Promise<string | null> {
  return checkUpload(
    file,
    QUIZ_IMPORT_EXTENSIONS,
    MAX_QUIZ_IMPORT_BYTES,
    "Only Excel (.xlsx) or CSV files are accepted.",
    "File must be under 2MB.",
  );
}

export async function deleteInvoiceTemplate(fileUrl: string): Promise<void> {
  return removeFile("invoice-templates", fileUrl);
}

const PAYSLIP_TEMPLATE_EXTENSIONS = new Set(["docx"]);
const MAX_PAYSLIP_TEMPLATE_BYTES = 10 * 1024 * 1024;

export async function checkPayslipTemplate(file: File): Promise<string | null> {
  return checkUpload(
    file,
    PAYSLIP_TEMPLATE_EXTENSIONS,
    MAX_PAYSLIP_TEMPLATE_BYTES,
    "Only Word .docx files are accepted.",
    "Template must be under 10MB.",
  );
}

export async function savePayslipTemplate(file: File): Promise<{ url: string; fileName: string }> {
  const storedName = `template-${Date.now()}.docx`;
  const buffer = Buffer.from(await file.arrayBuffer());
  await putObject(uploadKey("payslip-templates", storedName), buffer, DOCX_MIME);
  return { url: `/api/files/payslip-templates/${storedName}`, fileName: file.name };
}

export async function deletePayslipTemplate(fileUrl: string): Promise<void> {
  return removeFile("payslip-templates", fileUrl);
}
