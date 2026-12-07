"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { WrappedData } from "@/lib/wrapped/types";
import { compact, hours, money, plural, times, whole } from "@/lib/wrapped/format";
import { hourLabel, MONTH_NAMES, prettyDay, WEEKDAY_NAMES } from "@/lib/wrapped/time";
import { ShareSlide } from "@/components/wrapped/share-slide";

/** Seconds each card stays up before advancing on its own. */
const SLIDE_SECONDS = 7;

const THEMES: [string, string, string][] = [
  ["#1a0b2e", "#4a1d6b", "#c2410c"],
  ["#022c22", "#065f46", "#84cc16"],
  ["#172554", "#1d4ed8", "#38bdf8"],
  ["#4a044e", "#be185d", "#fb7185"],
  ["#1c1917", "#7c2d12", "#f59e0b"],
  ["#0f172a", "#4338ca", "#e879f9"],
];

export interface Slide {
  key: string;
  content: ReactNode;
  /** The last card waits for the person instead of auto-advancing. */
  hold?: boolean;
}

// ─── Building blocks ──────────────────────────────────────────────────────

function In({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <div className={`wr-in ${className}`} style={{ animationDelay: `${delay}s` }}>
      {children}
    </div>
  );
}

function Kicker({ children }: { children: ReactNode }) {
  return <p className="text-sm font-semibold uppercase tracking-[0.25em] text-white/70">{children}</p>;
}

function Big({ children, size = "text-[22vw] sm:text-[9.5rem]" }: { children: ReactNode; size?: string }) {
  return <p className={`${size} font-extrabold leading-[0.9] tracking-tight`}>{children}</p>;
}

function Line({ children }: { children: ReactNode }) {
  return <p className="text-xl font-medium leading-snug text-white/90 sm:text-2xl">{children}</p>;
}

function Note({ children }: { children: ReactNode }) {
  return <p className="text-sm leading-relaxed text-white/60">{children}</p>;
}

function Quote({ children }: { children: ReactNode }) {
  return (
    <blockquote className="rounded-3xl bg-white/10 p-5 text-xl font-semibold leading-snug sm:text-2xl">
      “{children}”
    </blockquote>
  );
}

/** Counts up from 0 on mount; jumps straight there for reduced motion. */
export function Count({ to, format = whole }: { to: number; format?: (n: number) => string }) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce || to === 0) {
      setValue(to);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 1300);
      setValue(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{format(value)}</>;
}

function Bars({ values, highlight, labels }: { values: number[]; highlight: number; labels?: string[] }) {
  const max = Math.max(1, ...values);
  return (
    <div>
      <div className="flex h-40 items-end gap-[3px]">
        {values.map((v, i) => (
          <div
            key={i}
            className="wr-bar flex-1 rounded-t-md"
            style={{
              height: `${Math.max(3, (v / max) * 100)}%`,
              background: i === highlight ? "#ffffff" : "rgba(255,255,255,0.28)",
              animationDelay: `${0.3 + i * 0.03}s`,
            }}
          />
        ))}
      </div>
      {labels && (
        <div className="mt-2 flex justify-between text-xs font-medium text-white/60">
          {labels.map((l, i) => (
            <span key={i}>{l}</span>
          ))}
        </div>
      )}
    </div>
  );
}

function RankList({ rows }: { rows: { name: string; value: string; share: number }[] }) {
  return (
    <ol className="space-y-3">
      {rows.map((r, i) => (
        <In key={r.name} delay={0.35 + i * 0.12}>
          <li className="relative overflow-hidden rounded-2xl bg-white/10 px-4 py-3">
            <span
              className="wr-fill absolute inset-y-0 left-0 bg-white/15"
              style={{ width: `${Math.max(6, r.share * 100)}%`, animationDelay: `${0.5 + i * 0.12}s` }}
            />
            <span className="relative flex items-baseline justify-between gap-3">
              <span className="truncate text-lg font-bold">
                <span className="mr-2 text-white/50">{i + 1}</span>
                {r.name}
              </span>
              <span className="shrink-0 text-sm font-semibold text-white/80">{r.value}</span>
            </span>
          </li>
        </In>
      ))}
    </ol>
  );
}

const HOUR_TICKS = ["12a", "6a", "12p", "6p", "11p"];

// ─── Slides ───────────────────────────────────────────────────────────────

export function buildSlides(d: WrappedData, onReplay: () => void): Slide[] {
  const s: Slide[] = [];
  const add = (key: string, content: ReactNode, hold = false) => s.push({ key, content, hold });
  const code = d.source === "code";

  add(
    "intro",
    <>
      <In><Kicker>{code ? "Claude Code" : "claude.ai"} · Wrapped</Kicker></In>
      <In delay={0.15}><Big size="text-[34vw] sm:text-[13rem]">{d.year}</Big></In>
      <In delay={0.35}><Line>Your year with Claude, in a few taps.</Line></In>
      <In delay={0.6}><Note>Tap to continue · hold to pause</Note></In>
    </>,
  );

  if (code && d.hoursTogether !== undefined) {
    add(
      "hours",
      <>
        <In><Kicker>Time together</Kicker></In>
        <In delay={0.15}><Big><Count to={d.hoursTogether} format={hours} /></Big></In>
        <In delay={0.3}><Line>hours of you and Claude, side by side, across {plural(d.sittings ?? 0, "sitting")}.</Line></In>
        {d.claudeHours !== undefined && d.claudeHours > 0 && (
          <In delay={0.55}>
            <Note>
              {d.claudeHours > d.hoursTogether * 1.05
                ? `Claude itself put in ${hours(d.claudeHours)} hours — more than your time together, because parallel sessions and background runs add up.`
                : d.claudeHours >= d.hoursTogether * 0.9
                  ? `Claude was hard at work for almost all of it — ${hours(d.claudeHours)} hours of actual working time.`
                  : `Claude was actively working for ${hours(d.claudeHours)} of those hours. The rest was you reading, thinking and typing.`}
            </Note>
          </In>
        )}
      </>,
    );
  }

  if (!code && d.chats !== undefined) {
    add(
      "chats",
      <>
        <In><Kicker>Conversations</Kicker></In>
        <In delay={0.15}><Big><Count to={d.chats} /></Big></In>
        <In delay={0.3}><Line>chats this year, and {plural(d.messages ?? 0, "message")} from you.</Line></In>
      </>,
    );
  }

  add(
    "days",
    <>
      <In><Kicker>Showing up</Kicker></In>
      <In delay={0.15}><Big><Count to={d.activeDays} /></Big></In>
      <In delay={0.3}><Line>days you and Claude talked.</Line></In>
      {d.streak.days > 1 && d.streak.start && d.streak.end && (
        <In delay={0.55}>
          <div className="rounded-3xl bg-white/10 p-5">
            <p className="text-5xl font-extrabold">{d.streak.days} days</p>
            <p className="mt-1 text-white/80">
              your longest streak, {prettyDay(d.streak.start)} – {prettyDay(d.streak.end)}
            </p>
          </div>
        </In>
      )}
    </>,
  );

  if (code && d.firstPrompt) {
    add(
      "first",
      <>
        <In><Kicker>Where it started</Kicker></In>
        <In delay={0.15}><Line>Your first prompt of {d.year}, on {prettyDay(d.firstPrompt.dayKey)}:</Line></In>
        <In delay={0.35}><Quote>{d.firstPrompt.text}</Quote></In>
      </>,
    );
  }
  if (!code && d.firstChat) {
    add(
      "first",
      <>
        <In><Kicker>Where it started</Kicker></In>
        <In delay={0.15}><Line>Your first chat of {d.year}, on {prettyDay(d.firstChat.dayKey)}:</Line></In>
        <In delay={0.35}><Quote>{d.firstChat.title}</Quote></In>
      </>,
    );
  }

  add(
    "rhythm",
    <>
      <In><Kicker>Your rhythm</Kicker></In>
      <In delay={0.15}><Big size="text-[19vw] sm:text-[7.5rem]">{hourLabel(d.peakHour)}</Big></In>
      <In delay={0.3}><Line>was your peak hour. {WEEKDAY_NAMES[d.peakWeekday]}s were your day.</Line></In>
      <In delay={0.45}><Bars values={d.hourHistogram} highlight={d.peakHour} labels={HOUR_TICKS} /></In>
    </>,
  );

  add(
    "months",
    <>
      <In><Kicker>Your busiest month</Kicker></In>
      <In delay={0.15}><Big size="text-[17vw] sm:text-[6.5rem]">{MONTH_NAMES[d.busiestMonth]}</Big></In>
      {d.busiestDay && (
        <In delay={0.3}>
          <Line>
            Your biggest day was {prettyDay(d.busiestDay.dayKey)}, with{" "}
            {plural(d.busiestDay.count, code ? "prompt" : "message")}.
          </Line>
        </In>
      )}
      <In delay={0.45}><Bars values={d.monthHistogram} highlight={d.busiestMonth} labels={["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"]} /></In>
    </>,
  );

  if (code && d.projects?.length) {
    const max = d.projects[0].prompts || 1;
    add(
      "projects",
      <>
        <In><Kicker>Where you built</Kicker></In>
        <In delay={0.15}><Line>
              {plural(d.projectCount ?? d.projects.length, "project")} this year.{" "}
              {(d.projectCount ?? 0) > d.projects.length ? `Your top ${d.projects.length}:` : "Here's where the time went:"}
            </Line></In>
        <RankList
          rows={d.projects.map((p) => ({
            name: p.name,
            value: `${hours(p.hours)}h · ${whole(p.prompts)} prompts`,
            share: p.prompts / max,
          }))}
        />
      </>,
    );
  }

  if (!code && d.topics?.length) {
    const max = d.topics[0].count || 1;
    add(
      "topics",
      <>
        <In><Kicker>What you talked about</Kicker></In>
        <In delay={0.15}><Line>The themes that kept coming back in your chat titles:</Line></In>
        <RankList rows={d.topics.map((t) => ({ name: t.name, value: plural(t.count, "chat"), share: t.count / max }))} />
      </>,
    );
  }

  if (code && d.tools?.length && d.toolCalls) {
    const max = d.tools[0].count || 1;
    add(
      "tools",
      <>
        <In><Kicker>Claude&apos;s toolbox</Kicker></In>
        <In delay={0.15}><Big size="text-[19vw] sm:text-[7.5rem]"><Count to={d.toolCalls} format={compact} /></Big></In>
        <In delay={0.3}><Line>times Claude reached for a tool. Its favourites:</Line></In>
        <RankList rows={d.tools.slice(0, 5).map((t) => ({ name: t.name, value: whole(t.count), share: t.count / max }))} />
      </>,
    );
  }

  if (code && d.favoriteModel && d.models?.length) {
    const total = d.models.reduce((a, m) => a + m.messages, 0) || 1;
    add(
      "models",
      <>
        <In><Kicker>Your favourite model</Kicker></In>
        <In delay={0.15}><Big size="text-[17vw] sm:text-[6.5rem]">{d.favoriteModel}</Big></In>
        <In delay={0.3}><Line>wrote {Math.round((d.models[0].messages / total) * 100)}% of Claude&apos;s replies to you.</Line></In>
        {d.models.length > 1 && (
          <RankList
            rows={d.models.slice(0, 4).map((m) => ({
              name: m.name,
              value: plural(m.messages, "reply", "replies"),
              share: m.messages / d.models![0].messages,
            }))}
          />
        )}
      </>,
    );
  }

  if (code && d.tokens && d.tokens.total > 0) {
    add(
      "value",
      <>
        <In><Kicker>By the numbers</Kicker></In>
        <In delay={0.15}><Big size="text-[19vw] sm:text-[7.5rem]"><Count to={d.tokens.total} format={compact} /></Big></In>
        <In delay={0.3}><Line>tokens flowed between you — {compact(d.tokens.output)} of them written by Claude.</Line></In>
        {d.apiCost !== undefined && d.apiCost > 0 && (
          <In delay={0.55}>
            <div className="rounded-3xl bg-white/10 p-5">
              <p className="text-5xl font-extrabold">
                <Count to={d.apiCost} format={money} />
              </p>
              <p className="mt-1 text-white/85">
                is what that would cost at API list prices.
                {d.plan &&
                  (d.plan.multiplier >= 1 ? (
                    <>
                      {" "}On {d.plan.name}, that&apos;s <strong>{times(d.plan.multiplier)}</strong> the{" "}
                      {money(d.plan.paid)} you paid over {plural(d.plan.months, "month")}.
                    </>
                  ) : (
                    <>
                      {" "}That&apos;s {Math.max(1, Math.round(d.plan.multiplier * 100))}% of the {money(d.plan.paid)} your{" "}
                      {d.plan.name} plan cost over {plural(d.plan.months, "month")} — pay-as-you-go would have been cheaper.
                    </>
                  ))}
              </p>
            </div>
          </In>
        )}
        <In delay={0.75}>
          <Note>
            An equivalent for perspective, not a bill. Cache writes counted at the 5-minute rate.
            {d.unpricedTokens ? ` ${compact(d.unpricedTokens)} tokens from models without a public price are left out.` : ""}
          </Note>
        </In>
      </>,
    );
  }

  if (code && d.longestSitting && d.longestSitting.minutes >= 10) {
    add(
      "sitting",
      <>
        <In><Kicker>Your longest sitting</Kicker></In>
        <In delay={0.15}>
          <Big size="text-[19vw] sm:text-[7.5rem]">
            {d.longestSitting.minutes >= 120 ? `${hours(d.longestSitting.minutes / 60)}h` : `${d.longestSitting.minutes}m`}
          </Big>
        </In>
        <In delay={0.3}><Line>on {prettyDay(d.longestSitting.dayKey)}. It began with:</Line></In>
        <In delay={0.5}><Quote>{d.longestSitting.prompt}</Quote></In>
      </>,
    );
  }

  if (!code && d.longestChat) {
    add(
      "longest-chat",
      <>
        <In><Kicker>Your deepest conversation</Kicker></In>
        <In delay={0.15}><Big size="text-[19vw] sm:text-[7.5rem]"><Count to={d.longestChat.messages} /></Big></In>
        <In delay={0.3}><Line>messages from you in one chat:</Line></In>
        <In delay={0.5}><Quote>{d.longestChat.title}</Quote></In>
      </>,
    );
  }

  if (!code && d.catchphrase) {
    add(
      "catchphrase",
      <>
        <In><Kicker>Your catchphrase</Kicker></In>
        <In delay={0.2}><Quote>{d.catchphrase.phrase}</Quote></In>
        <In delay={0.4}><Line>showed up in {plural(d.catchphrase.count, "chat title")}.</Line></In>
      </>,
    );
  }

  if (code && d.latestPrompt && d.latestPrompt.text !== d.firstPrompt?.text) {
    add(
      "latest",
      <>
        <In><Kicker>And most recently</Kicker></In>
        <In delay={0.15}><Line>On {prettyDay(d.latestPrompt.dayKey)} you asked:</Line></In>
        <In delay={0.35}><Quote>{d.latestPrompt.text}</Quote></In>
      </>,
    );
  }

  add(
    "personality",
    <>
      <In><Kicker>Your Claude personality</Kicker></In>
      <In delay={0.25}><Big size="text-[15vw] sm:text-[5.8rem]">{d.archetype.title}</Big></In>
      <In delay={0.55}><Line>{d.archetype.line}</Line></In>
    </>,
  );

  add("share", <ShareSlide data={d} onReplay={onReplay} />, true);
  return s;
}

// ─── Player ───────────────────────────────────────────────────────────────

export function Story({ data, onClose }: { data: WrappedData; onClose: () => void }) {
  const [round, setRound] = useState(0);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const pressStart = useRef(0);

  const replay = useCallback(() => {
    setIndex(0);
    setRound((r) => r + 1);
  }, []);
  const slides = buildSlides(data, replay);
  const slide = slides[index];
  const theme = THEMES[index % THEMES.length];

  const next = useCallback(() => setIndex((i) => Math.min(i + 1, slides.length - 1)), [slides.length]);
  const prev = useCallback(() => setIndex((i) => Math.max(i - 1, 0)), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        next();
      } else if (e.key === "ArrowLeft") {
        prev();
      } else if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, onClose]);

  // Taps navigate; a press longer than a beat just pauses while held.
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button, a, [data-interactive]")) return;
    pressStart.current = performance.now();
    setPaused(true);
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (!pressStart.current) return;
    const held = performance.now() - pressStart.current;
    pressStart.current = 0;
    setPaused(false);
    if (held > 250) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    if (e.clientX - rect.left < rect.width * 0.3) prev();
    else if (!slide.hold) next();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black" role="dialog" aria-label="Your Claude Wrapped">
      <div
        className="relative h-[100dvh] w-full select-none overflow-hidden text-white sm:h-[min(100dvh,920px)] sm:w-auto sm:aspect-[9/16] sm:rounded-[2rem]"
        style={{
          background: `radial-gradient(120% 80% at 100% 0%, ${theme[2]}cc 0%, transparent 55%), linear-gradient(160deg, ${theme[0]} 0%, ${theme[1]} 70%)`,
          transition: "background 0.6s ease",
        }}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          pressStart.current = 0;
          setPaused(false);
        }}
      >
        {/* Progress — the active bar's animation is the slide timer. */}
        <div className="absolute inset-x-0 top-0 z-10 flex gap-1 px-3 pt-3">
          {slides.map((sl, i) => (
            <div key={sl.key} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
              {i < index && <div className="h-full w-full bg-white" />}
              {i === index && (
                <div
                  key={`${round}-${index}`}
                  className="wr-progress h-full bg-white"
                  style={{
                    animationDuration: `${SLIDE_SECONDS}s`,
                    animationPlayState: paused || sl.hold ? "paused" : "running",
                    width: sl.hold ? "100%" : undefined,
                  }}
                  onAnimationEnd={next}
                />
              )}
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-6 z-20 rounded-full bg-black/25 px-3 py-1.5 text-sm font-semibold backdrop-blur hover:bg-black/40"
        >
          ✕
        </button>

        {/* my-auto centres short cards but lets tall ones scroll from the top. */}
        <div key={`${round}-${slide.key}`} className="flex h-full flex-col overflow-y-auto px-7 pb-10 pt-16 sm:px-9">
          <div className="my-auto flex flex-col gap-5">{slide.content}</div>
        </div>

        <p className="sr-only" aria-live="polite">
          Card {index + 1} of {slides.length}
        </p>
      </div>
    </div>
  );
}
