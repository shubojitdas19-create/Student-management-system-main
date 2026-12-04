export interface SignedSessionPayload {
  id: number;
  email: string;
  full_name: string;
  role: string;
  institute_id: number;
  admission_no?: string;
  staff_id?: number;
  exp: number;
}

export const AUTH_COOKIE_NAME = "auth_session";
export const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 30; // 30 days

function getSessionSecret(): string {
  const explicit =
    process.env.AUTH_SECRET || process.env.SESSION_SECRET || "";
  if (explicit.trim()) return explicit.trim();

  const dbSecret = process.env.DB_PASSWORD || "";
  if (dbSecret.trim()) {
    return `study-arena-hmac-v1:${dbSecret}`;
  }

  return "";
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + "=".repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function signSessionToken(
  payload: Omit<SignedSessionPayload, "exp">,
  ttlSeconds = SESSION_DURATION_SECONDS
): Promise<string> {
  const secret = getSessionSecret();
  if (!secret) {
    throw new Error("AUTH_SECRET is not configured.");
  }

  const fullPayload: SignedSessionPayload = {
    ...payload,
    exp: Date.now() + ttlSeconds * 1000,
  };

  const encoder = new TextEncoder();
  const bodyB64 = bytesToBase64Url(encoder.encode(JSON.stringify(fullPayload)));
  const key = await importHmacKey(secret);
  const sigBuf = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(bodyB64)
  );
  const sigB64 = bytesToBase64Url(new Uint8Array(sigBuf));
  return `${bodyB64}.${sigB64}`;
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<SignedSessionPayload | null> {
  if (!token || typeof token !== "string") return null;

  const secret = getSessionSecret();
  if (!secret) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [bodyB64, sigB64] = parts;
  if (!bodyB64 || !sigB64) return null;

  try {
    const encoder = new TextEncoder();
    const key = await importHmacKey(secret);
    const sigBytes = base64UrlToBytes(sigB64);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes.buffer as ArrayBuffer,
      encoder.encode(bodyB64)
    );
    if (!valid) return null;

    const jsonText = new TextDecoder().decode(base64UrlToBytes(bodyB64));
    const parsed = JSON.parse(jsonText) as Partial<SignedSessionPayload>;

    if (
      !parsed ||
      typeof parsed.id !== "number" ||
      typeof parsed.role !== "string" ||
      typeof parsed.exp !== "number" ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }

    return {
      id: parsed.id,
      email: String(parsed.email || ""),
      full_name: String(parsed.full_name || "Administrator"),
      role: String(parsed.role),
      institute_id: Number(parsed.institute_id || 1),
      admission_no: parsed.admission_no
        ? String(parsed.admission_no)
        : undefined,
      staff_id:
        typeof parsed.staff_id === "number" ? parsed.staff_id : undefined,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}
