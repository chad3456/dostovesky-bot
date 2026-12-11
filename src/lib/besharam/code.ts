/** Room codes are 5 letters; accept any case and stray spaces or dashes. */
export function normalizeCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 5);
}
