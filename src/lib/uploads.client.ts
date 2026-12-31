const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif"]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const POST_ATTACHMENT_EXTENSIONS = new Set([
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
const MAX_POST_ATTACHMENT_BYTES = 10 * 1024 * 1024;

function extensionOf(fileName: string): string {
  return fileName.split(".").pop()?.toLowerCase() ?? "";
}

export function checkCommentImage(file: File): string | null {
  if (!IMAGE_EXTENSIONS.has(extensionOf(file.name))) {
    return "Only image files (PNG, JPG, WEBP, GIF) are accepted.";
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return "Images must be under 5MB.";
  }
  return null;
}

export function checkPostAttachment(file: File): string | null {
  if (!POST_ATTACHMENT_EXTENSIONS.has(extensionOf(file.name))) {
    return "Only Word, Excel, PowerPoint, PDF, CSV, image or audio files are accepted.";
  }
  if (file.size > MAX_POST_ATTACHMENT_BYTES) {
    return "Files must be under 10MB.";
  }
  return null;
}

const CLAIM_ATTACHMENT_EXTENSIONS = new Set(["pdf", "png", "jpg", "jpeg", "webp"]);
const MAX_CLAIM_ATTACHMENT_BYTES = 10 * 1024 * 1024;

export function checkClaimUpload(file: File): string | null {
  if (!CLAIM_ATTACHMENT_EXTENSIONS.has(extensionOf(file.name))) {
    return "Only PDF or image files (PNG, JPG, WEBP) are accepted.";
  }
  if (file.size > MAX_CLAIM_ATTACHMENT_BYTES) {
    return "Files must be under 10MB.";
  }
  return null;
}

const INVOICE_TEMPLATE_EXTENSIONS = new Set(["docx"]);
const MAX_INVOICE_TEMPLATE_BYTES = 10 * 1024 * 1024;

export function checkInvoiceTemplate(file: File): string | null {
  if (!INVOICE_TEMPLATE_EXTENSIONS.has(extensionOf(file.name))) {
    return "Only Word .docx files are accepted.";
  }
  if (file.size > MAX_INVOICE_TEMPLATE_BYTES) {
    return "Template must be under 10MB.";
  }
  return null;
}

export function checkPayslipTemplate(file: File): string | null {
  if (!INVOICE_TEMPLATE_EXTENSIONS.has(extensionOf(file.name))) {
    return "Only Word .docx files are accepted.";
  }
  if (file.size > MAX_INVOICE_TEMPLATE_BYTES) {
    return "Template must be under 10MB.";
  }
  return null;
}
