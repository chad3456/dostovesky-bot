import { describe, it, expect } from "vitest";
import { ANSWERS, BLANK, PROMPTS, fillPrompt } from "@/lib/besharam/cards";
import { PERSONAS, botChoose } from "@/lib/besharam/bots";
import {
  GameError,
  HAND_SIZE,
  TIMING,
  act,
  advance,
  join,
  newGame,
  touch,
  view,
  type GameState,
} from "@/lib/besharam/game";

const T0 = 1_800_000_000_000;

function room(seed = 42) {
  return newGame({ code: "ABCDE", name: "Test adda", isPublic: true, target: 3, now: T0, seed });
}

/** A room with a human host and two bots, started. */
function started(seed = 42) {
  let s = room(seed);
  const j = join(s, { tokenHash: "h-host", name: "Asha", now: T0 });
  s = j.state;
  s = act(s, j.playerId, { type: "addBot", persona: "pammi" }, T0);
  s = act(s, j.playerId, { type: "addBot", persona: "chacha" }, T0);
  s = act(s, j.playerId, { type: "start" }, T0);
  return { s, host: j.playerId };
}

const keepAlive = (s: GameState, ids: string[], now: number) => ids.reduce((acc, id) => touch(acc, id, now), s);

describe("decks", () => {
  it("has enough cards for a long game", () => {
    expect(PROMPTS.length).toBeGreaterThanOrEqual(80);
    expect(ANSWERS.length).toBeGreaterThanOrEqual(250);
  });

  it("marks pick-2 prompts by their blanks", () => {
    for (const p of PROMPTS) {
      const blanks = p.text.split(BLANK).length - 1;
      expect(blanks, p.text).toBeGreaterThanOrEqual(1);
      expect(p.pick).toBe(blanks >= 2 ? 2 : 1);
    }
    expect(PROMPTS.some((p) => p.pick === 2)).toBe(true);
  });

  it("has no duplicate cards", () => {
    expect(new Set(PROMPTS.map((p) => p.text)).size).toBe(PROMPTS.length);
    expect(new Set(ANSWERS.map((a) => a.text.toLowerCase())).size).toBe(ANSWERS.length);
  });

  it("gives every card at least one tag so bots can judge it", () => {
    for (const c of [...PROMPTS, ...ANSWERS]) expect(c.tags.length, c.text).toBeGreaterThan(0);
  });

  it("fills blanks into a readable sentence", () => {
    expect(fillPrompt("Mummy said no to _____ but yes to _____.", ["Maggi at 2 AM", "'Chill maar'"])).toBe(
      "Mummy said no to Maggi at 2 AM but yes to Chill maar.",
    );
  });

  it("lowercases a leading article mid-sentence but keeps names and sentence starts", () => {
    expect(fillPrompt("Exit polls predict a landslide win for _____.", ["A cricket match on a rooftop"])).toBe(
      "Exit polls predict a landslide win for a cricket match on a rooftop.",
    );
    expect(fillPrompt("Ask _____.", ["Sharma ji ka beta"])).toBe("Ask Sharma ji ka beta.");
    expect(fillPrompt("_____: the real reason.", ["The pressure cooker's fifth whistle"])).toBe("The pressure cooker's fifth whistle: the real reason.");
    expect(fillPrompt("Commentary: _____!", ["The bucket and mug"])).toBe("Commentary: The bucket and mug!");
  });
});

describe("bots", () => {
  it("are fictional archetypes with unique ids", () => {
    expect(new Set(PERSONAS.map((p) => p.id)).size).toBe(PERSONAS.length);
    expect(PERSONAS.length).toBeGreaterThanOrEqual(10);
  });

  it("play cards that match their taste", () => {
    const chacha = PERSONAS.find((p) => p.id === "chacha")!;
    const cricket = ANSWERS.findIndex((a) => a.text === "A last-ball six");
    const other = ANSWERS.findIndex((a) => a.text === "Proxy attendance");
    const picks = Array.from({ length: 20 }, () => botChoose(chacha, [other, cricket], 1, Math.random)[0]);
    expect(picks.filter((c) => c === cricket).length).toBeGreaterThan(15);
  });
});

describe("lobby", () => {
  it("makes the first human the host and welcomes them back by token", () => {
    let s = room();
    const a = join(s, { tokenHash: "t1", name: "  Asha  ", now: T0 });
    s = a.state;
    expect(s.hostId).toBe(a.playerId);
    const again = join(s, { tokenHash: "t1", name: "Asha K", now: T0 + 5 });
    expect(again.playerId).toBe(a.playerId);
    expect(again.state.players).toHaveLength(1);
    expect(again.state.players[0].name).toBe("Asha K");
  });

  it("needs three players to start, and only the host can start", () => {
    let s = room();
    const a = join(s, { tokenHash: "t1", name: "Asha", now: T0 });
    s = a.state;
    const b = join(s, { tokenHash: "t2", name: "Ravi", now: T0 });
    s = b.state;
    expect(() => act(s, a.playerId, { type: "start" }, T0)).toThrow(/at least 3/);
    s = act(s, a.playerId, { type: "addBot" }, T0);
    expect(() => act(s, b.playerId, { type: "start" }, T0)).toThrow(/Only the host/);
    s = act(s, a.playerId, { type: "start" }, T0);
    expect(s.phase).toBe("submitting");
    expect(s.players.every((p) => p.hand.length === HAND_SIZE)).toBe(true);
  });

  it("never seats the same bot twice and caps the room at 10", () => {
    let s = room();
    const a = join(s, { tokenHash: "t1", name: "Asha", now: T0 });
    s = a.state;
    for (let i = 0; i < 9; i++) s = act(s, a.playerId, { type: "addBot" }, T0);
    const personas = s.players.map((p) => p.persona).filter(Boolean);
    expect(new Set(personas).size).toBe(personas.length);
    expect(() => act(s, a.playerId, { type: "addBot" }, T0)).toThrow(/full/);
  });

  it("cleans player names", () => {
    const s = join(room(), { tokenHash: "t", name: "<b>Ravi</b>   the   great and very long name indeed", now: T0 }).state;
    expect(s.players[0].name).not.toMatch(/[<>]/);
    expect(s.players[0].name.length).toBeLessThanOrEqual(24);
  });
});

describe("a round", () => {
  it("rotates the Sarpanch and lets bots play after a short think", () => {
    const { s, host } = started();
    expect(s.judgeId).toBeTruthy();
    // Immediately, bots haven't played yet.
    expect(s.submissions).toHaveLength(0);
    const later = keepAlive(advance(s, T0 + TIMING.botPlayMin + TIMING.botPlaySpread + 1), [host], T0);
    const botsPlaying = later.players.filter((p) => p.persona && p.id !== later.judgeId).length;
    expect(later.submissions.length).toBeGreaterThanOrEqual(botsPlaying);
  });

  it("plays a full game with a human to the target", () => {
    let { s, host } = started(7);
    let now = T0;
    for (let guard = 0; guard < 200 && s.phase !== "over"; guard++) {
      now += 1000;
      s = touch(s, host, now);
      s = advance(s, now);
      const me = s.players.find((p) => p.id === host)!;
      if (s.phase === "submitting" && s.judgeId !== host && !s.submissions.some((x) => x.playerId === host)) {
        const need = PROMPTS[s.prompt!].pick;
        s = act(s, host, { type: "submit", cards: me.hand.slice(0, need) }, now);
      }
      if (s.phase === "judging" && s.judgeId === host) s = act(s, host, { type: "pick", index: 0 }, now);
    }
    expect(s.phase).toBe("over");
    expect(Math.max(...s.players.map((p) => p.score))).toBe(3);
    expect(s.history.length).toBeGreaterThan(0);
    // Everyone was the Sarpanch at least once over the game.
    expect(s.round).toBeGreaterThanOrEqual(3);
  });

  it("enforces the rules of playing cards", () => {
    let { s, host } = started(3);
    // Make sure the host isn't judging for this check.
    while (s.judgeId === host) s = act(s, host, { type: "next" }, T0);
    const me = s.players.find((p) => p.id === host)!;
    const need = PROMPTS[s.prompt!].pick;
    expect(() => act(s, host, { type: "submit", cards: [] }, T0)).toThrow(GameError);
    expect(() => act(s, host, { type: "submit", cards: [99999].concat(me.hand).slice(0, need) }, T0)).toThrow(/isn't in your hand/);
    s = act(s, host, { type: "submit", cards: me.hand.slice(0, need) }, T0);
    expect(() => act(s, host, { type: "submit", cards: s.players.find((p) => p.id === host)!.hand.slice(0, need) }, T0)).toThrow(/already played/);
  });

  it("stops the Sarpanch from playing and others from judging", () => {
    let { s, host } = started(9);
    while (s.judgeId !== host) s = act(s, host, { type: "next" }, T0);
    const me = s.players.find((p) => p.id === host)!;
    expect(() => act(s, host, { type: "submit", cards: me.hand.slice(0, 1) }, T0)).toThrow(/Sarpanch/);
  });

  it("moves on when a human never plays, and picks for a judge who never judges", () => {
    let { s, host } = started(11);
    while (s.judgeId === host) s = act(s, host, { type: "next" }, T0);
    // Host stays present but never plays: after the timeout, judging starts with the bots' cards.
    const t1 = T0 + TIMING.submitTimeout + 1;
    s = advance(keepAlive(s, [host], t1), t1);
    expect(["judging", "result"]).toContain(s.phase);
    const t2 = t1 + TIMING.judgeTimeout + TIMING.botJudge + 1;
    s = advance(keepAlive(s, [host], t2), t2);
    expect(["result", "submitting"]).toContain(s.phase);
  });

  it("doesn't wait for players who have gone away", () => {
    let s = room(5);
    const a = join(s, { tokenHash: "a", name: "Asha", now: T0 });
    s = a.state;
    const b = join(s, { tokenHash: "b", name: "Ravi", now: T0 });
    s = b.state;
    s = act(s, a.playerId, { type: "addBot", persona: "mummy" }, T0);
    s = act(s, a.playerId, { type: "start" }, T0);
    // Ravi goes quiet; Asha keeps polling.
    const later = T0 + TIMING.away + 10_000;
    s = advance(touch(s, a.playerId, later), later);
    const v = view(s, a.playerId, later);
    expect(v.players.find((p) => p.id === b.playerId)!.away).toBe(true);
    expect(v.waitingCount).toBeLessThanOrEqual(1);
  });

  it("hands the host role to a present human when the host leaves", () => {
    let s = room();
    const a = join(s, { tokenHash: "a", name: "Asha", now: T0 });
    s = a.state;
    const b = join(s, { tokenHash: "b", name: "Ravi", now: T0 });
    s = b.state;
    s = act(s, a.playerId, { type: "leave" }, T0);
    expect(s.hostId).toBe(b.playerId);
  });
});

describe("what each player sees", () => {
  it("shows you your own hand and nobody else's", () => {
    const { s, host } = started();
    const v = view(s, host, T0);
    expect(v.you!.hand).toHaveLength(HAND_SIZE);
    const raw = JSON.stringify(v);
    for (const p of s.players.filter((x) => x.id !== host)) {
      for (const id of p.hand) {
        if (!s.players.find((x) => x.id === host)!.hand.includes(id)) expect(raw).not.toContain(`"id":${id},`);
      }
    }
    expect(raw).not.toContain("tokenHash");
    expect(raw).not.toContain("h-host");
  });

  it("hides who played which card until the Sarpanch picks", () => {
    let { s, host } = started(13);
    let now = T0;
    while (s.phase !== "judging" && now < T0 + 200_000) {
      now += 1000;
      s = touch(s, host, now);
      if (s.phase === "submitting" && s.judgeId !== host && !s.submissions.some((x) => x.playerId === host)) {
        const me = s.players.find((p) => p.id === host)!;
        s = act(s, host, { type: "submit", cards: me.hand.slice(0, PROMPTS[s.prompt!].pick) }, now);
      }
      s = advance(s, now);
    }
    expect(s.phase).toBe("judging");
    const judging = view(s, host, now);
    expect(judging.reveal.length).toBeGreaterThan(0);
    expect(judging.reveal.every((r) => r.playerId === null)).toBe(true);
    // After the pick, authors are revealed and the winner is marked.
    const judge = s.judgeId!;
    const picked = s.players.find((p) => p.id === judge)!.persona
      ? advance(s, now + TIMING.botJudge + 1)
      : act(s, judge, { type: "pick", index: 0 }, now);
    const after = view(picked, host, now + TIMING.botJudge + 1);
    expect(after.reveal.every((r) => r.playerId !== null)).toBe(true);
    expect(after.reveal.filter((r) => r.winner)).toHaveLength(1);
    expect(after.winner!.sentence).not.toContain(BLANK);
  });

  it("is deterministic for the same seed", () => {
    expect(started(99).s).toEqual(started(99).s);
  });
});
