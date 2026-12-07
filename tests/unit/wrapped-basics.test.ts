import { describe, it, expect } from "vitest";
import { costOf, normalizeModelId, prettyModel, rateFor } from "@/lib/wrapped/pricing";
import { hourLabel, localParts, longestStreak } from "@/lib/wrapped/time";
import { pickArchetype } from "@/lib/wrapped/archetype";

describe("rateFor", () => {
  it("matches the longest prefix, so newer versions never take older prices", () => {
    expect(rateFor("claude-opus-4-8")?.input).toBe(5);
    expect(rateFor("claude-opus-4-1-20250805")?.input).toBe(15);
    expect(rateFor("claude-opus-4-20250514")?.input).toBe(15);
    expect(rateFor("claude-opus-5-5")?.input).toBe(4);
    expect(rateFor("claude-opus-5")?.input).toBe(5);
    expect(rateFor("claude-fable-5-2")?.input).toBe(8);
    expect(rateFor("claude-fable-5")?.input).toBe(10);
  });

  it("uses the explicit cache-read prices that break the 0.1x rule", () => {
    expect(rateFor("claude-opus-5-5")?.cacheRead).toBe(0.2);
    expect(rateFor("claude-sonnet-5-5")?.cacheRead).toBe(0.1);
    expect(rateFor("claude-fable-5")?.cacheRead).toBe(1);
    expect(rateFor("claude-fable-5-1")?.cacheRead).toBe(0.25);
    expect(rateFor("claude-opus-4-8")?.cacheRead).toBeCloseTo(0.5);
  });

  it("counts cache writes at the 5-minute rate", () => {
    expect(rateFor("claude-opus-4-8")?.cacheWrite).toBe(6.25);
    expect(rateFor("claude-sonnet-4-6")?.cacheWrite).toBe(3.75);
  });

  it("prices Haiku 5.5 by prompt size", () => {
    expect(rateFor("claude-haiku-5-5", 50_000)?.input).toBe(0.1);
    expect(rateFor("claude-haiku-5-5", 150_000)?.input).toBe(0.5);
  });

  it("understands cloud-provider and context-suffixed ids", () => {
    expect(normalizeModelId("us.anthropic.claude-opus-4-8")).toBe("claude-opus-4-8");
    expect(normalizeModelId("claude-opus-4-5@20251101")).toBe("claude-opus-4-5");
    expect(normalizeModelId("claude-sonnet-4-6[1m]")).toBe("claude-sonnet-4-6");
    expect(rateFor("global.anthropic.claude-fable-5-2")?.input).toBe(8);
  });

  it("returns null for models it has no price for", () => {
    expect(rateFor("gpt-4o")).toBeNull();
    expect(rateFor("<synthetic>")).toBeNull();
  });
});

describe("costOf", () => {
  it("adds every token class at its own rate", () => {
    // Opus 4.8: 5 in, 25 out, 6.25 write, 0.5 read — per million.
    const cost = costOf("claude-opus-4-8", {
      input: 1_000_000,
      output: 1_000_000,
      cacheWrite: 1_000_000,
      cacheRead: 1_000_000,
    });
    expect(cost).toBeCloseTo(5 + 25 + 6.25 + 0.5, 6);
  });

  it("doubles the price for fast mode", () => {
    const u = { input: 1_000_000, output: 0, cacheWrite: 0, cacheRead: 0 };
    expect(costOf("claude-opus-5-5", { ...u, speed: "fast" })).toBeCloseTo(8);
    expect(costOf("claude-opus-5-5", { ...u, speed: "standard" })).toBeCloseTo(4);
  });

  it("is null, not zero, for an unknown model", () => {
    expect(costOf("mystery-model", { input: 10, output: 10, cacheWrite: 0, cacheRead: 0 })).toBeNull();
  });
});

describe("prettyModel", () => {
  it("names modern and legacy ids", () => {
    expect(prettyModel("claude-opus-4-8")).toBe("Opus 4.8");
    expect(prettyModel("claude-opus-5")).toBe("Opus 5");
    expect(prettyModel("claude-fable-5-2")).toBe("Fable 5.2");
    expect(prettyModel("claude-sonnet-4-5-20250929")).toBe("Sonnet 4.5");
    expect(prettyModel("claude-opus-4-20250514")).toBe("Opus 4");
    expect(prettyModel("claude-3-5-sonnet-20241022")).toBe("Sonnet 3.5");
    expect(prettyModel("claude-3-haiku-20240307")).toBe("Haiku 3");
    expect(prettyModel("us.anthropic.claude-haiku-4-5")).toBe("Haiku 4.5");
  });
});

describe("time helpers", () => {
  it("reads calendar parts in the given time zone", () => {
    const ms = Date.parse("2026-12-31T20:00:00Z");
    expect(localParts(ms, "UTC")).toMatchObject({ year: 2026, hour: 20, dayKey: "2026-12-31" });
    // 01:30 the next day in India — a different year entirely.
    expect(localParts(ms, "Asia/Kolkata")).toMatchObject({ year: 2027, hour: 1, dayKey: "2027-01-01" });
  });

  it("numbers weekdays from Monday", () => {
    expect(localParts(Date.parse("2026-12-07T12:00:00Z"), "UTC").weekday).toBe(0); // a Monday
    expect(localParts(Date.parse("2026-12-13T12:00:00Z"), "UTC").weekday).toBe(6); // a Sunday
  });

  it("finds the longest streak across a month boundary", () => {
    const s = longestStreak(["2026-01-30", "2026-01-31", "2026-02-01", "2026-02-03", "2026-02-01"]);
    expect(s).toEqual({ days: 3, start: "2026-01-30", end: "2026-02-01" });
    expect(longestStreak([])).toEqual({ days: 0, start: null, end: null });
  });

  it("labels hours like a person would say them", () => {
    expect(hourLabel(0)).toBe("12 a.m.");
    expect(hourLabel(1)).toBe("1 a.m.");
    expect(hourLabel(12)).toBe("12 p.m.");
    expect(hourLabel(23)).toBe("11 p.m.");
  });
});

describe("pickArchetype", () => {
  const flat = (n: number) => new Array(24).fill(n);

  it("spots a night owl", () => {
    const h = flat(0);
    h[1] = 50;
    h[14] = 10;
    const a = pickArchetype({ hourHistogram: h, streakDays: 3, activeDays: 20, peakHour: 1 });
    expect(a.title).toBe("The Night Owl");
    expect(a.line).toContain("83%");
  });

  it("names a delegator from their tool use", () => {
    const a = pickArchetype({
      hourHistogram: flat(1),
      streakDays: 2,
      activeDays: 10,
      peakHour: 14,
      tools: [{ name: "Task", count: 40 }, { name: "Read", count: 60 }],
      toolCalls: 100,
    });
    expect(a.title).toBe("The Delegator");
    expect(a.line).toContain("40");
  });

  it("finds a deep diver in long chats", () => {
    const a = pickArchetype({
      hourHistogram: flat(1),
      streakDays: 2,
      activeDays: 10,
      peakHour: 14,
      chats: 10,
      messages: 150,
    });
    expect(a.title).toBe("The Deep Diver");
  });

  it("never doubles the period after an hour label", () => {
    for (let peak = 0; peak < 24; peak++) {
      const h = flat(0);
      h[peak] = 10;
      const a = pickArchetype({ hourHistogram: h, streakDays: 1, activeDays: 3, peakHour: peak });
      expect(a.line).not.toMatch(/\.\./);
    }
  });

  it("always returns a title starting with 'The' and a line under 120 chars", () => {
    const a = pickArchetype({ hourHistogram: flat(0), streakDays: 0, activeDays: 0, peakHour: 0 });
    expect(a.title.startsWith("The ")).toBe(true);
    expect(a.line.length).toBeLessThanOrEqual(120);
  });
});
