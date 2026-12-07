import type { LocalParts } from "@/lib/wrapped/time";

export type WrappedSource = "code" | "chat";

export interface Archetype {
  /** Two or three words starting with "The". */
  title: string;
  /** One playful line under 120 characters, built from real stats. */
  line: string;
}

export interface Ranked {
  name: string;
  count: number;
}

/**
 * Everything the story renders. Sections that a source can't measure honestly
 * are left undefined, and their cards are skipped.
 */
export interface WrappedData {
  source: WrappedSource;
  year: number;
  tz: string;

  // ── Rhythm (both sources) ─────────────────────────────────────────
  activeDays: number;
  streak: { days: number; start: string | null; end: string | null };
  hourHistogram: number[]; // 24
  peakHour: number;
  weekdayHistogram: number[]; // 7, Monday first
  peakWeekday: number;
  monthHistogram: number[]; // 12
  busiestMonth: number; // 0-11
  busiestDay: { dayKey: string; count: number } | null;

  // ── Claude Code ──────────────────────────────────────────────────
  prompts?: number;
  sessions?: number;
  /** Sittings built from the user's own prompts. */
  hoursTogether?: number;
  sittings?: number;
  /** Claude's working time, summed across parallel sessions. */
  claudeHours?: number;
  longestSitting?: { minutes: number; dayKey: string; prompt: string };
  firstPrompt?: { text: string; dayKey: string };
  latestPrompt?: { text: string; dayKey: string };
  projects?: { name: string; prompts: number; hours: number }[];
  projectCount?: number;
  tools?: Ranked[];
  toolCalls?: number;
  models?: { name: string; messages: number; tokens: number; cost: number | null }[];
  favoriteModel?: string;
  tokens?: { input: number; output: number; cacheWrite: number; cacheRead: number; total: number };
  apiCost?: number;
  /** Tokens from models with no known price, left out of apiCost. */
  unpricedTokens?: number;
  plan?: { name: string; monthlyUsd: number; months: number; paid: number; multiplier: number };

  // ── claude.ai ────────────────────────────────────────────────────
  chats?: number;
  messages?: number;
  longestChat?: { title: string; messages: number };
  firstChat?: { title: string; dayKey: string };
  topics?: Ranked[];
  catchphrase?: { phrase: string; count: number };

  archetype: Archetype;
}

/** Helper type for code that builds histograms from local parts. */
export type PartsOf = (ms: number) => LocalParts;
