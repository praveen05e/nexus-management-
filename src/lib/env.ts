export function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === "") {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function getOptionalEnv(name: string, fallback = ""): string {
  return process.env[name]?.trim() || fallback;
}

export function getAppUrl(): string {
  return getOptionalEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000").replace(
    /\/+$/,
    ""
  );
}
