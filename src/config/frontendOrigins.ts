const DEFAULT_FRONTEND_ORIGINS = ["http://localhost:3000"];

export function getFrontendOrigins(): string[] {
  const configuredOrigins = (process.env.FRONTEND_URL ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  return Array.from(new Set([...DEFAULT_FRONTEND_ORIGINS, ...configuredOrigins]));
}
