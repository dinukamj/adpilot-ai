import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "crypto";

/**
 * AES-256-GCM encryption for OAuth tokens at rest. Ciphertext is stored as
 * base64(iv | authTag | data). The key comes from TOKEN_ENC_KEY (64 hex chars =
 * 32 bytes). In dev, if it's unset we derive a stable throwaway key and warn —
 * production MUST set a real key (rotating it invalidates existing ciphertext).
 */

let warned = false;

function getKey(): Buffer {
  const hex = process.env.TOKEN_ENC_KEY;
  if (hex && /^[0-9a-fA-F]{64}$/.test(hex)) {
    return Buffer.from(hex, "hex");
  }
  if (!warned) {
    console.warn(
      "[crypto] TOKEN_ENC_KEY is unset or invalid — using an insecure dev key. " +
        "Set a 64-hex-char key in production: node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\""
    );
    warned = true;
  }
  // Deterministic dev-only key so local runs can decrypt what they encrypted.
  return scryptSync("adpilot-insecure-dev-key", "adpilot-salt", 32);
}

export function encrypt(plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getKey(), iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString("base64");
}

export function decrypt(payload: string): string {
  const raw = Buffer.from(payload, "base64");
  const iv = raw.subarray(0, 12);
  const tag = raw.subarray(12, 28);
  const data = raw.subarray(28);
  const decipher = createDecipheriv("aes-256-gcm", getKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}
