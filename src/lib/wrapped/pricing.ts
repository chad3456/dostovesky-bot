// API list prices used for the "what this would cost on the API" card.
//
// USD per million tokens, Anthropic first-party rates as of 2026-11. This is
// an equivalent for perspective, not a bill: Claude Code subscriptions are
// flat-rate. Cache writes are counted at the 5-minute rate (1.25x input).
//
// Several current models price cache reads below the usual 0.1x of input, so
// every rate is written out explicitly rather than derived.

export interface Rates {
  input: number;
  output: number;
  cacheWrite: number;
  cacheRead: number;
}

const r = (input: number, output: number, cacheRead?: number): Rates => ({
  input,
  output,
  cacheWrite: input * 1.25,
  cacheRead: cacheRead ?? input * 0.1,
});

/** Longest prefix wins, so "claude-opus-4-8" never falls into "claude-opus-4". */
const PRICE_LIST: [prefix: string, rates: Rates][] = [
  // Fable / Mythos
  ["claude-fable-5-2", r(8, 40, 0.2)],
  ["claude-mythos-5-2", r(8, 40, 0.2)],
  ["claude-fable-5-1", r(10, 50, 0.25)],
  ["claude-mythos-5-1", r(10, 50, 0.25)],
  ["claude-fable-5", r(10, 50, 1)],
  ["claude-mythos-5", r(10, 50, 1)],
  // Opus
  ["claude-opus-5-5", r(4, 20, 0.2)],
  ["claude-opus-5", r(5, 25)],
  ["claude-opus-4-8", r(5, 25)],
  ["claude-opus-4-7", r(5, 25)],
  ["claude-opus-4-6", r(5, 25)],
  ["claude-opus-4-5", r(5, 25)],
  ["claude-opus-4-1", r(15, 75)],
  ["claude-opus-4", r(15, 75)],
  ["claude-3-opus", r(15, 75)],
  // Sonnet
  ["claude-sonnet-5-5", r(2, 10, 0.1)],
  ["claude-sonnet-5", r(2, 10)],
  ["claude-sonnet-4", r(3, 15)],
  ["claude-3-7-sonnet", r(3, 15)],
  ["claude-3-5-sonnet", r(3, 15)],
  // Haiku (5.5 is tiered by prompt size, handled in rateFor)
  ["claude-haiku-5-5", r(0.1, 0.5)],
  ["claude-haiku-4-5", r(1, 5)],
  ["claude-3-5-haiku", r(0.8, 4)],
  ["claude-3-haiku", r(0.25, 1.25, 0.03)],
];
const PRICES = [...PRICE_LIST].sort((a, b) => b[0].length - a[0].length);

/** Haiku 5.5 charges more once a single prompt passes 100K tokens. */
const HAIKU_55_LONG = r(0.5, 2.5);
const HAIKU_55_THRESHOLD = 100_000;

/** Strip provider prefixes/suffixes so Bedrock/Vertex-style ids still match. */
export function normalizeModelId(model: string): string {
  return model
    .toLowerCase()
    .replace(/^(global|us|eu|apac)\./, "")
    .replace(/^anthropic\./, "")
    .replace(/@.*$/, "")
    .replace(/\[.*\]$/, "") // e.g. "[1m]" context suffix
    .trim();
}

export function rateFor(model: string, promptTokens = 0): Rates | null {
  const id = normalizeModelId(model);
  if (id.startsWith("claude-haiku-5-5") && promptTokens > HAIKU_55_THRESHOLD) {
    return HAIKU_55_LONG;
  }
  for (const [prefix, rates] of PRICES) {
    if (id.startsWith(prefix)) return rates;
  }
  return null;
}

export interface Usage {
  input: number;
  output: number;
  cacheWrite: number;
  cacheRead: number;
  /** "fast" mode bills at twice the standard rate on the models that offer it. */
  speed?: string | null;
}

/** Dollar cost of one request at list prices, or null if the model is unknown. */
export function costOf(model: string, u: Usage): number | null {
  const rates = rateFor(model, u.input + u.cacheWrite + u.cacheRead);
  if (!rates) return null;
  const mult = u.speed === "fast" ? 2 : 1;
  return (
    (mult *
      (u.input * rates.input +
        u.output * rates.output +
        u.cacheWrite * rates.cacheWrite +
        u.cacheRead * rates.cacheRead)) /
    1_000_000
  );
}

/**
 * Friendly model name: "claude-opus-4-8" -> "Opus 4.8",
 * "claude-3-5-sonnet-20241022" -> "Sonnet 3.5". Unknown ids pass through.
 */
export function prettyModel(model: string): string {
  const id = normalizeModelId(model);
  const families = ["opus", "sonnet", "haiku", "fable", "mythos"];
  const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

  // Modern: claude-<family>-<major>[-<minor>][-<date>]
  let m = id.match(/^claude-(opus|sonnet|haiku|fable|mythos)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?$/);
  if (m) return `${cap(m[1])} ${m[2]}${m[3] ? `.${m[3]}` : ""}`;

  // Legacy: claude-<major>[-<minor>]-<family>[-<date>]
  m = id.match(/^claude-(\d+)(?:-(\d))?-(opus|sonnet|haiku)(?:-\d{8})?$/);
  if (m) return `${cap(m[3])} ${m[1]}${m[2] ? `.${m[2]}` : ""}`;

  const fam = families.find((f) => id.includes(f));
  return fam ? cap(fam) : model;
}
