import { z } from "zod";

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
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const issues = parsedEnv.error.issues
    .map(({ path, message }) => `${path.join(".")}: ${message}`)
    .join("; ");
  throw new Error(`Invalid environment configuration: ${issues}`);
}

export const env = parsedEnv.data;
