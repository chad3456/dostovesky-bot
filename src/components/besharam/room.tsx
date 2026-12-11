"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Action, View } from "@/lib/besharam/game";
import { ApiError, besharamApi, saveName, savedName } from "@/lib/besharam/client";
import { Table } from "./table";
import { Avatar, Btn, Bunting, Panel } from "./ui";

const POLL_MS = 1500;
const POLL_HIDDEN_MS = 6000;

export function OnlineRoom({ code }: { code: string }) {
  const router = useRouter();
  const [v, setV] = useState<View | null>(null);
  const [missing, setMissing] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const latest = useRef(0);

  /** Apply a view unless a newer one already arrived (polls can land late). */
  const apply = useCallback((next: View) => {
    if (next.now < latest.current) return;
    latest.current = next.now;
    setV(next);
  }, []);

  const flash = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 3200);
  }, []);

  useEffect(() => {
    let stopped = false;
    let timer = 0;
    const ctrl = new AbortController();
    async function tick() {
      try {
        const { view } = await besharamApi.get(code, ctrl.signal);
        apply(view);
        setOffline(false);
      } catch (err) {
        if (stopped) return;
        if (err instanceof ApiError && err.status === 404) {
          setMissing(err.message);
          return; // stop polling a room that doesn't exist
        }
        setOffline(true);
      }
      if (!stopped) timer = window.setTimeout(tick, document.visibilityState === "visible" ? POLL_MS : POLL_HIDDEN_MS);
    }
    tick();
    const wake = () => {
      if (document.visibilityState === "visible") {
        window.clearTimeout(timer);
        tick();
      }
    };
    document.addEventListener("visibilitychange", wake);
    return () => {
      stopped = true;
      ctrl.abort();
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [code, apply]);

  const send = useCallback(
    async (action: Action) => {
      setBusy(true);
      try {
        const { view } = await besharamApi.act(code, action);
        apply(view);
        return true;
      } catch (err) {
        flash(err instanceof Error ? err.message : "That didn't work. Try again.");
        return false;
      } finally {
        setBusy(false);
      }
    },
    [code, apply, flash],
  );

  async function leave() {
    const inGame = v?.phase === "submitting" || v?.phase === "judging" || v?.phase === "result";
    if (v?.you && inGame && !confirm("Leave this game? Your laddoos stay behind.")) return;
    if (v?.you) await besharamApi.act(code, { type: "leave" }).catch(() => undefined);
    router.push("/besharam");
  }

  if (missing) {
    return (
      <Center>
        <Panel className="max-w-md p-6 text-center">
          <p className="bs-display text-3xl">Yeh adda band hai 🚪</p>
          <p className="mt-2 font-semibold opacity-80">{missing}</p>
          <Link href="/besharam" className="bs-btn mt-5 inline-block rounded-xl border-2 border-[var(--bs-ink)] bg-[var(--bs-magenta)] px-4 py-2 font-extrabold text-white">
            Back to the lobby
          </Link>
        </Panel>
      </Center>
    );
  }

  if (!v) {
    return (
      <Center>
        <p className="bs-display bs-bob text-3xl">Cards shuffle ho rahe hain…</p>
      </Center>
    );
  }

  return (
    <>
      {v.you ? (
        <Table v={v} send={send} busy={busy} mode="online" onLeave={leave} />
      ) : (
        <JoinGate
          v={v}
          onJoin={async (name) => {
            setBusy(true);
            try {
              const { view } = await besharamApi.join(code, name);
              saveName(name);
              apply(view);
            } catch (err) {
              flash(err instanceof Error ? err.message : "Couldn't join. Try again.");
            } finally {
              setBusy(false);
            }
          }}
          busy={busy}
        />
      )}
      {(toast || offline) && (
        <div role="alert" className="fixed inset-x-0 top-3 z-30 mx-auto w-fit max-w-[92vw] rounded-xl border-2 border-[var(--bs-ink)] bg-[var(--bs-ink)] px-4 py-2 font-bold text-white shadow-[3px_3px_0_var(--bs-magenta)]">
          {toast ?? "Connection gaya… reconnecting"}
        </div>
      )}
    </>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-[70vh] items-center justify-center px-4">{children}</div>;
}

function JoinGate({ v, onJoin, busy }: { v: View; onJoin: (name: string) => void; busy: boolean }) {
  const [name, setName] = useState("");
  useEffect(() => setName(savedName()), []);
  const full = v.players.length >= 10;
  return (
    <Center>
      <Panel className="w-full max-w-md overflow-hidden">
        <Bunting />
        <form
          className="p-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) onJoin(name.trim());
          }}
        >
          <p className="text-sm font-bold uppercase tracking-widest opacity-70">You&apos;re invited to</p>
          <h1 className="bs-display text-3xl leading-tight">{v.name}</h1>
          <div className="mt-3 flex -space-x-2">
            {v.players.map((p) => (
              <span key={p.id} title={p.name}>
                <Avatar name={p.name} persona={p.persona} size={34} />
              </span>
            ))}
          </div>
          <p className="mt-2 text-sm font-semibold opacity-80">
            {v.players.length} at the table · {v.phase === "lobby" ? "waiting to start" : v.phase === "over" ? "game just ended" : "game on, you'll be dealt in"}
          </p>
          {full ? (
            <p className="mt-5 font-bold text-[var(--bs-magenta)]">This room is full. Ask them to make space, or open your own adda.</p>
          ) : (
            <>
              <label className="mt-5 block text-sm font-extrabold" htmlFor="bs-join-name">
                Tumhara naam?
              </label>
              <input
                id="bs-join-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={24}
                autoFocus
                placeholder="e.g. Pinky, Bunty, Chotu"
                className="mt-1 w-full rounded-xl border-2 border-[var(--bs-ink)] bg-white px-3 py-2 text-lg font-semibold outline-none focus:ring-4 focus:ring-[var(--bs-marigold)]"
              />
              <Btn type="submit" className="mt-4 w-full text-lg" disabled={busy || !name.trim()}>
                Baith jao 🪑
              </Btn>
            </>
          )}
          <Link href="/besharam" className="mt-4 block text-center text-sm font-bold underline underline-offset-4">
            Back to the lobby
          </Link>
        </form>
      </Panel>
    </Center>
  );
}
