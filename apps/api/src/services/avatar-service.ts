import { randomBytes } from 'crypto';
import { DeleteObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { prisma } from '@trivioq/database';

/**
 * Profile pictures on Cloudflare R2 (S3-compatible, no egress fees).
 *
 * Flow — the image bytes never pass through the API:
 *   1. POST /v1/users/me/avatar/upload-url  { contentType, size } → a short-lived presigned PUT URL
 *      whose ContentType and ContentLength are signed, so R2 rejects any other type/size.
 *   2. The app PUTs the file straight to R2.
 *   3. PUT /v1/users/me/avatar { key } → the API verifies the object (exists, size, type, belongs to
 *      this user), stores its public URL on User.profilePicture and deletes the previous file.
 *
 * Env (all required to enable the feature; otherwise the endpoints return 503 AVATAR_UPLOAD_DISABLED):
 *   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET,
 *   R2_PUBLIC_BASE_URL  (public bucket / custom-domain base, e.g. https://cdn.trivioq.com)
 */
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
const UPLOAD_URL_TTL_SEC = 300;
const ALLOWED_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export class AvatarError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function config() {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_BASE_URL } = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET || !R2_PUBLIC_BASE_URL) return null;
  return { accountId: R2_ACCOUNT_ID, accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY, bucket: R2_BUCKET, publicBaseUrl: R2_PUBLIC_BASE_URL.replace(/\/+$/, '') };
}

let s3: S3Client | null = null;
function client(c: NonNullable<ReturnType<typeof config>>) {
  if (!s3) {
    s3 = new S3Client({
      region: 'auto',
      endpoint: `https://${c.accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey },
    });
  }
  return s3;
}

function requireConfig() {
  const c = config();
  if (!c) throw new AvatarError(503, 'AVATAR_UPLOAD_DISABLED', 'Profile picture uploads are not configured.');
  return c;
}

export function isAvatarUploadEnabled(): boolean {
  return config() !== null;
}

/** Step 1 — mint a presigned PUT URL for a new avatar. */
export async function createAvatarUploadUrl(userId: string, contentType: string, size: number) {
  const c = requireConfig();
  const ext = ALLOWED_TYPES[contentType];
  if (!ext) throw new AvatarError(400, 'UNSUPPORTED_TYPE', 'Use a JPEG, PNG or WebP image.');
  if (!Number.isInteger(size) || size <= 0 || size > AVATAR_MAX_BYTES) throw new AvatarError(400, 'FILE_TOO_LARGE', `Image must be at most ${AVATAR_MAX_BYTES / 1024 / 1024} MB.`);

  // Random, unguessable, per-user key. A fresh key per upload also defeats CDN caching of the old image.
  const key = `avatars/${userId}/${randomBytes(12).toString('hex')}.${ext}`;
  // Signing content-type and content-length makes storage reject an upload that differs from what was declared.
  const uploadUrl = await getSignedUrl(client(c), new PutObjectCommand({ Bucket: c.bucket, Key: key, ContentType: contentType, ContentLength: size }), { expiresIn: UPLOAD_URL_TTL_SEC, signableHeaders: new Set(['content-type', 'content-length']) });
  return { uploadUrl, key, publicUrl: `${c.publicBaseUrl}/${key}`, expiresInSec: UPLOAD_URL_TTL_SEC, method: 'PUT' as const, headers: { 'Content-Type': contentType } };
}

/** Step 3 — verify the uploaded object and make it the user's profile picture. */
export async function confirmAvatarUpload(userId: string, key: string) {
  const c = requireConfig();
  // The key must be one this API minted for THIS user — never trust a client-supplied path.
  if (!new RegExp(`^avatars/${userId}/[a-f0-9]{24}\\.(jpg|png|webp)$`).test(key)) throw new AvatarError(400, 'INVALID_KEY', 'Invalid avatar key.');

  let head;
  try {
    head = await client(c).send(new HeadObjectCommand({ Bucket: c.bucket, Key: key }));
  } catch {
    throw new AvatarError(400, 'UPLOAD_NOT_FOUND', 'Upload not found. Please try again.');
  }
  if ((head.ContentLength ?? 0) > AVATAR_MAX_BYTES || !head.ContentType || !ALLOWED_TYPES[head.ContentType]) {
    await client(c)
      .send(new DeleteObjectCommand({ Bucket: c.bucket, Key: key }))
      .catch(() => undefined);
    throw new AvatarError(400, 'INVALID_UPLOAD', 'The uploaded file is not a valid image.');
  }

  const publicUrl = `${c.publicBaseUrl}/${key}`;
  const previous = await prisma.user.findUnique({ where: { id: userId }, select: { profilePicture: true } });
  await prisma.user.update({ where: { id: userId }, data: { profilePicture: publicUrl } });
  await deleteAvatarByUrl(previous?.profilePicture ?? null).catch(() => undefined);
  return { profilePicture: publicUrl };
}

/** Remove the user's profile picture. */
export async function removeAvatar(userId: string) {
  const previous = await prisma.user.findUnique({ where: { id: userId }, select: { profilePicture: true } });
  await prisma.user.update({ where: { id: userId }, data: { profilePicture: null } });
  await deleteAvatarByUrl(previous?.profilePicture ?? null).catch(() => undefined);
}

async function deleteAvatarByUrl(url: string | null) {
  const c = config();
  if (!c || !url || !url.startsWith(`${c.publicBaseUrl}/avatars/`)) return;
  await client(c).send(new DeleteObjectCommand({ Bucket: c.bucket, Key: url.slice(c.publicBaseUrl.length + 1) }));
}
