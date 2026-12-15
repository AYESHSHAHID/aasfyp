import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { query } from "@/lib/postgres";

export type ProviderName =
  | "openai" | "anthropic" | "gemini" | "groq"
  | "runway" | "mistral" | "together" | "fireworks" | "ollama";

export const PROVIDER_LABELS: Record<ProviderName, string> = {
  openai:    "OpenAI",
  anthropic: "Anthropic",
  gemini:    "Google Gemini",
  groq:      "Groq",
  runway:    "Runway",
  mistral:   "Mistral",
  together:  "Together AI",
  fireworks: "Fireworks AI",
  ollama:    "Ollama (local)",
};

export interface ProviderKeyRecord {
  id: string;
  organizationId: string;
  provider: ProviderName;
  apiKey: string;
  modelOverride?: string;
  baseUrlOverride?: string;
  enabled: boolean;
  lastVerifiedAt?: Date;
}

export interface ProviderKeyPublic {
  id: string;
  provider: ProviderName;
  label: string;
  maskedKey: string;
  modelOverride?: string;
  baseUrlOverride?: string;
  enabled: boolean;
  lastVerifiedAt?: Date;
}

function getEncryptionKey(): Buffer {
  const hex = process.env.AAS_ENCRYPTION_KEY;
  if (!hex || hex.length !== 64) {
    throw new Error(
      "AAS_ENCRYPTION_KEY must be a 64-character hex string (32 bytes). " +
      "Generate one: openssl rand -hex 32",
    );
  }
  return Buffer.from(hex, "hex");
}

function encrypt(plaintext: string): { iv: Buffer; ciphertext: Buffer; authTag: Buffer } {
  const key = getEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return { iv, ciphertext, authTag: cipher.getAuthTag() };
}

function decrypt(ciphertext: Buffer, iv: Buffer, authTag: Buffer): string {
  const key = getEncryptionKey();
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  return decipher.update(ciphertext).toString("utf8") + decipher.final("utf8");
}

function maskKey(encrypted: Buffer): string {
  return encrypted.length > 0 ? "••••••••" : "";
}

export async function saveProviderKey(
  organizationId: string,
  provider: ProviderName,
  apiKey: string,
  opts?: { modelOverride?: string; baseUrlOverride?: string },
): Promise<string> {
  const { iv, ciphertext, authTag } = encrypt(apiKey);
  const result = await query<{ id: string }>(
    `insert into org_provider_keys
       (organization_id, provider, encrypted_key, iv, auth_tag, model_override, base_url_override)
     values ($1, $2, $3, $4, $5, $6, $7)
     on conflict (organization_id, provider) do update set
       encrypted_key     = excluded.encrypted_key,
       iv                = excluded.iv,
       auth_tag          = excluded.auth_tag,
       model_override    = excluded.model_override,
       base_url_override = excluded.base_url_override,
       enabled           = true,
       updated_at        = now()
     returning id`,
    [organizationId, provider, ciphertext, iv, authTag,
     opts?.modelOverride ?? null, opts?.baseUrlOverride ?? null],
  );
  return result.rows[0].id;
}

export async function getProviderKey(
  organizationId: string,
  provider: ProviderName,
): Promise<ProviderKeyRecord | null> {
  const result = await query<{
    id: string; organization_id: string; provider: string;
    encrypted_key: Buffer; iv: Buffer; auth_tag: Buffer;
    model_override: string | null; base_url_override: string | null;
    enabled: boolean; last_verified_at: Date | null;
  }>(
    `select id, organization_id, provider, encrypted_key, iv, auth_tag,
            model_override, base_url_override, enabled, last_verified_at
     from org_provider_keys
     where organization_id = $1 and provider = $2 and enabled = true`,
    [organizationId, provider],
  );
  if (!result.rows[0]) return null;
  const r = result.rows[0];
  try {
    return {
      id: r.id,
      organizationId: r.organization_id,
      provider: r.provider as ProviderName,
      apiKey: decrypt(r.encrypted_key, r.iv, r.auth_tag),
      modelOverride: r.model_override ?? undefined,
      baseUrlOverride: r.base_url_override ?? undefined,
      enabled: r.enabled,
      lastVerifiedAt: r.last_verified_at ?? undefined,
    };
  } catch {
    return null;
  }
}

export async function listProviderKeys(organizationId: string): Promise<ProviderKeyPublic[]> {
  const result = await query<{
    id: string; provider: string; encrypted_key: Buffer;
    model_override: string | null; base_url_override: string | null;
    enabled: boolean; last_verified_at: Date | null;
  }>(
    `select id, provider, encrypted_key, model_override, base_url_override,
            enabled, last_verified_at
     from org_provider_keys
     where organization_id = $1
     order by provider`,
    [organizationId],
  );
  return result.rows.map((r) => ({
    id: r.id,
    provider: r.provider as ProviderName,
    label: PROVIDER_LABELS[r.provider as ProviderName] ?? r.provider,
    maskedKey: maskKey(r.encrypted_key),
    modelOverride: r.model_override ?? undefined,
    baseUrlOverride: r.base_url_override ?? undefined,
    enabled: r.enabled,
    lastVerifiedAt: r.last_verified_at ?? undefined,
  }));
}

export async function deleteProviderKey(
  organizationId: string,
  provider: ProviderName,
): Promise<void> {
  await query(
    "delete from org_provider_keys where organization_id = $1 and provider = $2",
    [organizationId, provider],
  );
}

export async function setProviderKeyEnabled(
  organizationId: string,
  provider: ProviderName,
  enabled: boolean,
): Promise<void> {
  await query(
    `update org_provider_keys
     set enabled = $3, updated_at = now()
     where organization_id = $1 and provider = $2`,
    [organizationId, provider, enabled],
  );
}

export async function markProviderKeyVerified(
  organizationId: string,
  provider: ProviderName,
): Promise<void> {
  await query(
    `update org_provider_keys
     set last_verified_at = now(), updated_at = now()
     where organization_id = $1 and provider = $2`,
    [organizationId, provider],
  );
}
