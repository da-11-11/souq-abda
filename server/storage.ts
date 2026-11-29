import { randomUUID } from "node:crypto";
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

function getS3Config() {
  const endpoint = process.env.S3_ENDPOINT?.trim();
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim();
  const bucket = (process.env.S3_BUCKET || "products").trim();
  const region = (process.env.S3_REGION || "eu-central-1").trim();

  if (!endpoint || !accessKeyId || !secretAccessKey) {
    throw new Error("Storage config missing: set S3_ENDPOINT, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY");
  }

  const client = new S3Client({
    region,
    endpoint,
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: true,
  });

  return { client, bucket, endpoint };
}

function buildPublicUrl(endpoint: string, bucket: string, key: string): string {
  if (process.env.S3_PUBLIC_URL) {
    return `${process.env.S3_PUBLIC_URL.replace(/\/+$/, "")}/${key}`;
  }
  const match = endpoint.match(/^https?:\/\/([a-z0-9-]+)\.(?:storage\.)?supabase\.co/i);
  if (match) {
    return `https://${match[1]}.supabase.co/storage/v1/object/public/${bucket}/${key}`;
  }
  return `${endpoint.replace(/\/+$/, "")}/${bucket}/${key}`;
}

function normalizeKey(relKey: string): string {
  return relKey.replace(/^\/+/, "");
}

function appendHashSuffix(relKey: string): string {
  const hash = randomUUID().replace(/-/g, "").slice(0, 8);
  const lastDot = relKey.lastIndexOf(".");
  if (lastDot === -1) return `${relKey}_${hash}`;
  return `${relKey.slice(0, lastDot)}_${hash}${relKey.slice(lastDot)}`;
}

export function validateReceiptUpload(contentType: string, sizeBytes: number) {
  const allowedTypes = new Set(["image/jpeg", "image/png"]);
  if (!allowedTypes.has(contentType)) throw new Error("إيصال التحويل يجب أن يكون بصيغة JPG أو PNG");
  if (sizeBytes <= 0 || sizeBytes > 10 * 1024 * 1024) throw new Error("حجم إيصال التحويل يجب ألا يتجاوز 10 ميغابايت");
}

export async function storagePut(
  relKey: string,
  data: Buffer | Uint8Array | string,
  contentType = "application/octet-stream",
): Promise<{ key: string; url: string }> {
  const { client, bucket, endpoint } = getS3Config();
  const key = appendHashSuffix(normalizeKey(relKey));
  const body = typeof data === "string" ? Buffer.from(data) : Buffer.from(data);

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
    }),
  );

  return { key, url: buildPublicUrl(endpoint, bucket, key) };
}

export async function storagePutReceipt(
  sellerApplicationId: number | string,
  data: Buffer | Uint8Array,
  contentType: string,
): Promise<{ key: string; url: string }> {
  validateReceiptUpload(contentType, data.byteLength);
  return storagePut(`seller-receipts/${sellerApplicationId}/${Date.now()}-transfer-receipt`, data, contentType);
}

export async function storageGet(relKey: string): Promise<{ key: string; url: string }> {
  const { bucket, endpoint } = getS3Config();
  const key = normalizeKey(relKey);
  return { key, url: buildPublicUrl(endpoint, bucket, key) };
}

export async function storageGetSignedUrl(relKey: string): Promise<string> {
  const { client, bucket } = getS3Config();
  const key = normalizeKey(relKey);
  return getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn: 3600 });
}