// Number formatting shared by the story cards and the share posters.

export function compact(n: number): string {
  const abs = Math.abs(n);
  const fmt = (v: number, s: string) => `${v >= 100 ? Math.round(v) : Number(v.toFixed(1))}${s}`;
  if (abs >= 1e9) return fmt(n / 1e9, "B");
  if (abs >= 1e6) return fmt(n / 1e6, "M");
  if (abs >= 1e4) return fmt(n / 1e3, "K");
  return Math.round(n).toLocaleString("en-US");
}

export function whole(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

export function money(n: number): string {
  if (n >= 100) return `$${Math.round(n).toLocaleString("en-US")}`;
  return `$${n.toFixed(2)}`;
}

export function times(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "0×";
  return n >= 10 ? `${Math.round(n)}×` : `${n.toFixed(1)}×`;
}

export function hours(n: number): string {
  return n >= 100 ? whole(n) : n.toFixed(1).replace(/\.0$/, "");
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${whole(n)} ${n === 1 ? one : many}`;
}
