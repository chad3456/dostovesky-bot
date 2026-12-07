// Claude Code session logs (~/.claude/projects/**/*.jsonl) -> Wrapped stats.
//
// Runs entirely in the browser. Feed it lines with addLine(); call compute()
// for a year. Pure logic, no DOM or network, so it is unit-tested directly.
//
// Honesty rules, each covered by a test:
//  - Usage is counted once per API message. Claude Code writes one log line per
//    content block and repeats the same usage on each, so summing lines would
//    roughly double tokens and cost.
//  - "Hours together" is built only from the user's own prompts, so background
//    agents, scheduled wakes and loops can't inflate it.
//  - Sessions run from temp folders (SDK / subprocess runs) are skipped.

import { costOf, prettyModel } from "@/lib/wrapped/pricing";
import { pickArchetype } from "@/lib/wrapped/archetype";
import {
  argMax,
  localParts,
  longestStreak,
  type LocalParts,
} from "@/lib/wrapped/time";
import type { Ranked, WrappedData } from "@/lib/wrapped/types";

/** Prompts closer together than this belong to the same sitting. */
export const SITTING_GAP_MS = 30 * 60_000;
/** Time credited after the last prompt of a sitting (reading the answer). */
export const SITTING_TAIL_MS = 5 * 60_000;
/** Claude's activity with a longer pause than this is a separate stretch. */
export const WORK_GAP_MS = 30 * 60_000;

const PROMPT_TEXT_MAX = 280;

interface Prompt {
  t: number;
  session: string;
  text: string;
}

interface Message {
  t: number;
  session: string;
  model: string;
  input: number;
  output: number;
  cacheWrite: number;
  cacheRead: number;
  speed: string | null;
}

interface ToolUse {
  t: number;
  session: string;
  name: string;
}

interface Session {
  cwd: string | null;
}

export interface PlanChoice {
  name: string;
  /** 0 = pay-as-you-go API: the value multiplier is hidden. */
  monthlyUsd: number;
}

export const PLANS: PlanChoice[] = [
  { name: "Pro", monthlyUsd: 20 },
  { name: "Max 5x", monthlyUsd: 100 },
  { name: "Max 20x", monthlyUsd: 200 },
  { name: "API pay-as-you-go", monthlyUsd: 0 },
];
export const DEFAULT_PLAN = PLANS[2];

// ─── Classification ────────────────────────────────────────────────────────

const META_PREFIXES = [
  "<command-",
  "<local-command",
  "<system-reminder",
  "<bash-",
  "<task-notification",
  "<user-prompt-submit-hook",
  "<webhook",
  "<github-webhook",
  "<wake",
  "caveat:",
  "this session is being continued",
  "[request interrupted",
];

function textOf(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .filter((b) => b && typeof b === "object" && (b as { type?: string }).type === "text")
    .map((b) => String((b as { text?: unknown }).text ?? ""))
    .join(" ");
}

function hasImage(content: unknown): boolean {
  return Array.isArray(content) && content.some((b) => b?.type === "image");
}

/** Is this log line a prompt the person actually typed? */
export function isHumanPrompt(o: Record<string, any>): boolean {
  if (o?.type !== "user" || o.isSidechain) return false;
  const content = o.message?.content;
  if (Array.isArray(content) && content.some((b) => b?.type === "tool_result")) return false;

  // Current logs say so directly.
  if (o.origin && typeof o.origin === "object") return o.origin.kind === "human";

  // Older logs: infer from flags and content.
  if (o.isMeta || o.isCompactSummary || o.isVisibleInTranscriptOnly) return false;
  const text = textOf(content).trim();
  if (!text) return hasImage(content);
  const lower = text.toLowerCase();
  return !META_PREFIXES.some((p) => lower.startsWith(p));
}

function cleanPrompt(content: unknown): string {
  const text = textOf(content)
    .replace(/<[^>]{1,40}>/g, " ") // stray tags
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return hasImage(content) ? "(an image)" : "";
  return text.length > PROMPT_TEXT_MAX ? `${text.slice(0, PROMPT_TEXT_MAX - 1)}…` : text;
}

const TEMP_PATTERNS = [
  /^(\/private)?\/tmp(\/|$)/,
  /^\/var\/tmp(\/|$)/,
  /^(\/private)?\/var\/folders\//,
  /[\\/]AppData[\\/]Local[\\/]Temp([\\/]|$)/i,
  /^[A-Za-z]:[\\/](Windows[\\/])?Temp([\\/]|$)/i,
];

export function isTempCwd(cwd: string | null): boolean {
  return !!cwd && TEMP_PATTERNS.some((re) => re.test(cwd));
}

const SCRATCH_PATTERNS = [
  /^\/(Users|home)\/[^/]+\/?$/, // the home folder itself
  /^\/root\/?$/,
  /^[A-Za-z]:[\\/]Users[\\/][^\\/]+[\\/]?$/i,
  /Application Support[\\/]Claude/i,
  /[\\/]\.claude([\\/]|$)/,
];

/** Display name for a session's folder. Throwaway desktop sessions -> "Scratch". */
export function projectName(cwd: string | null): string {
  if (!cwd || cwd === "/") return "Scratch";
  if (SCRATCH_PATTERNS.some((re) => re.test(cwd))) return "Scratch";
  const parts = cwd.split(/[\\/]+/).filter(Boolean);
  return parts[parts.length - 1] || "Scratch";
}

/** mcp__github__create_issue -> "github · create_issue" */
export function prettyTool(name: string): string {
  const m = name.match(/^mcp__(.+?)__(.+)$/);
  return m ? `${m[1]} · ${m[2]}` : name;
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

// ─── Accumulator ──────────────────────────────────────────────────────────

export class CodeLogAccumulator {
  private prompts: Prompt[] = [];
  private messages = new Map<string, Message>();
  private toolUses = new Map<string, ToolUse>();
  private sessions = new Map<string, Session>();
  lines = 0;
  skippedLines = 0;

  addLine(line: string, fallbackSession = "unknown"): void {
    const trimmed = line.trim();
    if (!trimmed) return;
    this.lines += 1;
    let o: Record<string, any>;
    try {
      o = JSON.parse(trimmed);
    } catch {
      this.skippedLines += 1;
      return;
    }
    if (!o || typeof o !== "object") return;

    const t = Date.parse(o.timestamp);
    if (!Number.isFinite(t)) return;
    const session = typeof o.sessionId === "string" ? o.sessionId : fallbackSession;

    let s = this.sessions.get(session);
    if (!s) {
      s = { cwd: null };
      this.sessions.set(session, s);
    }
    if (!s.cwd && typeof o.cwd === "string") s.cwd = o.cwd;

    if (o.type === "user") {
      if (isHumanPrompt(o)) {
        this.prompts.push({ t, session, text: cleanPrompt(o.message?.content) });
      }
      return;
    }

    if (o.type !== "assistant") return;
    const m = o.message;
    if (!m || o.isApiErrorMessage) return;
    const model = typeof m.model === "string" ? m.model : "";
    if (!model || model === "<synthetic>") return;

    const key = String(m.id ?? o.requestId ?? o.uuid ?? `${session}:${t}`);
    const u = m.usage ?? {};
    const prev = this.messages.get(key);
    const next: Message = {
      t: prev ? Math.min(prev.t, t) : t,
      session,
      model,
      // Lines for one message repeat its usage; keep the largest seen, never sum.
      input: Math.max(prev?.input ?? 0, num(u.input_tokens)),
      output: Math.max(prev?.output ?? 0, num(u.output_tokens)),
      cacheWrite: Math.max(prev?.cacheWrite ?? 0, num(u.cache_creation_input_tokens)),
      cacheRead: Math.max(prev?.cacheRead ?? 0, num(u.cache_read_input_tokens)),
      speed: (typeof u.speed === "string" ? u.speed : null) ?? prev?.speed ?? null,
    };
    this.messages.set(key, next);

    if (Array.isArray(m.content)) {
      for (const b of m.content) {
        if (b?.type === "tool_use" && typeof b.name === "string") {
          const id = String(b.id ?? `${key}:${b.name}`);
          if (!this.toolUses.has(id)) this.toolUses.set(id, { t, session, name: b.name });
        }
      }
    }
  }

  /** Add a whole file's text (or a chunk ending on a line boundary). */
  addText(text: string, fallbackSession?: string): void {
    for (const line of text.split("\n")) this.addLine(line, fallbackSession);
  }

  get promptCount(): number {
    return this.prompts.length;
  }

  /** Years (in the given zone) that have at least one human prompt, newest first. */
  years(tz: string): number[] {
    const ys = new Set<number>();
    for (const p of this.prompts) {
      if (!this.skipped(p.session)) ys.add(localParts(p.t, tz).year);
    }
    return Array.from(ys).sort((a, b) => b - a);
  }

  private skipped(session: string): boolean {
    return isTempCwd(this.sessions.get(session)?.cwd ?? null);
  }

  private project(session: string): string {
    return projectName(this.sessions.get(session)?.cwd ?? null);
  }

  compute(year: number, tz: string, plan: PlanChoice = DEFAULT_PLAN): WrappedData | null {
    const parts = new Map<number, LocalParts>();
    const p = (ms: number) => {
      let v = parts.get(ms);
      if (!v) {
        v = localParts(ms, tz);
        parts.set(ms, v);
      }
      return v;
    };
    const inYear = (ms: number) => p(ms).year === year;

    const prompts = this.prompts
      .filter((x) => !this.skipped(x.session) && inYear(x.t))
      .sort((a, b) => a.t - b.t);
    if (!prompts.length) return null;

    const messages = Array.from(this.messages.values()).filter(
      (x) => !this.skipped(x.session) && inYear(x.t),
    );
    const toolUses = Array.from(this.toolUses.values()).filter(
      (x) => !this.skipped(x.session) && inYear(x.t),
    );

    // ── Rhythm ───────────────────────────────────────────────────────
    const hourHistogram = new Array(24).fill(0);
    const weekdayHistogram = new Array(7).fill(0);
    const monthHistogram = new Array(12).fill(0);
    const perDay = new Map<string, number>();
    for (const x of prompts) {
      const lp = p(x.t);
      hourHistogram[lp.hour] += 1;
      weekdayHistogram[lp.weekday] += 1;
      monthHistogram[lp.month - 1] += 1;
      perDay.set(lp.dayKey, (perDay.get(lp.dayKey) ?? 0) + 1);
    }
    let busiestDay: { dayKey: string; count: number } | null = null;
    perDay.forEach((count, dayKey) => {
      if (!busiestDay || count > busiestDay.count) busiestDay = { dayKey, count };
    });

    // ── Sittings (hours together) ────────────────────────────────────
    const sittings = buildSittings(prompts);
    const togetherMs = sittings.reduce((a, s) => a + s.ms, 0);
    const longest = sittings.reduce((a, s) => (s.ms > a.ms ? s : a), sittings[0]);

    // ── Claude's working time, per session, summed across sessions ──
    const bySession = new Map<string, { t: number; human: boolean }[]>();
    for (const x of prompts) pushTo(bySession, x.session, { t: x.t, human: true });
    for (const x of messages) pushTo(bySession, x.session, { t: x.t, human: false });
    let claudeMs = 0;
    bySession.forEach((events) => {
      claudeMs += claudeWorkMs(events);
    });

    // ── Projects ─────────────────────────────────────────────────────
    const byProject = new Map<string, Prompt[]>();
    for (const x of prompts) pushTo(byProject, this.project(x.session), x);
    const projects = Array.from(byProject.entries())
      .map(([name, ps]) => ({
        name,
        prompts: ps.length,
        hours: round1(buildSittings(ps).reduce((a, s) => a + s.ms, 0) / 3_600_000),
      }))
      .sort((a, b) => b.prompts - a.prompts || b.hours - a.hours);

    // ── Tools ────────────────────────────────────────────────────────
    const toolCounts = new Map<string, number>();
    for (const x of toolUses) toolCounts.set(x.name, (toolCounts.get(x.name) ?? 0) + 1);
    const tools: Ranked[] = Array.from(toolCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    // ── Models, tokens, API value ────────────────────────────────────
    const byModel = new Map<string, { messages: number; tokens: number; cost: number | null }>();
    const tokens = { input: 0, output: 0, cacheWrite: 0, cacheRead: 0, total: 0 };
    let apiCost = 0;
    let unpricedTokens = 0;
    for (const x of messages) {
      const total = x.input + x.output + x.cacheWrite + x.cacheRead;
      tokens.input += x.input;
      tokens.output += x.output;
      tokens.cacheWrite += x.cacheWrite;
      tokens.cacheRead += x.cacheRead;
      tokens.total += total;
      const cost = costOf(x.model, x);
      if (cost === null) unpricedTokens += total;
      else apiCost += cost;

      const name = prettyModel(x.model);
      const row = byModel.get(name) ?? { messages: 0, tokens: 0, cost: 0 as number | null };
      row.messages += 1;
      row.tokens += total;
      // A model with any unpriced usage shows no cost rather than a partial one.
      if (cost === null) row.cost = null;
      else if (row.cost !== null) row.cost += cost;
      byModel.set(name, row);
    }
    const models = Array.from(byModel.entries())
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.messages - a.messages);

    // ── Plan value ───────────────────────────────────────────────────
    // Months paid for: first to last month with any activity, inclusive.
    const activeMonths = new Set<number>();
    monthHistogram.forEach((n, i) => n > 0 && activeMonths.add(i));
    for (const m of messages) activeMonths.add(p(m.t).month - 1);
    const monthsTouched = Array.from(activeMonths).sort((a, b) => a - b);
    const months = monthsTouched.length
      ? monthsTouched[monthsTouched.length - 1] - monthsTouched[0] + 1
      : 0;
    const paid = plan.monthlyUsd * months;
    const planInfo =
      plan.monthlyUsd > 0 && paid > 0
        ? {
            name: plan.name,
            monthlyUsd: plan.monthlyUsd,
            months,
            paid,
            multiplier: apiCost / paid,
          }
        : undefined;

    const streak = longestStreak(perDay.keys());
    const peakHour = argMax(hourHistogram);
    const projectCount = projects.filter((x) => x.name !== "Scratch").length;
    const toolCalls = toolUses.length;

    const first = prompts[0];
    const last = prompts[prompts.length - 1];

    return {
      source: "code",
      year,
      tz,
      activeDays: perDay.size,
      streak,
      hourHistogram,
      peakHour,
      weekdayHistogram,
      peakWeekday: argMax(weekdayHistogram),
      monthHistogram,
      busiestMonth: argMax(monthHistogram),
      busiestDay,

      prompts: prompts.length,
      sessions: new Set(prompts.map((x) => x.session)).size,
      hoursTogether: round1(togetherMs / 3_600_000),
      sittings: sittings.length,
      claudeHours: round1(claudeMs / 3_600_000),
      longestSitting: {
        minutes: Math.round(longest.ms / 60_000),
        dayKey: p(longest.start).dayKey,
        prompt: longest.firstPrompt,
      },
      firstPrompt: { text: first.text, dayKey: p(first.t).dayKey },
      latestPrompt: { text: last.text, dayKey: p(last.t).dayKey },
      projects: projects.slice(0, 5),
      projectCount,
      tools: tools.slice(0, 6).map((x) => ({ ...x, name: prettyTool(x.name) })),
      toolCalls,
      models,
      favoriteModel: models[0]?.name,
      tokens,
      apiCost,
      unpricedTokens,
      plan: planInfo,

      archetype: pickArchetype({
        hourHistogram,
        streakDays: streak.days,
        activeDays: perDay.size,
        tools,
        toolCalls,
        projectCount,
        peakHour,
      }),
    };
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────

function pushTo<K, V>(map: Map<K, V[]>, key: K, value: V) {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

interface Sitting {
  start: number;
  ms: number;
  firstPrompt: string;
}

/** Group time-sorted prompts into sittings. Exported for tests. */
export function buildSittings(prompts: { t: number; text: string }[]): Sitting[] {
  const sorted = [...prompts].sort((a, b) => a.t - b.t);
  const out: Sitting[] = [];
  let start = -1;
  let last = -1;
  let firstPrompt = "";
  for (const x of sorted) {
    if (start < 0 || x.t - last > SITTING_GAP_MS) {
      if (start >= 0) out.push({ start, ms: last - start + SITTING_TAIL_MS, firstPrompt });
      start = x.t;
      firstPrompt = x.text;
    }
    last = x.t;
  }
  if (start >= 0) out.push({ start, ms: last - start + SITTING_TAIL_MS, firstPrompt });
  return out;
}

/**
 * Claude's working time in one session: stretches that start at a prompt (or
 * at activity after a long pause) and run to the last thing Claude did before
 * the next prompt. The user's own reading time between turns is not counted.
 */
export function claudeWorkMs(events: { t: number; human: boolean }[]): number {
  const sorted = [...events].sort((a, b) => a.t - b.t || Number(b.human) - Number(a.human));
  let total = 0;
  let start = -1;
  let end = -1;
  for (const e of sorted) {
    if (e.human) {
      if (start >= 0) total += end - start;
      start = e.t;
      end = e.t;
      continue;
    }
    if (start < 0 || e.t - end > WORK_GAP_MS) {
      if (start >= 0) total += end - start;
      start = e.t;
    }
    end = e.t;
  }
  if (start >= 0) total += end - start;
  return total;
}
