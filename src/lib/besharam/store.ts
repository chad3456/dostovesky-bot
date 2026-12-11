// Besharam rooms in Postgres. The game itself is pure (game.ts); this file only
// loads a room, lets a function change it, and saves it back with optimistic
// locking so two players acting at the same instant can't clobber each other.

import { createHash, randomInt } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { GameError, isAway, isBot, newGame, type GameState } from "./game";
import { normalizeCode } from "./code";

/** No I or O, so codes read cleanly aloud and over WhatsApp. */
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ";
export const CODE_LENGTH = 5;
/** Rooms nobody has touched for this long are deleted. */
const ROOM_TTL_MS = 24 * 60 * 60_000;
/** Public rooms show in the list while someone touched them this recently. */
const LISTED_WINDOW_MS = 3 * 60_000;

export class RoomNotFound extends Error {}

export function hashToken(token: string): string {
  return createHash("sha256").update(`besharam:${token}`).digest("hex");
}

/** A player token is the random string a browser keeps in localStorage. */
export function validToken(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{16,64}$/.test(token);
}

export { normalizeCode };

function randomCode(): string {
  let c = "";
  for (let i = 0; i < CODE_LENGTH; i++) c += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return c;
}

function columns(s: GameState, now: number) {
  return {
    name: s.name,
    isPublic: s.isPublic,
    phase: s.phase,
    playerCount: s.players.length,
    humanCount: s.players.filter((p) => !isBot(p) && !isAway(p, now)).length,
    state: JSON.stringify(s),
  };
}

/** Make a new room with a free code, then let `setup` seat the host and bots. */
export async function createRoom(
  opts: { name: string; isPublic: boolean; target: number },
  setup: (s: GameState, now: number) => GameState,
): Promise<GameState> {
  const now = Date.now();
  // Housekeeping: drop rooms abandoned for a day. Failure is harmless.
  await prisma.cardRoom.deleteMany({ where: { updatedAt: { lt: new Date(now - ROOM_TTL_MS) } } }).catch(() => undefined);

  for (let attempt = 0; attempt < 8; attempt++) {
    const code = randomCode();
    const state = setup(newGame({ code, ...opts, now }), now);
    try {
      await prisma.cardRoom.create({ data: { code, ...columns(state, now) } });
      return state;
    } catch (err) {
      if ((err as { code?: string }).code === "P2002") continue; // code taken, try another
      throw err;
    }
  }
  throw new Error("Couldn't find a free room code. Try again.");
}

export async function loadRoom(code: string): Promise<{ state: GameState; version: number }> {
  const row = await prisma.cardRoom.findUnique({ where: { code: normalizeCode(code) } });
  if (!row) throw new RoomNotFound("No room with that code. Check the code, or it may have expired.");
  return { state: JSON.parse(row.state) as GameState, version: row.version };
}

/**
 * Load a room, run `change` on it, and save if the state changed. On a version
 * clash (someone else saved first) reload and run `change` again.
 * `change` returns the new state plus anything the caller wants back.
 */
export async function updateRoom<T>(
  code: string,
  change: (s: GameState, now: number) => { state: GameState; result: T; save?: boolean },
): Promise<{ state: GameState; result: T }> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const { state, version } = await loadRoom(code);
    const now = Date.now();
    const out = change(state, now);
    const changed = out.save ?? JSON.stringify(out.state) !== JSON.stringify(state);
    if (!changed) return out;
    const saved = await prisma.cardRoom.updateMany({
      where: { code: state.code, version },
      data: { ...columns(out.state, now), version: { increment: 1 } },
    });
    if (saved.count === 1) return out;
    await new Promise((r) => setTimeout(r, 20 + Math.random() * 60 * (attempt + 1)));
  }
  throw new GameError("The room is busy. Try that again.");
}

export interface PublicRoom {
  code: string;
  name: string;
  phase: string;
  players: number;
  humans: number;
}

/** Public rooms with someone in them right now, liveliest first. */
export async function listPublicRooms(): Promise<PublicRoom[]> {
  const rows = await prisma.cardRoom.findMany({
    where: { isPublic: true, humanCount: { gt: 0 }, updatedAt: { gte: new Date(Date.now() - LISTED_WINDOW_MS) } },
    orderBy: [{ updatedAt: "desc" }],
    select: { code: true, name: true, phase: true, playerCount: true, humanCount: true },
    take: 30,
  });
  return rows
    .filter((r) => r.playerCount < 10)
    .map((r) => ({ code: r.code, name: r.name, phase: r.phase, players: r.playerCount, humans: r.humanCount }));
}
