"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { DEFAULT_PLAN, PLANS, type PlanChoice } from "@/lib/wrapped/code-logs";
import { chatYears, computeChatWrapped } from "@/lib/wrapped/chats";
import { browserTimeZone } from "@/lib/wrapped/time";
import type { WrappedData } from "@/lib/wrapped/types";
import { loadFiles, LoadError, type Loaded, type Progress } from "@/components/wrapped/load-files";
import { Story } from "@/components/wrapped/story";
import { DISPLAY_FONT } from "@/components/wrapped/posters";

type Phase =
  | { name: "pick" }
  | { name: "reading"; progress: Progress }
  | { name: "ready"; loaded: Loaded }
  | { name: "playing"; loaded: Loaded; data: WrappedData };

const FONT_HREF =
  "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&display=swap";

export function WrappedApp() {
  const [phase, setPhase] = useState<Phase>({ name: "pick" });
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [plan, setPlan] = useState<PlanChoice>(DEFAULT_PLAN);
  const [year, setYear] = useState<number | null>(null);
  const folderRef = useRef<HTMLInputElement>(null);
  const filesRef = useRef<HTMLInputElement>(null);
  const tz = useMemo(() => browserTimeZone(), []);

  const read = useCallback(
    async (list: FileList | File[] | null) => {
      const files = list ? Array.from(list) : [];
      if (!files.length) return;
      setError(null);
      setPhase({ name: "reading", progress: { done: 0, total: 1, label: "Starting…" } });
      try {
        const loaded = await loadFiles(files, (progress) => setPhase({ name: "reading", progress }));
        const years = loaded.kind === "code" ? loaded.acc.years(tz) : chatYears(loaded.records, tz);
        if (!years.length) {
          throw new LoadError(
            loaded.kind === "code"
              ? "Those logs don't contain any prompts you typed. Make sure you picked ~/.claude/projects (or files from inside it)."
              : "That export has no conversations with dates in it.",
          );
        }
        const current = new Date().getFullYear();
        setYear(years.includes(current) ? current : years[0]);
        setPhase({ name: "ready", loaded });
      } catch (e) {
        setError(e instanceof LoadError ? e.message : "Something went wrong reading those files. Try again with the folder or the .zip.");
        setPhase({ name: "pick" });
      } finally {
        if (folderRef.current) folderRef.current.value = "";
        if (filesRef.current) filesRef.current.value = "";
      }
    },
    [tz],
  );

  const years = useMemo(() => {
    if (phase.name !== "ready" && phase.name !== "playing") return [];
    const l = phase.loaded;
    return l.kind === "code" ? l.acc.years(tz) : chatYears(l.records, tz);
  }, [phase, tz]);

  function play() {
    if (phase.name !== "ready" || year === null) return;
    const l = phase.loaded;
    const data = l.kind === "code" ? l.acc.compute(year, tz, plan) : computeChatWrapped(l.records, year, tz);
    if (!data) {
      setError(`Nothing found for ${year}.`);
      return;
    }
    setPhase({ name: "playing", loaded: l, data });
  }

  const currentYear = new Date().getFullYear();

  return (
    <main
      className="relative z-[61] min-h-[100dvh] bg-[#0b0614] text-white"
      style={{ fontFamily: `${DISPLAY_FONT}, system-ui, sans-serif` }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        read(e.dataTransfer?.files ?? null);
      }}
    >
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href={FONT_HREF} />

      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{
          background:
            "radial-gradient(60% 50% at 85% 10%, rgba(249,115,22,0.35), transparent 60%), radial-gradient(60% 60% at 0% 100%, rgba(124,58,237,0.45), transparent 60%)",
        }}
      />

      <div className="relative mx-auto flex max-w-3xl flex-col px-5 pb-16 pt-6 sm:px-8">
        <header className="flex items-center justify-between">
          <Link href="/" className="text-sm font-semibold text-white/70 hover:text-white">
            ← Library
          </Link>
          <span className="rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-bold text-emerald-200 ring-1 ring-emerald-300/30">Free · no sign-up</span>
        </header>

        <section className="pt-14 sm:pt-20">
          <p className="wr-in text-sm font-semibold uppercase tracking-[0.3em] text-orange-300">Claude Wrapped</p>
          <h1 className="wr-in mt-3 text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-7xl" style={{ animationDelay: "0.1s" }}>
            Your year with Claude, wrapped.
          </h1>
          <p className="wr-in mt-5 max-w-xl text-lg text-white/75" style={{ animationDelay: "0.2s" }}>
            Hours together, streaks, your peak hour, projects, tools, models and your Claude personality — as a
            tap-through story with posters to share.
          </p>
          <ul className="wr-in mt-5 space-y-1.5 text-sm text-emerald-300" style={{ animationDelay: "0.3s" }}>
            <li className="flex items-start gap-2">
              <span aria-hidden>✓</span>
              <span>Free for everyone — no account, no API key, no payment, ever.</span>
            </li>
            <li className="flex items-start gap-2">
              <span aria-hidden>🔒</span>
              <span>
                Your files never leave this browser. Nothing is uploaded — this page reads them on your device and
                builds the story right here.
              </span>
            </li>
          </ul>
        </section>

        {error && (
          <p role="alert" className="mt-8 rounded-2xl bg-rose-500/15 px-4 py-3 text-sm text-rose-200 ring-1 ring-rose-400/30">
            {error}
          </p>
        )}

        {phase.name === "pick" && (
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            <SourceCard
              badge="Claude Code"
              title="From your session logs"
              body={
                <>
                  Pick your <code className="rounded bg-white/10 px-1">~/.claude/projects</code> folder.
                  <span className="mt-2 block text-white/55">
                    On a Mac the folder is hidden: press <kbd className="rounded bg-white/10 px-1">⌘ ⇧ .</kbd> in the picker
                    to show it. Or zip it first:
                  </span>
                  <code className="mt-2 block break-all rounded-lg bg-black/30 px-2 py-1.5 text-xs text-orange-200">
                    cd ~/.claude && zip -r ~/Desktop/claude-projects.zip projects
                  </code>
                </>
              }
              actions={
                <>
                  <button type="button" onClick={() => folderRef.current?.click()} className="rounded-full bg-white px-4 py-2 text-sm font-bold text-black hover:scale-[1.03]">
                    Choose folder
                  </button>
                  <button type="button" onClick={() => filesRef.current?.click()} className="rounded-full bg-white/15 px-4 py-2 text-sm font-bold hover:bg-white/25">
                    Choose .zip / files
                  </button>
                </>
              }
            />
            <SourceCard
              badge="claude.ai"
              title="From your chat export"
              body={
                <>
                  In claude.ai open <strong>Settings → Privacy → Export data</strong>. When the email arrives, download the
                  .zip and pick it here (or the <code className="rounded bg-white/10 px-1">conversations.json</code> inside).
                  <span className="mt-2 block text-white/55">
                    Shows chats, streaks, peak hour and themes. Hours and cost aren&apos;t in the export, so they&apos;re skipped.
                  </span>
                </>
              }
              actions={
                <button type="button" onClick={() => filesRef.current?.click()} className="rounded-full bg-white px-4 py-2 text-sm font-bold text-black hover:scale-[1.03]">
                  Choose export
                </button>
              }
            />
            <p className="text-center text-xs text-white/50 sm:col-span-2">…or drop a folder, .zip or files anywhere on this page.</p>
          </div>
        )}

        {phase.name === "reading" && (
          <div className="mt-12 rounded-3xl bg-white/[0.07] p-6 ring-1 ring-white/10" role="status">
            <p className="text-lg font-bold">{phase.progress.label}</p>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-orange-400 to-fuchsia-400 transition-[width] duration-200"
                style={{ width: `${Math.min(100, Math.round((phase.progress.done / Math.max(1, phase.progress.total)) * 100))}%` }}
              />
            </div>
            <p className="mt-3 text-sm text-white/60">Reading on your device — big histories can take a little while.</p>
          </div>
        )}

        {(phase.name === "ready" || phase.name === "playing") && year !== null && (
          <div className="mt-12 rounded-3xl bg-white/[0.07] p-6 ring-1 ring-white/10">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-orange-300">
              {phase.loaded.kind === "code"
                ? `Found ${phase.loaded.files} session file${phase.loaded.files === 1 ? "" : "s"}`
                : `Found ${phase.loaded.records.length} conversations`}
            </p>
            {!years.includes(currentYear) && (
              <p className="mt-2 text-sm text-white/70">Nothing from {currentYear} in there yet — here&apos;s {years[0]} instead.</p>
            )}

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-sm font-semibold text-white/80">
                Year
                <select
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  className="rounded-xl bg-white/10 px-3 py-2.5 text-base font-bold text-white ring-1 ring-white/15"
                >
                  {years.map((y) => (
                    <option key={y} value={y} className="text-black">
                      {y}
                    </option>
                  ))}
                </select>
              </label>

              {phase.loaded.kind === "code" && (
                <label className="flex flex-col gap-1.5 text-sm font-semibold text-white/80">
                  Your plan <span className="font-normal text-white/50">(for the value card)</span>
                  <select
                    value={plan.name}
                    onChange={(e) => setPlan(PLANS.find((p) => p.name === e.target.value) ?? DEFAULT_PLAN)}
                    className="rounded-xl bg-white/10 px-3 py-2.5 text-base font-bold text-white ring-1 ring-white/15"
                  >
                    {PLANS.map((p) => (
                      <option key={p.name} value={p.name} className="text-black">
                        {p.monthlyUsd ? `${p.name} · $${p.monthlyUsd}/mo` : p.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            <p className="mt-4 text-xs text-white/50">Times shown in {tz}.</p>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={play}
                className="rounded-full bg-gradient-to-r from-orange-400 to-fuchsia-500 px-7 py-3 text-base font-extrabold text-white shadow-lg shadow-fuchsia-900/40 transition hover:scale-[1.03]"
              >
                ▶ Play my Wrapped
              </button>
              <button
                type="button"
                onClick={() => {
                  setPhase({ name: "pick" });
                  setError(null);
                }}
                className="rounded-full bg-white/10 px-5 py-3 text-sm font-semibold hover:bg-white/20"
              >
                Use different files
              </button>
            </div>
          </div>
        )}

        <footer className="mt-16 space-y-1 text-xs text-white/40">
          <p>
            API value uses Anthropic&apos;s list prices as of November 2026 — an equivalent for perspective, not a bill.
          </p>
          <p>Free and open to everyone. An unofficial fan project, not affiliated with or endorsed by Anthropic.</p>
        </footer>
      </div>

      <input
        ref={folderRef}
        type="file"
        hidden
        multiple
        onChange={(e) => read(e.target.files)}
        data-testid="wrapped-folder"
        {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
      />
      <input
        ref={filesRef}
        type="file"
        hidden
        multiple
        accept=".zip,.json,.jsonl,application/zip,application/json"
        onChange={(e) => read(e.target.files)}
        data-testid="wrapped-files"
      />

      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-[65] flex items-center justify-center bg-fuchsia-500/10 backdrop-blur-sm">
          <div className="rounded-3xl border-2 border-dashed border-white/60 bg-black/50 px-10 py-8 text-lg font-bold">
            Drop to read it locally ✦
          </div>
        </div>
      )}

      {phase.name === "playing" && (
        <Story data={phase.data} onClose={() => setPhase({ name: "ready", loaded: phase.loaded })} />
      )}
    </main>
  );
}

function SourceCard({
  badge,
  title,
  body,
  actions,
}: {
  badge: string;
  title: string;
  body: React.ReactNode;
  actions: React.ReactNode;
}) {
  return (
    <div className="wr-in flex flex-col rounded-3xl bg-white/[0.07] p-6 ring-1 ring-white/10" style={{ animationDelay: "0.35s" }}>
      <span className="w-fit rounded-full bg-orange-400/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-orange-200">
        {badge}
      </span>
      <h2 className="mt-3 text-2xl font-extrabold">{title}</h2>
      <div className="mt-2 flex-1 text-sm leading-relaxed text-white/75">{body}</div>
      <div className="mt-5 flex flex-wrap gap-2">{actions}</div>
    </div>
  );
}
