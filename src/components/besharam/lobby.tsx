"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PERSONAS } from "@/lib/besharam/bots";
import { TARGETS } from "@/lib/besharam/game";
import { besharamApi, saveName, savedName, type PublicRoom } from "@/lib/besharam/client";
import { HowToPlay } from "./table";
import { Avatar, Btn, Bunting, Panel, PromptCard } from "./ui";

const inputCls =
  "w-full rounded-xl border-2 border-[var(--bs-ink)] bg-white px-3 py-2 text-lg font-semibold outline-none focus:ring-4 focus:ring-[var(--bs-marigold)]";

export function BesharamLobby() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [roomName, setRoomName] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [target, setTarget] = useState(7);
  const [code, setCode] = useState("");
  const [rooms, setRooms] = useState<PublicRoom[] | null>(null);
  const [soloBots, setSoloBots] = useState<string[]>(["pammi", "sharma", "chacha", "netaji"]);
  const [soloTarget, setSoloTarget] = useState(5);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => setName(savedName()), []);

  useEffect(() => {
    let stop = false;
    let timer = 0;
    async function load() {
      try {
        const { rooms } = await besharamApi.list();
        if (!stop) setRooms(rooms);
      } catch {
        if (!stop) setRooms((r) => r ?? []);
      }
      if (!stop) timer = window.setTimeout(load, 6000);
    }
    load();
    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, []);

  function needName(): string | null {
    const n = name.trim();
    if (!n) {
      setErr("Pehle apna naam toh batao! (Enter your name at the top.)");
      document.getElementById("bs-name")?.focus();
      return null;
    }
    saveName(n);
    return n;
  }

  async function create() {
    const n = needName();
    if (!n) return;
    setBusy(true);
    setErr(null);
    try {
      const { code } = await besharamApi.create({ name: roomName.trim(), playerName: n, isPublic, target, bots: [] });
      router.push(`/besharam/${code}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't open a room. Try again.");
      setBusy(false);
    }
  }

  function goTo(c: string) {
    const clean = c.toUpperCase().replace(/[^A-Z]/g, "");
    if (clean.length !== 5) {
      setErr("Room codes are 5 letters, like KHJPQ.");
      return;
    }
    if (name.trim()) saveName(name.trim());
    router.push(`/besharam/${clean}`);
  }

  function solo() {
    if (name.trim()) saveName(name.trim());
    router.push(`/besharam/solo?bots=${soloBots.join(",")}&target=${soloTarget}`);
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16">
      <nav className="flex items-center justify-between py-4 text-sm font-bold">
        <Link href="/" className="underline decoration-2 underline-offset-4">
          ← Lumen
        </Link>
        <span className="rounded-full border-2 border-[var(--bs-ink)] bg-white/70 px-3 py-0.5">Free · no sign-up · 18+</span>
      </nav>

      {/* Hero */}
      <header className="grid items-center gap-8 pb-8 pt-4 md:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="inline-block -rotate-2 rounded-md bg-[var(--bs-ink)] px-3 py-1 text-sm font-extrabold uppercase tracking-[0.25em] text-[var(--bs-marigold)]">
            The desi party card game
          </p>
          <h1
            className="bs-display mt-4 text-[clamp(3.4rem,13vw,7.5rem)] leading-[0.9] text-[var(--bs-magenta)]"
            style={{ textShadow: "3px 3px 0 var(--bs-marigold), 6px 6px 0 var(--bs-ink)" }}
          >
            Besharam
          </h1>
          <p className="bs-display mt-3 text-3xl">Sharam nahi aati?</p>
          <p className="mt-3 max-w-xl text-lg font-semibold opacity-85">
            Fill in the blank with the most shameless card in your hand. Rishtas, Bollywood, cricket, chai, netas and nosy aunties. Open an
            adda for your gang, drop into someone else&apos;s, or roast the bots alone.
          </p>
        </div>
        <div className="mx-auto w-full max-w-sm rotate-2">
          <PromptCard text="Beta, log kya kahenge when they find out about _____?" pick={1} answers={["A cousin's 'temporary' stay that's now in year four"]} />
        </div>
      </header>

      <Panel className="mb-6 flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-[14rem] flex-1">
          <label htmlFor="bs-name" className="text-sm font-extrabold">
            Tumhara naam?
          </label>
          <input id="bs-name" className={`${inputCls} mt-1`} value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder="e.g. Pinky, Bunty, Chotu" />
        </div>
        <p className="pb-2 text-sm font-semibold opacity-70">This is what other players see. No account, no email.</p>
      </Panel>

      {err && (
        <p role="alert" className="mb-6 rounded-xl border-2 border-[var(--bs-magenta)] bg-white px-4 py-2 font-bold text-[var(--bs-magenta)]">
          {err}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Create */}
        <Panel className="overflow-hidden">
          <Bunting />
          <form
            className="space-y-4 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              create();
            }}
          >
            <h2 className="bs-display text-3xl">Apna adda banao</h2>
            <p className="font-semibold opacity-80">Open a room, then send the link to your friends.</p>
            <div>
              <label htmlFor="bs-room" className="text-sm font-extrabold">
                Room name (optional)
              </label>
              <input id="bs-room" className={`${inputCls} mt-1`} value={roomName} maxLength={40} onChange={(e) => setRoomName(e.target.value)} placeholder="Hostel 4 ka adda" />
            </div>
            <fieldset>
              <legend className="text-sm font-extrabold">Who can join?</legend>
              <div className="mt-1 grid grid-cols-2 gap-2">
                <Choice on={!isPublic} onClick={() => setIsPublic(false)} title="Friends only" sub="Link or code" />
                <Choice on={isPublic} onClick={() => setIsPublic(true)} title="Anyone" sub="Listed below" />
              </div>
            </fieldset>
            <fieldset>
              <legend className="text-sm font-extrabold">Laddoos to win</legend>
              <div className="mt-1 flex gap-2">
                {TARGETS.map((t) => (
                  <Choice key={t} on={target === t} onClick={() => setTarget(t)} title={String(t)} />
                ))}
              </div>
            </fieldset>
            <Btn type="submit" className="w-full text-lg" disabled={busy}>
              Adda kholo 🎉
            </Btn>
          </form>
        </Panel>

        {/* Join */}
        <div className="space-y-6">
          <Panel className="p-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                goTo(code);
              }}
            >
              <h2 className="bs-display text-3xl">Code se ghuso</h2>
              <p className="font-semibold opacity-80">Got a code from a friend? Type it in.</p>
              <div className="mt-3 flex gap-2">
                <input
                  aria-label="Room code"
                  className={`${inputCls} min-w-0 flex-1 text-center uppercase tracking-[0.35em]`}
                  value={code}
                  maxLength={5}
                  onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Za-z]/g, ""))}
                  placeholder="KHJPQ"
                  autoCapitalize="characters"
                />
                <Btn type="submit" tone="teal">
                  Chalo
                </Btn>
              </div>
            </form>
          </Panel>

          <Panel className="p-5">
            <h2 className="bs-display text-3xl">Khule adde</h2>
            <p className="font-semibold opacity-80">Public rooms with people in them right now.</p>
            <ul className="mt-3 space-y-2" aria-live="polite">
              {rooms === null && <li className="font-semibold opacity-70">Dekh rahe hain…</li>}
              {rooms?.length === 0 && (
                <li className="rounded-xl border-2 border-dashed border-[var(--bs-ink)] p-3 text-sm font-semibold">
                  Sab so rahe hain 😴 No open rooms right now. Open one and set it to &ldquo;Anyone&rdquo;.
                </li>
              )}
              {rooms?.map((r) => (
                <li key={r.code}>
                  <button
                    type="button"
                    onClick={() => goTo(r.code)}
                    className="flex w-full items-center gap-3 rounded-xl border-2 border-[var(--bs-ink)] bg-white/70 p-3 text-left hover:bg-[var(--bs-cream)]"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-extrabold">{r.name}</span>
                      <span className="block text-xs font-bold opacity-75">
                        {r.humans} {r.humans === 1 ? "person" : "people"} · {r.players} seats taken · {r.phase === "lobby" ? "starting soon" : "game on"}
                      </span>
                    </span>
                    <span className="font-extrabold text-[var(--bs-teal)]">Join →</span>
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        {/* Solo */}
        <Panel className="overflow-hidden">
          <div className="bs-stripes h-3" />
          <div className="space-y-4 p-5">
            <h2 className="bs-display text-3xl">Akele khelo</h2>
            <p className="font-semibold opacity-80">Play now against desi bots. Pick at least 2 to sit with you.</p>
            <div className="grid grid-cols-2 gap-2">
              {PERSONAS.map((p) => {
                const on = soloBots.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setSoloBots((cur) => (on ? cur.filter((x) => x !== p.id) : cur.length >= 9 ? cur : [...cur, p.id]))}
                    className={`flex items-center gap-2 rounded-xl border-2 border-[var(--bs-ink)] p-1.5 text-left text-sm font-extrabold leading-tight ${
                      on ? "bg-[var(--bs-marigold)]" : "bg-white/60 opacity-70 hover:opacity-100"
                    }`}
                  >
                    <Avatar name={p.name} persona={p.id} size={28} />
                    <span className="min-w-0">{p.name}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2 text-sm font-extrabold">
              Laddoos to win:
              {TARGETS.map((t) => (
                <Choice key={t} on={soloTarget === t} onClick={() => setSoloTarget(t)} title={String(t)} />
              ))}
            </div>
            <Btn tone="teal" className="w-full text-lg" disabled={soloBots.length < 2} onClick={solo}>
              Bots ke saath khelo 🤖
            </Btn>
          </div>
        </Panel>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <HowToPlay />
        <Panel className="p-5">
          <h2 className="bs-display text-2xl">Meet the bots</h2>
          <p className="font-semibold opacity-80">All fictional. Any resemblance to your actual relatives is your problem.</p>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {PERSONAS.map((p) => (
              <li key={p.id} className="flex items-start gap-3">
                <Avatar name={p.name} persona={p.id} size={38} />
                <span>
                  <span className="block font-extrabold leading-tight">{p.name}</span>
                  <span className="block text-sm opacity-80">{p.bio}</span>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <footer className="mt-10 text-center">
        <p className="bs-display mx-auto inline-block -rotate-1 rounded-lg border-[3px] border-[var(--bs-ink)] bg-[var(--bs-marigold)] px-5 py-1 text-xl">Horn OK Please 📯</p>
        <p className="mx-auto mt-4 max-w-2xl text-sm font-semibold opacity-75">
          Satire for adults. Every character is fictional, and the jokes punch up: at netas, news, family drama and ourselves, never at anyone&apos;s
          religion, caste, region or body. An original game; not affiliated with any other card game.
        </p>
      </footer>
    </div>
  );
}

function Choice({ on, onClick, title, sub }: { on: boolean; onClick: () => void; title: string; sub?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`min-w-[2.75rem] rounded-xl border-2 border-[var(--bs-ink)] px-3 py-1.5 text-left font-extrabold ${on ? "bg-[var(--bs-marigold)]" : "bg-white/60 hover:bg-white"}`}
    >
      {title}
      {sub && <span className="block text-xs font-bold opacity-75">{sub}</span>}
    </button>
  );
}
