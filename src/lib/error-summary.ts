export function summarizeError(error: unknown): string {
  if (typeof error !== "object" || error === null) {
    return "Unknown error";
  }

  const name =
    "name" in error && typeof error.name === "string" ? error.name : "Error";
  const details: string[] = [];

  if ("status" in error && typeof error.status === "number") {
    details.push(`HTTP ${error.status}`);
  }
  if ("code" in error && typeof error.code === "string") {
    details.push(error.code);
  }
  if ("type" in error && typeof error.type === "string") {
    details.push(error.type);
  }

  return details.length > 0 ? `${name} (${details.join(", ")})` : name;
}
