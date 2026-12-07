// claude.ai data export (Settings → Privacy → Export data → conversations.json)
// -> Wrapped stats. Runs in the browser; the file never leaves the device.
//
// The export carries a timestamp per message, so rhythm (streaks, peak hour)
// comes from the messages the person sent. Hours are not shown: a chat log
// can't say how long someone actually sat with it.

import { pickArchetype } from "@/lib/wrapped/archetype";
import { argMax, localParts, longestStreak } from "@/lib/wrapped/time";
import { catchphraseFromTitles, themesFromTitles } from "@/lib/wrapped/topics";
import type { WrappedData } from "@/lib/wrapped/types";

export interface ChatRecord {
  id: string;
  title: string;
  created: number;
  /** Timestamps of messages the person sent. */
  sent: number[];
}

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}

/**
 * Accepts the export's conversations.json as parsed JSON: an array of
 * conversations (or an object wrapping one). Unknown shapes yield [].
 */
export function parseConversations(data: unknown): ChatRecord[] {
  const list: unknown[] = Array.isArray(data)
    ? data
    : Array.isArray((data as { conversations?: unknown })?.conversations)
      ? (data as { conversations: unknown[] }).conversations
      : [];

  const seen = new Set<string>();
  const out: ChatRecord[] = [];
  list.forEach((raw, index) => {
    if (!raw || typeof raw !== "object") return;
    const c = raw as Record<string, unknown>;
    const id = str(c.uuid) || str(c.id) || `chat-${index}`;
    if (seen.has(id)) return;
    seen.add(id);

    const created = Date.parse(str(c.created_at) || str(c.create_time));
    const msgs = (Array.isArray(c.chat_messages) ? c.chat_messages : Array.isArray(c.messages) ? c.messages : []) as Record<string, unknown>[];
    const sent = msgs
      .filter((m) => m && (m.sender === "human" || m.role === "user"))
      .map((m) => Date.parse(str(m.created_at) || str(m.create_time)))
      .filter((t) => Number.isFinite(t));

    if (!Number.isFinite(created) && !sent.length) return;
    out.push({
      id,
      title: (str(c.name) || str(c.title)).trim() || "Untitled chat",
      created: Number.isFinite(created) ? created : Math.min(...sent),
      sent: sent.sort((a, b) => a - b),
    });
  });
  return out;
}

/** Years with activity in the given zone, newest first. */
export function chatYears(records: ChatRecord[], tz: string): number[] {
  const ys = new Set<number>();
  for (const r of records) {
    if (r.sent.length) r.sent.forEach((t) => ys.add(localParts(t, tz).year));
    else ys.add(localParts(r.created, tz).year);
  }
  return Array.from(ys).sort((a, b) => b - a);
}

export function computeChatWrapped(
  records: ChatRecord[],
  year: number,
  tz: string,
): WrappedData | null {
  // Activity points: each sent message, or the chat's creation when a chat has
  // no per-message times.
  const chats: { r: ChatRecord; times: number[] }[] = [];
  for (const r of records) {
    const pts = r.sent.length ? r.sent : [r.created];
    const times = pts.filter((t) => localParts(t, tz).year === year);
    if (times.length) chats.push({ r, times });
  }
  if (!chats.length) return null;

  const hourHistogram = new Array(24).fill(0);
  const weekdayHistogram = new Array(7).fill(0);
  const monthHistogram = new Array(12).fill(0);
  const perDay = new Map<string, number>();
  let messages = 0;
  for (const { r, times } of chats) {
    if (r.sent.length) messages += times.length;
    for (const t of times) {
      const lp = localParts(t, tz);
      hourHistogram[lp.hour] += 1;
      weekdayHistogram[lp.weekday] += 1;
      monthHistogram[lp.month - 1] += 1;
      perDay.set(lp.dayKey, (perDay.get(lp.dayKey) ?? 0) + 1);
    }
  }

  let busiestDay: { dayKey: string; count: number } | null = null;
  perDay.forEach((count, dayKey) => {
    if (!busiestDay || count > busiestDay.count) busiestDay = { dayKey, count };
  });

  const byLength = [...chats].sort((a, b) => b.times.length - a.times.length);
  const longest = byLength[0];
  const byStart = [...chats].sort((a, b) => a.times[0] - b.times[0]);
  const first = byStart[0];

  const titles = chats.map((c) => c.r.title).filter((t) => t !== "Untitled chat");
  const topics = themesFromTitles(titles).map((t) => ({ name: t.topic, count: t.count }));
  const catchphrase = catchphraseFromTitles(titles) ?? undefined;
  const streak = longestStreak(perDay.keys());
  const peakHour = argMax(hourHistogram);

  return {
    source: "chat",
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

    chats: chats.length,
    messages,
    longestChat:
      longest.r.sent.length > 1
        ? { title: longest.r.title, messages: longest.times.length }
        : undefined,
    firstChat: { title: first.r.title, dayKey: localParts(first.times[0], tz).dayKey },
    topics: topics.length ? topics : undefined,
    catchphrase,

    archetype: pickArchetype({
      hourHistogram,
      streakDays: streak.days,
      activeDays: perDay.size,
      peakHour,
      chats: chats.length,
      messages,
      topicCount: topics.length,
    }),
  };
}
