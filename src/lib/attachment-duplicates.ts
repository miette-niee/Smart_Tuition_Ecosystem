export interface KnownAttachment {
  fileName: string;
  sizeBytes: number;
}

export function findDuplicateFiles(picked: File[], known: KnownAttachment[]): File[] {
  return picked.filter((file) =>
    known.some((attachment) => attachment.fileName === file.name && attachment.sizeBytes === file.size),
  );
}
