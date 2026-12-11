"use client";

// The game table. It only renders a View and sends Actions, so the same table
// works for online rooms (actions go to the API) and solo play (actions run
// on the local engine).

import { useEffect, useMemo, useRef, useState } from "react";
import { PERSONAS, personaById } from "@/lib/besharam/bots";
import { MIN_PLAYERS, type Action, type View } from "@/lib/besharam/game";
import { AnswerCard, Avatar, Btn, Bunting, Laddoos, Panel, PromptCard, Sentence } from "./ui";

export interface TableProps {
  v: View;
  send: (a: Action) => Promise<boolean>;
  busy?: boolean;
  mode: "online" | "solo";
  onLeave: () => void;
}

/** Seconds left on the current phase, using the server's clock. */
function useCountdown(v: View): number | null {
  const offset = useRef(0);
  const [, setTick] = useState(0);
  useEffect(() => {
    offset.current = Date.now() - v.now;
  }, [v.now]);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 500);
    return () => clearInterval(id);
  }, []);
  if (!v.deadline) return null;
  return Math.max(0, Math.ceil((v.deadline - (Date.now() - offset.current)) / 1000));
}

export function Table({ v, send, busy, mode, onLeave }: TableProps) {
  const me = v.you;
  const judge = v.players.find((p) => p.isJudge);
  const secs = useCountdown(v);
  const [picked, setPicked] = useState<number[]>([]);
  const [choice, setChoice] = useState<number | null>(null);

  // Fresh round, fresh selections.
  useEffect(() => {
    setPicked([]);
    setChoice(null);
  }, [v.round, v.phase]);

  const pick = v.prompt?.pick ?? 1;
  const handText = useMemo(() => new Map(me?.hand.map((c) => [c.id, c.text]) ?? []), [me?.hand]);
  const previewAnswers = picked.map((id) => handText.get(id) ?? "");

  function toggle(id: number) {
    setPicked((cur) => {
      if (cur.includes(id)) return cur.filter((x) => x !== id);
      if (pick === 1) return [id];
      return cur.length >= pick ? [...cur.slice(1), id] : [...cur, id];
    });
  }

  const header = (
    <header className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={onLeave} className="rounded-lg px-2 py-1 text-sm font-bold underline decoration-2 underline-offset-4 hover:text-[var(--bs-magenta)]">
        ← {mode === "solo" ? "Quit" : "Leave"}
      </button>
      <div className="min-w-0 flex-1">
        <h1 className="bs-display truncate text-2xl leading-none sm:text-3xl">{v.name}</h1>
        <p className="text-sm font-semibold opacity-75">
          {v.phase === "lobby" ? "Waiting to start" : `Round ${v.round}`} · first to {v.target} laddoos
        </p>
      </div>
      {mode === "online" && <CodeChip code={v.code} />}
    </header>
  );

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-28 pt-4 sm:pb-12">
      {header}
      <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_300px]">
        <main className="min-w-0 space-y-5">
          {v.phase === "lobby" && <Lobby v={v} send={send} busy={busy} mode={mode} />}

          {v.phase === "submitting" && v.prompt && (
            <>
              <PromptCard text={v.prompt.text} pick={pick} answers={me && !me.isJudge && !me.submitted ? previewAnswers : []} />
              <Status secs={secs}>
                {!me
                  ? `Watching. ${v.submittedCount} played so far.`
                  : me.isJudge
                    ? `Aaj tum Sarpanch ho 👑 Sit back while the others play (${v.submittedCount} in).`
                    : me.submitted
                      ? `Card phenk diya! Waiting for ${v.waitingCount} more…`
                      : pick > 1
                        ? `Pick ${pick} cards, in order. Blank one, then blank two.`
                        : "Pick the card that would make your nani faint."}
              </Status>
              {me && !me.isJudge && !me.submitted && (
                <>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
                    {me.hand.map((c, i) => (
                      <AnswerCard
                        key={c.id}
                        text={c.text}
                        delay={i * 35}
                        selected={picked.includes(c.id)}
                        badge={pick > 1 && picked.includes(c.id) ? picked.indexOf(c.id) + 1 : undefined}
                        onClick={() => toggle(c.id)}
                      />
                    ))}
                  </div>
                  <StickyBar>
                    {picked.length > 0 && (
                      <p className="mb-2 line-clamp-3 text-sm font-semibold leading-snug sm:hidden" aria-hidden>
                        <Sentence prompt={v.prompt.text} answers={previewAnswers} />
                      </p>
                    )}
                    <Btn
                      className="w-full text-lg sm:w-auto"
                      disabled={busy || picked.length !== pick}
                      onClick={async () => {
                        if (await send({ type: "submit", cards: picked })) setPicked([]);
                      }}
                    >
                      {picked.length === pick ? "Phenko! 🎯" : `Pick ${pick - picked.length} more`}
                    </Btn>
                  </StickyBar>
                </>
              )}
            </>
          )}

          {v.phase === "judging" && v.prompt && (
            <>
              <PromptCard text={v.prompt.text} pick={pick} />
              <Status secs={secs}>
                {me?.isJudge ? "Sarpanch, choose the funniest. Nobody knows who wrote what." : `${judge?.name ?? "The Sarpanch"} is deciding… 🤔`}
              </Status>
              <div className="grid gap-3 sm:grid-cols-2">
                {v.reveal.map((r) => (
                  <button
                    key={r.index}
                    type="button"
                    disabled={!me?.isJudge}
                    onClick={() => setChoice(r.index)}
                    style={{ animationDelay: `${r.index * 90}ms` }}
                    className={`bs-card bs-deal rounded-xl border-2 border-[var(--bs-ink)] p-4 text-left text-lg font-semibold leading-snug ${
                      choice === r.index ? "-translate-y-1 outline outline-[5px] outline-offset-2 outline-[var(--bs-magenta)]" : me?.isJudge ? "hover:-translate-y-1" : ""
                    } transition-transform disabled:cursor-default`}
                  >
                    <Sentence prompt={v.prompt!.text} answers={r.cards} />
                  </button>
                ))}
              </div>
              {me?.isJudge && (
                <StickyBar>
                  <Btn className="w-full text-lg sm:w-auto" tone="marigold" disabled={busy || choice === null} onClick={() => choice !== null && send({ type: "pick", index: choice })}>
                    {choice === null ? "Tap the funniest one" : "Yeh wala! 👑"}
                  </Btn>
                </StickyBar>
              )}
            </>
          )}

          {(v.phase === "result" || v.phase === "over") && v.prompt && v.winner && (
            <RoundResult v={v} secs={v.phase === "result" ? secs : null} />
          )}

          {v.phase === "over" && <GameOver v={v} send={send} busy={busy} mode={mode} />}

          {me?.isHost && (v.phase === "submitting" || v.phase === "judging" || v.phase === "result") && mode === "online" && (
            <p className="text-sm">
              <button type="button" disabled={busy} onClick={() => send({ type: "next" })} className="font-bold underline decoration-2 underline-offset-4 hover:text-[var(--bs-magenta)]">
                {v.phase === "result" ? "Next round now →" : "Someone stuck? Move the round along →"}
              </button>
            </p>
          )}
          {v.phase === "result" && mode === "solo" && (
            <Btn tone="paper" disabled={busy} onClick={() => send({ type: "next" })}>
              Next round →
            </Btn>
          )}
        </main>

        <aside className="space-y-5">
          <Scoreboard v={v} send={send} busy={busy} />
          {v.history.length > 0 && (
            <Panel className="p-4">
              <h2 className="bs-display text-xl">Pichle rounds</h2>
              <ol className="mt-2 space-y-3 text-sm leading-snug">
                {v.history.map((h) => (
                  <li key={h.round}>
                    “{h.sentence}”
                    <span className="block text-xs font-bold opacity-70">— {h.name}, round {h.round}</span>
                  </li>
                ))}
              </ol>
            </Panel>
          )}
        </aside>
      </div>
    </div>
  );
}

function Status({ children, secs }: { children: React.ReactNode; secs: number | null }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border-2 border-dashed border-[var(--bs-ink)] bg-white/60 px-4 py-2.5 font-semibold" role="status">
      <span className="flex-1">{children}</span>
      {secs !== null && secs <= 60 && (
        <span className={`shrink-0 tabular-nums ${secs <= 10 ? "text-[var(--bs-magenta)]" : "opacity-70"}`} aria-label={`${secs} seconds left`}>
          ⏱ {secs}s
        </span>
      )}
    </div>
  );
}

/** Keeps the main button in reach of a thumb on phones. */
function StickyBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t-[3px] border-[var(--bs-ink)] bg-[var(--bs-cream)] p-3 sm:static sm:border-0 sm:bg-transparent sm:p-0">
      {children}
    </div>
  );
}

function CodeChip({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const url = typeof window !== "undefined" ? `${window.location.origin}/besharam/${code}` : "";
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        } catch {
          /* clipboard blocked: the code is on screen anyway */
        }
      }}
      className="bs-btn rounded-xl border-2 border-[var(--bs-ink)] bg-[var(--bs-marigold)] px-3 py-1.5 text-left"
      title="Copy the invite link"
    >
      <span className="block text-[10px] font-extrabold uppercase tracking-widest">{copied ? "Link copied!" : "Room code"}</span>
      <span className="bs-display text-xl tracking-[0.2em]">{code}</span>
    </button>
  );
}

function Lobby({ v, send, busy, mode }: { v: View; send: TableProps["send"]; busy?: boolean; mode: TableProps["mode"] }) {
  const me = v.you;
  const host = v.players.find((p) => p.isHost);
  const seated = new Set(v.players.map((p) => p.persona));
  const free = PERSONAS.filter((p) => !seated.has(p.id));
  const url = typeof window !== "undefined" ? `${window.location.origin}/besharam/${v.code}` : "";
  const invite = `Aaja, Besharam khelte hain 😈 Room code ${v.code}: ${url}`;

  return (
    <div className="space-y-5">
      {mode === "online" && (
        <Panel className="overflow-hidden">
          <Bunting />
          <div className="p-5">
            <h2 className="bs-display text-2xl">Bulao apni gang ko</h2>
            <p className="mt-1 font-semibold opacity-80">Share the link, or tell them the code <b className="tracking-widest">{v.code}</b>. No sign-up needed.</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a className="bs-btn rounded-xl border-2 border-[var(--bs-ink)] bg-[var(--bs-green)] px-4 py-2 font-extrabold text-white" href={`https://wa.me/?text=${encodeURIComponent(invite)}`} target="_blank" rel="noreferrer">
                Send on WhatsApp
              </a>
              <CopyButton text={url} />
            </div>
          </div>
        </Panel>
      )}

      {me?.isHost ? (
        <Panel className="p-5">
          <h2 className="bs-display text-2xl">Add bots to the table</h2>
          <p className="mt-1 font-semibold opacity-80">Fictional desi characters, each with their own sense of humour. They play and judge like everyone else.</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {free.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={busy || v.players.length >= 10}
                onClick={() => send({ type: "addBot", persona: p.id })}
                className="flex items-center gap-3 rounded-xl border-2 border-[var(--bs-ink)] bg-white/70 p-2 text-left hover:bg-[var(--bs-cream)] disabled:opacity-40"
              >
                <Avatar name={p.name} persona={p.id} size={36} />
                <span className="min-w-0">
                  <span className="block font-extrabold leading-tight">+ {p.name}</span>
                  <span className="block truncate text-xs opacity-75">{p.bio}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Btn className="text-lg" disabled={busy || v.players.length < MIN_PLAYERS} onClick={() => send({ type: "start" })}>
              Shuru karo! 🔥
            </Btn>
            {v.players.length < MIN_PLAYERS && <span className="font-semibold opacity-75">Need {MIN_PLAYERS - v.players.length} more player{MIN_PLAYERS - v.players.length === 1 ? "" : "s"}: invite a friend or add a bot.</span>}
          </div>
        </Panel>
      ) : (
        <Panel className="p-5">
          <p className="bs-bob bs-display text-2xl">Chai pi lo ☕</p>
          <p className="mt-1 font-semibold opacity-80">Waiting for {host?.name ?? "the host"} to start the game.</p>
        </Panel>
      )}
      <HowToPlay />
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <Btn
      tone="paper"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1600);
        } catch {
          /* ignore */
        }
      }}
    >
      {done ? "Copied ✓" : "Copy link"}
    </Btn>
  );
}

export function HowToPlay() {
  return (
    <Panel className="p-5">
      <h2 className="bs-display text-2xl">Kaise khelein</h2>
      <ol className="mt-2 list-decimal space-y-1 pl-5 font-semibold">
        <li>Each round one player is the <b>Sarpanch</b> and reads out the pink card.</li>
        <li>Everyone else secretly plays the white card that fills the blank best (or worst).</li>
        <li>The Sarpanch picks the funniest without knowing who played it. That player gets a laddoo.</li>
        <li>The Sarpanch passes on each round. First to the target wins.</li>
      </ol>
    </Panel>
  );
}

function RoundResult({ v, secs }: { v: View; secs: number | null }) {
  const w = v.winner!;
  const bot = personaById(w.persona);
  const nameOf = (id: string | null) => v.players.find((p) => p.id === id)?.name ?? "Someone who left";
  return (
    <div className="space-y-4">
      <Panel className="relative overflow-hidden p-5 sm:p-7">
        <span className="bs-stamp absolute right-3 top-3 rounded-lg border-[3px] border-[var(--bs-magenta)] px-2 py-0.5 text-sm font-extrabold uppercase tracking-widest text-[var(--bs-magenta)]">
          +1 laddoo
        </span>
        <div className="flex items-center gap-3">
          <Avatar name={w.name} persona={w.persona} size={48} />
          <div>
            <p className="text-sm font-bold uppercase tracking-widest opacity-70">Round {v.round} goes to</p>
            <p className="bs-display text-2xl leading-tight">{w.playerId === v.you?.id ? "You! Besharam kahin ke 😏" : w.name}</p>
          </div>
        </div>
        <p className="bs-display mt-5 text-2xl leading-snug sm:text-3xl">
          “<Sentence prompt={v.prompt!.text} answers={v.reveal.find((r) => r.winner)?.cards ?? []} />”
        </p>
        {bot && <p className="mt-3 font-semibold italic opacity-80">{bot.name}: “{bot.brag}”</p>}
        {secs !== null && <p className="mt-4 text-sm font-bold opacity-70">Next round in {secs}s…</p>}
      </Panel>
      {v.reveal.filter((r) => !r.winner).length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {v.reveal
            .filter((r) => !r.winner)
            .map((r) => (
              <div key={r.index} className="rounded-xl border-2 border-[var(--bs-ink)] bg-white/60 p-3 text-sm leading-snug">
                <Sentence prompt={v.prompt!.text} answers={r.cards} />
                <span className="mt-1 block text-xs font-bold opacity-70">— {nameOf(r.playerId)}</span>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

function GameOver({ v, send, busy, mode }: { v: View; send: TableProps["send"]; busy?: boolean; mode: TableProps["mode"] }) {
  const ranked = [...v.players].sort((a, b) => b.score - a.score);
  const champ = ranked[0];
  if (!champ) return null;
  return (
    <Panel className="overflow-hidden text-center">
      <div className="bs-stripes h-3" />
      <div className="p-6">
        <div className="bs-bob inline-block">
          <Avatar name={champ.name} persona={champ.persona} size={84} />
        </div>
        <p className="mt-3 text-sm font-bold uppercase tracking-widest opacity-70">Besharam-in-chief</p>
        <h2 className="bs-display text-4xl leading-tight">{champ.id === v.you?.id ? "You won! 🏆" : `${champ.name} wins! 🏆`}</h2>
        <p className="mt-1 font-semibold opacity-80">
          {champ.persona ? personaById(champ.persona)?.brag : "Sharam toh bilkul nahi aayi. Badhai ho!"}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          {v.you?.isHost ? (
            <Btn className="text-lg" disabled={busy} onClick={() => send({ type: "restart" })}>
              Ek aur round? Play again 🔁
            </Btn>
          ) : (
            mode === "online" && <p className="font-semibold">Waiting for the host to start another game…</p>
          )}
        </div>
      </div>
    </Panel>
  );
}

function Scoreboard({ v, send, busy }: { v: View; send: TableProps["send"]; busy?: boolean }) {
  const canKick = v.you?.isHost;
  return (
    <Panel className="overflow-hidden">
      <Bunting />
      <div className="p-4">
        <h2 className="bs-display text-xl">
          Players <span className="text-base opacity-60">{v.players.length}/10</span>
        </h2>
        <ul className="mt-2 space-y-2">
          {v.players.map((p) => (
            <li key={p.id} className={`flex items-center gap-2.5 ${p.away ? "opacity-45" : ""}`}>
              <Avatar name={p.name} persona={p.persona} size={34} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-extrabold leading-tight">
                  {p.name}
                  {p.id === v.you?.id && <span className="font-semibold opacity-60"> (you)</span>}
                </p>
                <p className="flex flex-wrap items-center gap-x-2 text-xs font-bold opacity-80">
                  {v.phase !== "lobby" && <Laddoos score={p.score} target={v.target} />}
                  {p.isJudge && <span>👑 Sarpanch</span>}
                  {p.isHost && <span>Host</span>}
                  {p.persona && <span>Bot</span>}
                  {p.away && <span>Away</span>}
                  {v.phase === "submitting" && !p.isJudge && <span>{p.submitted ? "✓ played" : "thinking…"}</span>}
                </p>
              </div>
              {canKick && p.id !== v.you?.id && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (p.persona || confirm(`Remove ${p.name} from the room?`)) send({ type: "remove", playerId: p.id });
                  }}
                  aria-label={`Remove ${p.name}`}
                  className="rounded-md px-1.5 text-lg leading-none opacity-50 hover:bg-[var(--bs-magenta)] hover:text-white hover:opacity-100"
                >
                  ×
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  );
}
