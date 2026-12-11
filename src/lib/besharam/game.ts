// Besharam — the game engine. Pure functions over a plain JSON state, so the
// same code runs a server room (stored in Postgres) and solo play in the
// browser, and every rule is testable with a fake clock.
//
// Round flow: one player is the Sarpanch (judge) and reads the prompt; the
// rest each play answer cards; the Sarpanch picks the funniest; that player
// gets a laddoo. First to the target wins.

import { ANSWERS, PROMPTS, fillPrompt } from "@/lib/besharam/cards";
import { PERSONAS, botChoose, botJudge, personaById } from "@/lib/besharam/bots";

export const HAND_SIZE = 10;
export const MAX_PLAYERS = 10;
export const MIN_PLAYERS = 3;
export const TARGETS = [3, 5, 7, 10] as const;

export const TIMING = {
  /** Bots "think" for a moment before playing, so they don't feel instant. */
  botPlayMin: 1500,
  botPlaySpread: 3500,
  botJudge: 3500,
  submitTimeout: 90_000,
  judgeTimeout: 90_000,
  /** How long the winning card stays up before the next round. */
  result: 7000,
  /** A human with no poll for this long is treated as away. */
  away: 45_000,
};

export type Phase = "lobby" | "submitting" | "judging" | "result" | "over";

export interface Player {
  id: string;
  /** sha256 of the player's secret token; null for bots. */
  tokenHash: string | null;
  name: string;
  /** Bot persona id, or null for a human. */
  persona: string | null;
  score: number;
  hand: number[];
  lastSeen: number;
  joinedAt: number;
}

export interface Submission {
  playerId: string;
  cards: number[];
}

export interface RoundResult {
  round: number;
  prompt: number;
  playerId: string;
  name: string;
  cards: number[];
}

export interface GameState {
  code: string;
  name: string;
  isPublic: boolean;
  target: number;
  hostId: string | null;
  phase: Phase;
  round: number;
  judgeId: string | null;
  prompt: number | null;
  submissions: Submission[];
  /** Shuffled display order of submissions while judging. */
  order: number[];
  /** Index into submissions of the winner, once picked. */
  winner: number | null;
  phaseAt: number;
  /** When each bot will act this phase (play, or judge). */
  botDue: Record<string, number>;
  players: Player[];
  promptDeck: number[];
  answerDeck: number[];
  history: RoundResult[];
  seed: number;
  createdAt: number;
  nextId: number;
}

export type Action =
  | { type: "start" }
  | { type: "restart" }
  | { type: "addBot"; persona?: string }
  | { type: "remove"; playerId: string }
  | { type: "leave" }
  | { type: "submit"; cards: number[] }
  | { type: "pick"; index: number }
  | { type: "next" };

export class GameError extends Error {}

// ─── Randomness kept in the state, so the reducer stays pure ──────────────

function rand(s: GameState): number {
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = s.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function shuffle<T>(s: GameState, items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand(s) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const clone = (s: GameState): GameState => JSON.parse(JSON.stringify(s));

// ─── Setup ────────────────────────────────────────────────────────────────

export function newGame(opts: {
  code: string;
  name: string;
  isPublic: boolean;
  target: number;
  now: number;
  seed?: number;
}): GameState {
  const s: GameState = {
    code: opts.code,
    name: opts.name.trim().slice(0, 40) || "Besharam room",
    isPublic: opts.isPublic,
    target: TARGETS.includes(opts.target as (typeof TARGETS)[number]) ? opts.target : 7,
    hostId: null,
    phase: "lobby",
    round: 0,
    judgeId: null,
    prompt: null,
    submissions: [],
    order: [],
    winner: null,
    phaseAt: opts.now,
    botDue: {},
    players: [],
    promptDeck: [],
    answerDeck: [],
    history: [],
    seed: (opts.seed ?? Math.floor(Math.random() * 2 ** 31)) | 0,
    createdAt: opts.now,
    nextId: 1,
  };
  s.promptDeck = shuffle(s, range(PROMPTS.length));
  s.answerDeck = shuffle(s, range(ANSWERS.length));
  return s;
}

export const isBot = (p: Player) => p.persona !== null;
export const isAway = (p: Player, now: number) => !isBot(p) && now - p.lastSeen > TIMING.away;
const findPlayer = (s: GameState, id: string | null) => s.players.find((p) => p.id === id);

export function cleanName(name: string): string {
  return name.replace(/\s+/g, " ").replace(/[<>]/g, "").trim().slice(0, 24);
}

/** Add a human by token hash, or welcome them back. Returns the player id. */
export function join(state: GameState, opts: { tokenHash: string; name: string; now: number }): { state: GameState; playerId: string } {
  const s = clone(state);
  const name = cleanName(opts.name) || "Guest";
  const existing = s.players.find((p) => p.tokenHash === opts.tokenHash);
  if (existing) {
    existing.name = name;
    existing.lastSeen = opts.now;
    return { state: s, playerId: existing.id };
  }
  if (s.players.length >= MAX_PLAYERS) throw new GameError("This room is full (10 players).");
  const id = `p${s.nextId++}`;
  s.players.push({ id, tokenHash: opts.tokenHash, name, persona: null, score: 0, hand: [], lastSeen: opts.now, joinedAt: opts.now });
  if (!s.hostId) s.hostId = id;
  if (s.phase !== "lobby" && s.phase !== "over") refill(s);
  return { state: s, playerId: id };
}

function addBot(s: GameState, personaId: string | undefined, now: number) {
  if (s.players.length >= MAX_PLAYERS) throw new GameError("This room is full (10 players).");
  const taken = new Set(s.players.map((p) => p.persona));
  const persona =
    personaById(personaId) && !taken.has(personaId!)
      ? personaById(personaId)!
      : shuffle(s, PERSONAS.filter((p) => !taken.has(p.id)))[0];
  if (!persona) throw new GameError("Every bot is already at the table.");
  s.players.push({ id: `p${s.nextId++}`, tokenHash: null, name: persona.name, persona: persona.id, score: 0, hand: [], lastSeen: now, joinedAt: now });
  if (s.phase !== "lobby" && s.phase !== "over") refill(s);
}

// ─── Dealing ──────────────────────────────────────────────────────────────

function drawAnswer(s: GameState): number | undefined {
  if (!s.answerDeck.length) {
    // Reshuffle everything that isn't in someone's hand.
    const held = new Set(s.players.flatMap((p) => p.hand));
    s.answerDeck = shuffle(s, range(ANSWERS.length).filter((id) => !held.has(id)));
  }
  return s.answerDeck.pop();
}

function refill(s: GameState) {
  for (const p of s.players) {
    while (p.hand.length < HAND_SIZE) {
      const card = drawAnswer(s);
      if (card === undefined) break;
      p.hand.push(card);
    }
  }
}

function drawPrompt(s: GameState): number {
  if (!s.promptDeck.length) s.promptDeck = shuffle(s, range(PROMPTS.length).filter((id) => id !== s.prompt));
  return s.promptDeck.pop()!;
}

// ─── Rounds ───────────────────────────────────────────────────────────────

const active = (s: GameState, now: number) => s.players.filter((p) => !isAway(p, now));

function nextJudge(s: GameState, now: number): string | null {
  const eligible = active(s, now);
  if (!eligible.length) return null;
  const order = s.players.map((p) => p.id);
  const from = s.judgeId ? order.indexOf(s.judgeId) : -1;
  for (let k = 1; k <= order.length; k++) {
    const id = order[(from + k + order.length) % order.length];
    if (eligible.some((p) => p.id === id)) return id;
  }
  return eligible[0].id;
}

function startRound(s: GameState, now: number) {
  refill(s);
  s.round += 1;
  s.judgeId = nextJudge(s, now);
  s.prompt = drawPrompt(s);
  s.submissions = [];
  s.order = [];
  s.winner = null;
  s.phase = "submitting";
  s.phaseAt = now;
  s.botDue = {};
  for (const p of s.players) {
    if (isBot(p) && p.id !== s.judgeId) s.botDue[p.id] = now + TIMING.botPlayMin + rand(s) * TIMING.botPlaySpread;
  }
}

const pickCount = (s: GameState) => (s.prompt === null ? 1 : PROMPTS[s.prompt].pick);

function submit(s: GameState, player: Player, cards: number[]) {
  const need = pickCount(s);
  if (cards.length !== need) throw new GameError(`Play exactly ${need} card${need > 1 ? "s" : ""}.`);
  if (new Set(cards).size !== cards.length) throw new GameError("Pick different cards.");
  if (!cards.every((c) => player.hand.includes(c))) throw new GameError("That card isn't in your hand.");
  player.hand = player.hand.filter((c) => !cards.includes(c));
  s.submissions.push({ playerId: player.id, cards });
}

function toJudging(s: GameState, now: number) {
  s.phase = "judging";
  s.phaseAt = now;
  s.order = shuffle(s, range(s.submissions.length));
  s.botDue = {};
  const judge = findPlayer(s, s.judgeId);
  if (judge && isBot(judge)) s.botDue[judge.id] = now + TIMING.botJudge;
}

function choose(s: GameState, displayIndex: number, now: number) {
  const si = s.order[displayIndex];
  const sub = s.submissions[si];
  if (!sub) throw new GameError("No such card.");
  s.winner = si;
  const winner = findPlayer(s, sub.playerId);
  if (winner) winner.score += 1;
  s.history = [
    { round: s.round, prompt: s.prompt!, playerId: sub.playerId, name: winner?.name ?? "Someone who left", cards: sub.cards },
    ...s.history,
  ].slice(0, 12);
  s.phase = "result";
  s.phaseAt = now;
  s.botDue = {};
}

function leaderReached(s: GameState) {
  return s.players.some((p) => p.score >= s.target);
}

function waitingFor(s: GameState, now: number): Player[] {
  const done = new Set(s.submissions.map((x) => x.playerId));
  return s.players.filter((p) => p.id !== s.judgeId && !done.has(p.id) && !isAway(p, now));
}

function removePlayer(s: GameState, id: string, now: number) {
  const p = findPlayer(s, id);
  if (!p) return;
  s.players = s.players.filter((x) => x.id !== id);
  if (s.hostId === id) s.hostId = s.players.find((x) => !isBot(x))?.id ?? null;
  if (s.phase === "submitting") {
    s.submissions = s.submissions.filter((x) => x.playerId !== id);
    if (s.judgeId === id) startRound(s, now);
  } else if (s.phase === "judging" && s.judgeId === id) {
    s.judgeId = null; // advance() picks at random
  }
}

// ─── Actions ──────────────────────────────────────────────────────────────

export function act(state: GameState, actorId: string, action: Action, now: number): GameState {
  const s = advance(state, now);
  const me = findPlayer(s, actorId);
  if (!me) throw new GameError("You're not in this room.");
  const host = s.hostId === actorId;
  const needHost = () => {
    if (!host) throw new GameError("Only the host can do that.");
  };

  switch (action.type) {
    case "start": {
      needHost();
      if (s.phase !== "lobby") throw new GameError("The game has already started.");
      if (s.players.length < MIN_PLAYERS) throw new GameError(`You need at least ${MIN_PLAYERS} players. Add a bot!`);
      startRound(s, now);
      break;
    }
    case "restart": {
      needHost();
      if (s.phase !== "over") throw new GameError("The game isn't over yet.");
      for (const p of s.players) {
        p.score = 0;
        p.hand = [];
      }
      s.history = [];
      s.round = 0;
      s.judgeId = null;
      s.answerDeck = shuffle(s, range(ANSWERS.length));
      startRound(s, now);
      break;
    }
    case "addBot": {
      needHost();
      addBot(s, action.persona, now);
      break;
    }
    case "remove": {
      needHost();
      if (action.playerId === actorId) throw new GameError("Use leave to go.");
      removePlayer(s, action.playerId, now);
      break;
    }
    case "leave": {
      removePlayer(s, actorId, now);
      break;
    }
    case "submit": {
      if (s.phase !== "submitting") throw new GameError("It's not time to play cards.");
      if (s.judgeId === actorId) throw new GameError("You're the Sarpanch this round. Sit back and judge.");
      if (s.submissions.some((x) => x.playerId === actorId)) throw new GameError("You've already played this round.");
      submit(s, me, action.cards.map(Number));
      break;
    }
    case "pick": {
      if (s.phase !== "judging") throw new GameError("It's not time to judge.");
      if (s.judgeId !== actorId) throw new GameError("Only the Sarpanch picks the winner.");
      choose(s, action.index, now);
      break;
    }
    case "next": {
      needHost();
      if (s.phase === "result") {
        if (leaderReached(s)) s.phase = "over";
        else startRound(s, now);
      } else if (s.phase === "submitting" || s.phase === "judging") {
        // Unstick a round: judge what's in, or skip if nothing is.
        if (s.phase === "submitting" && s.submissions.length) toJudging(s, now);
        else if (s.phase === "judging" && s.submissions.length) choose(s, Math.floor(rand(s) * s.order.length), now);
        else startRound(s, now);
      }
      break;
    }
  }
  return advance(s, now);
}

/** Move the game along with the clock: bots play, timeouts fire, rounds roll. */
export function advance(state: GameState, now: number): GameState {
  const s = clone(state);

  // Keep a present host when possible.
  const host = findPlayer(s, s.hostId);
  if (!host || isBot(host) || isAway(host, now)) {
    const next = s.players.find((p) => !isBot(p) && !isAway(p, now));
    if (next) s.hostId = next.id;
  }

  for (let step = 0; step < 6; step++) {
    const before = `${s.phase}:${s.round}:${s.submissions.length}:${s.winner}`;

    if (s.phase === "submitting") {
      for (const p of s.players) {
        const due = s.botDue[p.id];
        if (isBot(p) && due !== undefined && due <= now && !s.submissions.some((x) => x.playerId === p.id)) {
          submit(s, p, botChoose(personaById(p.persona)!, p.hand, pickCount(s), () => rand(s)));
        }
      }
      const timedOut = now - s.phaseAt >= TIMING.submitTimeout;
      if ((!waitingFor(s, now).length && s.submissions.length) || (timedOut && s.submissions.length)) toJudging(s, now);
      else if (timedOut) startRound(s, now);
    } else if (s.phase === "judging") {
      const judge = findPlayer(s, s.judgeId);
      if (!s.submissions.length) startRound(s, now);
      else if (judge && isBot(judge) && (s.botDue[judge.id] ?? 0) <= now) {
        const shown = s.order.map((si) => s.submissions[si].cards);
        choose(s, botJudge(personaById(judge.persona)!, shown, () => rand(s)), now);
      } else if (!judge || now - s.phaseAt >= TIMING.judgeTimeout) {
        choose(s, Math.floor(rand(s) * s.order.length), now);
      }
    } else if (s.phase === "result" && now - s.phaseAt >= TIMING.result) {
      if (leaderReached(s)) s.phase = "over";
      else startRound(s, now);
    }

    if (`${s.phase}:${s.round}:${s.submissions.length}:${s.winner}` === before) break;
  }
  return s;
}

/** Record that a player polled, without disturbing the game. */
export function touch(state: GameState, playerId: string, now: number): GameState {
  const s = clone(state);
  const p = findPlayer(s, playerId);
  if (p) p.lastSeen = now;
  return s;
}

// ─── What one player is allowed to see ────────────────────────────────────

export interface View {
  code: string;
  name: string;
  isPublic: boolean;
  target: number;
  phase: Phase;
  round: number;
  now: number;
  deadline: number | null;
  you: { id: string; isHost: boolean; isJudge: boolean; submitted: boolean; hand: { id: number; text: string }[] } | null;
  players: { id: string; name: string; persona: string | null; score: number; isHost: boolean; isJudge: boolean; away: boolean; submitted: boolean }[];
  prompt: { id: number; text: string; pick: number } | null;
  submittedCount: number;
  waitingCount: number;
  /** Face-up cards while judging and after; authors only after the pick. */
  reveal: { index: number; cards: string[]; playerId: string | null; winner: boolean }[];
  winner: { playerId: string; name: string; persona: string | null; sentence: string } | null;
  history: { round: number; sentence: string; name: string }[];
}

export function view(s: GameState, playerId: string | null, now: number): View {
  const me = findPlayer(s, playerId);
  const done = new Set(s.submissions.map((x) => x.playerId));
  const showCards = s.phase === "judging" || s.phase === "result" || s.phase === "over";
  const showAuthors = s.phase === "result" || s.phase === "over";
  const win = s.winner !== null ? s.submissions[s.winner] : null;
  const winner = win ? findPlayer(s, win.playerId) : null;
  const text = (ids: number[]) => ids.map((id) => ANSWERS[id]?.text ?? "");
  const deadline =
    s.phase === "submitting" ? s.phaseAt + TIMING.submitTimeout
    : s.phase === "judging" ? s.phaseAt + TIMING.judgeTimeout
    : s.phase === "result" ? s.phaseAt + TIMING.result
    : null;

  return {
    code: s.code,
    name: s.name,
    isPublic: s.isPublic,
    target: s.target,
    phase: s.phase,
    round: s.round,
    now,
    deadline,
    you: me
      ? {
          id: me.id,
          isHost: s.hostId === me.id,
          isJudge: s.judgeId === me.id && s.phase !== "lobby" && s.phase !== "over",
          submitted: done.has(me.id),
          hand: me.hand.map((id) => ({ id, text: ANSWERS[id].text })),
        }
      : null,
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      persona: p.persona,
      score: p.score,
      isHost: s.hostId === p.id,
      isJudge: s.judgeId === p.id && s.phase !== "lobby" && s.phase !== "over",
      away: isAway(p, now),
      submitted: done.has(p.id),
    })),
    prompt: s.prompt !== null ? { id: s.prompt, text: PROMPTS[s.prompt].text, pick: PROMPTS[s.prompt].pick } : null,
    submittedCount: s.submissions.length,
    waitingCount: s.phase === "submitting" ? waitingFor(s, now).length : 0,
    reveal: showCards
      ? s.order.map((si, index) => ({
          index,
          cards: text(s.submissions[si].cards),
          playerId: showAuthors ? s.submissions[si].playerId : null,
          winner: s.winner === si,
        }))
      : [],
    winner:
      win && s.prompt !== null
        ? {
            playerId: win.playerId,
            name: winner?.name ?? "Someone who left",
            persona: winner?.persona ?? null,
            sentence: fillPrompt(PROMPTS[s.prompt].text, text(win.cards)),
          }
        : null,
    history: s.history.slice(0, 6).map((h) => ({ round: h.round, name: h.name, sentence: fillPrompt(PROMPTS[h.prompt].text, text(h.cards)) })),
  };
}
