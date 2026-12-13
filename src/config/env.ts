import { z } from "zod";

const oidcIssuerSchema = z
  .string()
  .url()
  .refine((value) => {
    const issuer = new URL(value);
    return (
      issuer.protocol === "https:" ||
      (issuer.protocol === "http:" &&
        ["localhost", "127.0.0.1", "[::1]"].includes(issuer.hostname))
    );
  }, "OIDC issuer must use HTTPS except for localhost development.");

const envSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z
    .string()
    .url()
    .refine(
      (value) =>
        value.startsWith("postgresql://") || value.startsWith("postgres://"),
      "Must be a PostgreSQL connection URL.",
    )
    .optional(),
  OPENAI_API_KEY: z.string().trim().min(1).optional(),
  EMBEDDING_PROVIDER: z.enum(["openai", "local-lexical"]).optional(),
  MOOD_INTERPRETATION_PROVIDER: z.enum(["openai", "deterministic"]).optional(),
  OPENAI_MOOD_MODEL: z.string().trim().min(1).optional(),
  AUTH_SECRET: z.string().trim().min(32).optional(),
  AUTH_OIDC_ISSUER: oidcIssuerSchema.optional(),
  AUTH_OIDC_CLIENT_ID: z.string().trim().min(1).optional(),
  AUTH_OIDC_CLIENT_SECRET: z.string().trim().min(1).optional(),
  AUTH_TRUST_HOST: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
  UPSTASH_REDIS_REST_URL: z
    .string()
    .url()
    .refine((value) => new URL(value).protocol === "https:", "Must use HTTPS.")
    .optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().trim().min(1).optional(),
}).superRefine((value, context) => {
  const oidcValues = [
    value.AUTH_OIDC_ISSUER,
    value.AUTH_OIDC_CLIENT_ID,
    value.AUTH_OIDC_CLIENT_SECRET,
  ];
  const hasAnyOidcValue = oidcValues.some(Boolean);
  if (
    hasAnyOidcValue &&
    (!oidcValues.every(Boolean) || !value.AUTH_SECRET)
  ) {
    context.addIssue({
      code: "custom",
      path: ["AUTH_OIDC_ISSUER"],
      message:
        "Configure the OIDC issuer, client ID, client secret, and AUTH_SECRET together.",
    });
  }

  if (
    Boolean(value.UPSTASH_REDIS_REST_URL) !==
    Boolean(value.UPSTASH_REDIS_REST_TOKEN)
  ) {
    context.addIssue({
      code: "custom",
      path: ["UPSTASH_REDIS_REST_URL"],
      message:
        "Configure both Upstash REST URL and token, or leave both unset.",
    });
  }
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const issues = parsedEnv.error.issues
    .map(({ path, message }) => `${path.join(".")}: ${message}`)
    .join("; ");
  throw new Error(`Invalid environment configuration: ${issues}`);
}

export const env = parsedEnv.data;
