import { describe, it, expect } from "vitest";
import { chatYears, computeChatWrapped, parseConversations } from "@/lib/wrapped/chats";
import { catchphraseFromTitles, themesFromTitles } from "@/lib/wrapped/topics";

function conv(id: string, name: string, sentAt: string[], extra: Record<string, unknown> = {}) {
  return {
    uuid: id,
    name,
    created_at: sentAt[0] ?? "2026-01-01T00:00:00Z",
    updated_at: sentAt[sentAt.length - 1] ?? "2026-01-01T00:00:00Z",
    chat_messages: sentAt.flatMap((t, i) => [
      { uuid: `${id}-h${i}`, sender: "human", text: "q", created_at: t },
      { uuid: `${id}-a${i}`, sender: "assistant", text: "a", created_at: t },
    ]),
    ...extra,
  };
}

describe("parseConversations", () => {
  it("reads the export array and keeps only what it needs", () => {
    const recs = parseConversations([conv("c1", "Learning Japanese", ["2026-02-01T09:00:00Z", "2026-02-01T09:05:00Z"])]);
    expect(recs).toHaveLength(1);
    expect(recs[0]).toMatchObject({ id: "c1", title: "Learning Japanese" });
    // Assistant replies are not the person's messages.
    expect(recs[0].sent).toHaveLength(2);
    expect(Object.keys(recs[0]).sort()).toEqual(["created", "id", "sent", "title"]);
  });

  it("accepts a wrapper object and drops duplicate chats", () => {
    const c = conv("dup", "Same", ["2026-02-01T09:00:00Z"]);
    expect(parseConversations({ conversations: [c, c] })).toHaveLength(1);
  });

  it("falls back to the creation time when messages have no timestamps", () => {
    const recs = parseConversations([{ uuid: "x", name: "Old chat", created_at: "2026-05-05T05:00:00Z", chat_messages: [] }]);
    expect(recs[0].sent).toEqual([]);
    expect(recs[0].created).toBe(Date.parse("2026-05-05T05:00:00Z"));
  });

  it("returns nothing for shapes it doesn't recognise", () => {
    expect(parseConversations(null)).toEqual([]);
    expect(parseConversations({ hello: "world" })).toEqual([]);
    expect(parseConversations([1, "two", { uuid: "no-dates" }])).toEqual([]);
  });

  it("names untitled chats", () => {
    expect(parseConversations([conv("u", "", ["2026-01-02T00:00:00Z"])])[0].title).toBe("Untitled chat");
  });
});

describe("computeChatWrapped", () => {
  const records = parseConversations([
    conv("a", "Japanese verbs practice", ["2026-03-01T22:00:00Z", "2026-03-01T22:10:00Z", "2026-03-02T22:00:00Z"]),
    conv("b", "Japanese travel phrases", ["2026-03-03T22:30:00Z"]),
    conv("c", "Sourdough starter help", ["2026-03-04T08:00:00Z"]),
    conv("old", "Last year", ["2025-06-01T12:00:00Z"]),
  ]);

  it("counts chats and the person's messages for the year only", () => {
    const w = computeChatWrapped(records, 2026, "UTC")!;
    expect(w.chats).toBe(3);
    expect(w.messages).toBe(5);
    expect(w.source).toBe("chat");
  });

  it("measures rhythm from message times", () => {
    const w = computeChatWrapped(records, 2026, "UTC")!;
    expect(w.activeDays).toBe(4);
    expect(w.streak.days).toBe(4);
    expect(w.peakHour).toBe(22);
    expect(w.busiestMonth).toBe(2); // March
    expect(w.busiestDay).toEqual({ dayKey: "2026-03-01", count: 2 });
  });

  it("finds the longest conversation and the first chat", () => {
    const w = computeChatWrapped(records, 2026, "UTC")!;
    expect(w.longestChat).toEqual({ title: "Japanese verbs practice", messages: 3 });
    expect(w.firstChat).toEqual({ title: "Japanese verbs practice", dayKey: "2026-03-01" });
  });

  it("shows no hours, tokens or cost — the export can't measure them honestly", () => {
    const w = computeChatWrapped(records, 2026, "UTC")!;
    expect(w.hoursTogether).toBeUndefined();
    expect(w.tokens).toBeUndefined();
    expect(w.apiCost).toBeUndefined();
  });

  it("lists available years and returns null for an empty one", () => {
    expect(chatYears(records, "UTC")).toEqual([2026, 2025]);
    expect(computeChatWrapped(records, 2023, "UTC")).toBeNull();
  });

  it("finds themes from titles", () => {
    const w = computeChatWrapped(records, 2026, "UTC")!;
    expect(w.topics![0]).toEqual({ name: "Japanese", count: 2 });
  });
});

describe("themesFromTitles", () => {
  it("counts each chat toward one theme so totals stay honest", () => {
    const titles = [
      "Python async help",
      "Python pandas groupby",
      "Python and Rust FFI",
      "Rust lifetimes",
      "Rust borrow checker",
      "Trip to Kyoto",
    ];
    const themes = themesFromTitles(titles);
    expect(themes[0]).toEqual({ topic: "Python", count: 3 });
    expect(themes[1]).toEqual({ topic: "Rust", count: 2 });
    const total = themes.reduce((a, t) => a + t.count, 0);
    expect(total).toBeLessThanOrEqual(titles.length);
  });

  it("ignores filler words that every title shares", () => {
    const themes = themesFromTitles(["Help with resume", "Help with taxes", "Help writing a resume"]);
    expect(themes.map((t) => t.topic)).toEqual(["Resume"]);
  });

  it("doesn't turn a stock phrase into a fake theme", () => {
    const themes = themesFromTitles([
      "Explain like I am five: black holes",
      "Explain like I am five: inflation",
      "Explain like I am five: vaccines",
    ]);
    expect(themes).toEqual([]);
  });

  it("keeps labels within 22 characters", () => {
    const themes = themesFromTitles(["Supercalifragilisticexpialidocious words", "Supercalifragilisticexpialidocious again"]);
    expect(themes[0].topic.length).toBeLessThanOrEqual(22);
  });
});

describe("catchphraseFromTitles", () => {
  it("finds a phrase repeated across three or more titles", () => {
    const c = catchphraseFromTitles([
      "Explain like I'm five: tides",
      "Explain like I'm five: taxes",
      "Explain like I'm five: GPUs",
      "Bread",
    ]);
    expect(c).toEqual({ phrase: "explain like I'm five", count: 3 });
  });

  it("keeps the word 'I' and the whole phrase, however long", () => {
    const c = catchphraseFromTitles([
      "Explain like I am five: black holes",
      "Explain like I am five: inflation",
      "Explain like I am five: vaccines",
    ]);
    expect(c).toEqual({ phrase: "explain like I am five", count: 3 });
  });

  it("returns null when nothing clearly repeats", () => {
    expect(catchphraseFromTitles(["One thing", "Another thing entirely", "Third"])).toBeNull();
  });
});
