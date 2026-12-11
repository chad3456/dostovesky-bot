"use client";

// Small building blocks for the Besharam table: cards, avatars, bunting.

import type { ReactNode } from "react";
import { BLANK, promptParts } from "@/lib/besharam/cards";
import { personaById } from "@/lib/besharam/bots";

export const FONT_HREF = "https://fonts.googleapis.com/css2?family=Baloo+2:wght@400..800&family=Rozha+One&display=swap";

/** A little emoji per bot. Deliberately no party symbols. */
export const PERSONA_EMOJI: Record<string, string> = {
  sharma: "🤓",
  pammi: "💅",
  whatsapp: "📱",
  startup: "🚀",
  struggler: "🎬",
  netaji: "📢",
  anchor: "📺",
  influencer: "🤳",
  chacha: "🏏",
  senior: "🎸",
  mummy: "🩴",
  bhaiya: "🚗",
};

const HUMAN_COLORS = ["#0d8a8c", "#d81b72", "#7c3aed", "#2f9e44", "#c2410c", "#0f4c81", "#be123c", "#a16207"];

function colorFor(seed: string): string {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return HUMAN_COLORS[Math.abs(h) % HUMAN_COLORS.length];
}

export function Avatar({ name, persona, size = 40 }: { name: string; persona: string | null; size?: number }) {
  const bot = personaById(persona);
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full border-2 border-[var(--bs-ink)] font-bold text-white"
      style={{ width: size, height: size, background: bot?.color ?? colorFor(name), fontSize: size * (bot ? 0.5 : 0.42) }}
    >
      {bot ? PERSONA_EMOJI[bot.id] ?? "🤖" : name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

/** Triangle flags strung across the top of a panel. */
export function Bunting({ className = "" }: { className?: string }) {
  const colors = ["#d81b72", "#f7a600", "#0d8a8c", "#2f9e44", "#ff6fae", "#7c3aed"];
  return (
    <svg aria-hidden viewBox="0 0 240 22" preserveAspectRatio="none" className={`block h-5 w-full ${className}`}>
      <path d="M0 2 Q120 10 240 2" stroke="#22113a" strokeWidth="1.5" fill="none" />
      {Array.from({ length: 12 }, (_, i) => {
        const x = i * 20 + 2;
        const sag = 2 + 8 * Math.sin((Math.PI * (x + 8)) / 240);
        return <path key={i} d={`M${x} ${sag} L${x + 16} ${sag} L${x + 8} ${sag + 11} Z`} fill={colors[i % colors.length]} stroke="#22113a" strokeWidth="1" />;
      })}
    </svg>
  );
}

/** Highlighted sentence: the prompt with answers dropped into its blanks. */
export function Sentence({ prompt, answers, className = "" }: { prompt: string; answers: string[]; className?: string }) {
  return (
    <span className={className}>
      {promptParts(prompt, answers).map((part, i) =>
        part.answer ? (
          <mark key={i} className="rounded bg-[var(--bs-marigold)] px-0.5 text-[var(--bs-ink)] [box-decoration-break:clone] [-webkit-box-decoration-break:clone]">
            {part.text}
          </mark>
        ) : part.text === BLANK ? (
          <span key={i} className="inline-block w-20 border-b-[3px] border-current align-baseline" aria-label="blank" />
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </span>
  );
}

export function PromptCard({ text, pick, answers = [], children }: { text: string; pick: number; answers?: string[]; children?: ReactNode }) {
  return (
    <div className="bs-prompt bs-deal rounded-2xl p-3">
      <div className="bs-prompt-inner rounded-xl px-5 py-6 text-white sm:px-7 sm:py-8">
        <p className="bs-display text-2xl leading-snug sm:text-3xl">
          <Sentence prompt={text} answers={answers} />
        </p>
        <div className="mt-5 flex items-center justify-between text-sm font-bold uppercase tracking-widest text-white/85">
          <span>Besharam</span>
          {pick > 1 && <span className="rounded-full bg-[var(--bs-marigold)] px-3 py-0.5 text-[var(--bs-ink)]">Pick {pick}</span>}
        </div>
        {children}
      </div>
    </div>
  );
}

export function AnswerCard({
  text,
  selected,
  badge,
  onClick,
  disabled,
  delay = 0,
}: {
  text: string;
  selected?: boolean;
  badge?: number;
  onClick?: () => void;
  disabled?: boolean;
  delay?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      style={{ animationDelay: `${delay}ms` }}
      className={`bs-card bs-deal relative flex min-h-[7.5rem] flex-col justify-between rounded-xl border-2 border-[var(--bs-ink)] p-3 text-left text-[1.05rem] font-semibold leading-tight transition-transform ${
        selected ? "-translate-y-2 outline outline-[5px] outline-offset-2 outline-[var(--bs-magenta)]" : "hover:-translate-y-1"
      } disabled:cursor-default disabled:hover:translate-y-0`}
    >
      <span>{text}</span>
      <span className="mt-2 h-1.5 w-10 rounded-full bg-[var(--bs-teal)]" aria-hidden />
      {badge !== undefined && (
        <span className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[var(--bs-ink)] bg-[var(--bs-marigold)] text-sm font-extrabold">
          {badge}
        </span>
      )}
    </button>
  );
}

/** Score as laddoos, with the number for when there are many. */
export function Laddoos({ score, target }: { score: number; target: number }) {
  return (
    <span className="flex items-center gap-0.5" aria-label={`${score} of ${target} laddoos`}>
      {Array.from({ length: Math.min(target, 10) }, (_, i) => (
        <span
          key={i}
          className={`h-3 w-3 rounded-full border border-[var(--bs-ink)] ${i < score ? "bg-[var(--bs-marigold)]" : "bg-transparent opacity-30"}`}
        />
      ))}
    </span>
  );
}

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border-[3px] border-[var(--bs-ink)] bg-[var(--bs-paper)] shadow-[5px_5px_0_var(--bs-ink)] ${className}`}>
      {children}
    </section>
  );
}

export function Btn({
  children,
  onClick,
  disabled,
  tone = "magenta",
  type = "button",
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  tone?: "magenta" | "marigold" | "teal" | "paper";
  type?: "button" | "submit";
  className?: string;
}) {
  const tones = {
    magenta: "bg-[var(--bs-magenta)] text-white",
    marigold: "bg-[var(--bs-marigold)] text-[var(--bs-ink)]",
    teal: "bg-[var(--bs-teal)] text-white",
    paper: "bg-[var(--bs-paper)] text-[var(--bs-ink)]",
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`bs-btn rounded-xl border-2 border-[var(--bs-ink)] px-4 py-2 font-extrabold ${tones[tone]} ${className}`}
    >
      {children}
    </button>
  );
}
