"use client";

// Solo play: the same engine as online rooms, run entirely in this browser
// against bots. No server calls at all.

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { PERSONAS } from "@/lib/besharam/bots";
import { GameError, act, advance, join, newGame, touch, view, type Action, type GameState } from "@/lib/besharam/game";
import { savedName } from "@/lib/besharam/client";
import { Table } from "./table";

const TICK_MS = 400;
const ME = "me";

function setup(bots: string[], target: number, name: string): { state: GameState; me: string } {
  const now = Date.now();
  let s = newGame({ code: "SOLO", name: "Solo adda", isPublic: false, target, now });
  const j = join(s, { tokenHash: ME, name: name || "You", now });
  s = j.state;
  const chosen = bots.filter((b) => PERSONAS.some((p) => p.id === b)).slice(0, 9);
  for (const b of chosen.length >= 2 ? chosen : ["pammi", "sharma", "chacha"]) s = act(s, j.playerId, { type: "addBot", persona: b }, now);
  s = act(s, j.playerId, { type: "start" }, now);
  return { state: s, me: j.playerId };
}

export function SoloGame({ bots, target }: { bots: string[]; target: number }) {
  const router = useRouter();
  const [game, setGame] = useState<{ state: GameState; me: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Build on the client only: the deal uses the clock and a random seed.
  useEffect(() => {
    setGame(setup(bots, target, savedName()));
  }, [bots, target]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setGame((g) => {
        if (!g) return g;
        const now = Date.now();
        const s = advance(touch(g.state, g.me, now), now);
        // Only re-render when something other than the heartbeat moved.
        const same = s.phase === g.state.phase && s.round === g.state.round && s.submissions.length === g.state.submissions.length && s.winner === g.state.winner;
        return same && now - (g.state.players.find((p) => p.id === g.me)?.lastSeen ?? 0) < 10_000 ? g : { ...g, state: s };
      });
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, []);

  const latest = useRef(game);
  latest.current = game;

  const send = useCallback(async (action: Action) => {
    const g = latest.current;
    if (!g) return false;
    try {
      const next = { ...g, state: act(g.state, g.me, action, Date.now()) };
      latest.current = next;
      setGame(next);
      return true;
    } catch (err) {
      const msg = err instanceof GameError ? err.message : "That didn't work.";
      setToast(msg);
      window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 3000);
      return false;
    }
  }, []);

  if (!game) return <p className="bs-display bs-bob p-10 text-center text-3xl">Bots ko bula rahe hain…</p>;

  return (
    <>
      <Table v={view(game.state, game.me, Date.now())} send={send} mode="solo" onLeave={() => router.push("/besharam")} />
      {toast && (
        <div role="alert" className="fixed inset-x-0 top-3 z-30 mx-auto w-fit max-w-[92vw] rounded-xl border-2 border-[var(--bs-ink)] bg-[var(--bs-ink)] px-4 py-2 font-bold text-white">
          {toast}
        </div>
      )}
    </>
  );
}
