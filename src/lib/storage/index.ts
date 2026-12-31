import { GetObjectCommand, PutObjectCommand, DeleteObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { resolveActiveBranchContext } from "@/lib/tenancy/context";

const BUCKET = process.env.S3_BUCKET;
const REGION = process.env.AWS_REGION ?? "ap-southeast-1";

async function scopedKey(key: string): Promise<string> {
  if (key.startsWith("/") || key.split("/").includes("..")) {
    throw new Error(`Refusing an unsafe storage key: ${key}`);
  }
  const { branchId } = await resolveActiveBranchContext();
  return `branches/${branchId}/${key}`;
}

let client: S3Client | null = null;
function s3(): S3Client {
  client ??= new S3Client({ region: REGION });
  return client;
}

async function localPath(key: string): Promise<string> {
  const { join } = await import("path");
  return join(process.cwd(), "storage", key);
}

async function localPut(key: string, body: Buffer): Promise<void> {
  const { mkdir, writeFile } = await import("fs/promises");
  const { dirname } = await import("path");
  const target = await localPath(key);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, body);
}

async function localGet(key: string): Promise<Buffer | null> {
  const { readFile } = await import("fs/promises");
  return readFile(await localPath(key)).catch(() => null);
}

async function localDelete(key: string): Promise<void> {
  const { unlink } = await import("fs/promises");
  await unlink(await localPath(key)).catch(() => {
  });
}

export async function putObject(
  key: string,
  body: Buffer,
  contentType?: string,
): Promise<void> {
  const scoped = await scopedKey(key);
  if (!BUCKET) return localPut(scoped, body);
  await s3().send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: scoped,
      Body: body,
      ContentType: contentType,
      ServerSideEncryption: "AES256",
    }),
  );
}

export async function getObject(key: string): Promise<Buffer | null> {
  const scoped = await scopedKey(key);
  if (!BUCKET) return localGet(scoped);
  try {
    const result = await s3().send(new GetObjectCommand({ Bucket: BUCKET, Key: scoped }));
    if (!result.Body) return null;
    return Buffer.from(await result.Body.transformToByteArray());
  } catch {
    return null;
  }
}

export async function deleteObject(key: string): Promise<void> {
  const scoped = await scopedKey(key);
  if (!BUCKET) return localDelete(scoped);
  await s3()
    .send(new DeleteObjectCommand({ Bucket: BUCKET, Key: scoped }))
    .catch(() => {
    });
}
