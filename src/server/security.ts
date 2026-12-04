import crypto from 'crypto';

const ALLOWED_SOCIAL_HOSTS = new Set([
  'instagram.com',
  'www.instagram.com',
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'fb.watch',
  'youtube.com',
  'www.youtube.com',
  'youtu.be',
  'tiktok.com',
  'www.tiktok.com',
]);

const PRIVATE_IP_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^::1$/,
  /^fc00:/i,
  /^fe80:/i,
];

export function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (PRIVATE_IP_PATTERNS.some((re) => re.test(host))) return false;
    return true;
  } catch {
    return false;
  }
}

export function isSafeAssetOrHttpUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/assets/') && !trimmed.includes('..')) {
    return /^\/assets\/[a-zA-Z0-9/_(). -]+$/.test(trimmed);
  }
  return isSafeHttpUrl(trimmed);
}

export function isAllowedSocialUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (PRIVATE_IP_PATTERNS.some((re) => re.test(host))) return false;
    return ALLOWED_SOCIAL_HOSTS.has(host);
  } catch {
    return false;
  }
}

export function sanitizeServerHtml(input: string): string {
  return input
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object[\s\S]*?>[\s\S]*?<\/object>/gi, '')
    .replace(/<embed[\s\S]*?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/data:text\/html/gi, '')
    .trim();
}

export function normalizeSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

export function normalizeWhatsappNumber(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  let normalized = digits;
  if (normalized.startsWith('0')) {
    normalized = `62${normalized.slice(1)}`;
  }
  if (!/^62[0-9]{8,15}$/.test(normalized)) {
    return null;
  }
  return normalized;
}

export function createVerificationToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(12).toString('hex').toUpperCase();
  const tokenHash = hashVerificationToken(rawToken);
  return { rawToken, tokenHash };
}

export function hashVerificationToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken.trim().toUpperCase()).digest('hex');
}

export function verifyTokenConstantTime(rawToken: string, expectedHash: string): boolean {
  const computed = Buffer.from(hashVerificationToken(rawToken), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'video/mp4',
]);

export function validateUploadMetadata(mimeType: string, sizeBytes: number): { valid: boolean; reason?: string } {
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return { valid: false, reason: 'Jenis berkas tidak diizinkan. Gunakan JPG, PNG, WEBP, PDF, atau MP4.' };
  }
  const maxBytes = mimeType === 'video/mp4' ? 25 * 1024 * 1024 : 10 * 1024 * 1024;
  if (sizeBytes <= 0 || sizeBytes > maxBytes) {
    return { valid: false, reason: `Ukuran berkas melebihi batas maksimum (${Math.round(maxBytes / (1024 * 1024))} MB).` };
  }
  return { valid: true };
}

// Lightweight sliding-window rate limiter for public endpoints
const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const entries = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
  if (entries.length >= maxRequests) {
    rateBuckets.set(key, entries);
    return false;
  }
  entries.push(now);
  rateBuckets.set(key, entries);
  return true;
}

export function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  // Prevent CSV formula injection (=, +, -, @)
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}
