import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ auth: async () => null }));

import { prisma } from "@/lib/prisma";
import { GET as listRooms, POST as createRoom } from "@/app/api/besharam/rooms/route";
import { GET as getRoom, POST as postRoom } from "@/app/api/besharam/rooms/[code]/route";
import { TOKEN_HEADER } from "@/lib/besharam/api";
import { PROMPTS } from "@/lib/besharam/cards";
import type { View } from "@/lib/besharam/game";

const ASHA = "asha-token-0000000000";
const RAVI = "ravi-token-1111111111";
const MEERA = "meera-token-222222222";

function req(method: string, token: string | null, body?: unknown) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers[TOKEN_HEADER] = token;
  return new Request("http://test/api/besharam", { method, headers, body: body ? JSON.stringify(body) : undefined }) as never;
}

async function create(token: string, body: Record<string, unknown>) {
  const res = await createRoom(req("POST", token, { playerName: "Asha", ...body }));
  return { status: res.status, data: await res.json() };
}

async function get(code: string, token: string | null) {
  const res = await getRoom(req("GET", token), { params: { code } });
  return { status: res.status, data: await res.json() };
}

async function post(code: string, token: string, body: unknown) {
  const res = await postRoom(req("POST", token, body), { params: { code } });
  return { status: res.status, data: await res.json() };
}

beforeEach(async () => {
  await prisma.cardRoom.deleteMany();
});

describe("Besharam rooms", () => {
  it("opens a room with a short code and seats the creator as host", async () => {
    const { status, data } = await create(ASHA, { name: "Hostel 4 adda", target: 5 });
    expect(status).toBe(201);
    expect(data.code).toMatch(/^[A-HJ-NP-Z]{5}$/);
    const v: View = data.view;
    expect(v.name).toBe("Hostel 4 adda");
    expect(v.target).toBe(5);
    expect(v.you?.isHost).toBe(true);
    // The token is never stored in the clear.
    const row = await prisma.cardRoom.findUnique({ where: { code: data.code } });
    expect(row!.state).not.toContain(ASHA);
  });

  it("lets friends join by code — in any case, with spaces — and play a round", async () => {
    const { data } = await create(ASHA, { isPublic: false });
    const code: string = data.code;
    const ravi = await post(` ${code.toLowerCase()} `, RAVI, { join: { name: "Ravi" } });
    expect(ravi.status).toBe(200);
    expect(ravi.data.view.you.isHost).toBe(false);
    await post(code, MEERA, { join: { name: "Meera" } });

    // Only the host can start.
    expect((await post(code, RAVI, { action: { type: "start" } })).status).toBe(409);
    const started = await post(code, ASHA, { action: { type: "start" } });
    expect(started.data.view.phase).toBe("submitting");

    // Everyone but the Sarpanch plays; then the Sarpanch sees anonymous cards.
    const tokens = [ASHA, RAVI, MEERA];
    let judgeToken = "";
    for (const t of tokens) {
      const v: View = (await get(code, t)).data.view;
      expect(v.you!.hand).toHaveLength(10);
      if (v.you!.isJudge) {
        judgeToken = t;
        continue;
      }
      const pick = PROMPTS[v.prompt!.id].pick;
      const res = await post(code, t, { action: { type: "submit", cards: v.you!.hand.slice(0, pick).map((c) => c.id) } });
      expect(res.status).toBe(200);
    }
    const judging: View = (await get(code, judgeToken)).data.view;
    expect(judging.phase).toBe("judging");
    expect(judging.reveal).toHaveLength(2);
    expect(judging.reveal.every((r) => r.playerId === null)).toBe(true);

    // A player who isn't the Sarpanch can't pick.
    const other = tokens.find((t) => t !== judgeToken)!;
    expect((await post(code, other, { action: { type: "pick", index: 0 } })).status).toBe(409);

    const picked: View = (await post(code, judgeToken, { action: { type: "pick", index: 1 } })).data.view;
    expect(picked.phase).toBe("result");
    expect(picked.winner?.sentence).toBeTruthy();
    expect(picked.players.reduce((n, p) => n + p.score, 0)).toBe(1);
  });

  it("seats chosen bots for the host and lists the room publicly", async () => {
    const { data } = await create(ASHA, { name: "Public adda", bots: ["pammi", "netaji"] });
    const v: View = data.view;
    expect(v.players.map((p) => p.persona)).toEqual([null, "pammi", "netaji"]);
    const { rooms } = await (await listRooms()).json();
    expect(rooms).toEqual([{ code: data.code, name: "Public adda", phase: "lobby", players: 3, humans: 1 }]);
  });

  it("keeps private rooms out of the public list", async () => {
    await create(ASHA, { isPublic: false });
    const { rooms } = await (await listRooms()).json();
    expect(rooms).toEqual([]);
  });

  it("explains bad codes, missing tokens and strangers", async () => {
    expect((await get("ZZZZZ", ASHA)).status).toBe(404);
    const { data } = await create(ASHA, {});
    expect((await post(data.code, RAVI, { action: { type: "start" } })).status).toBe(403);
    const anon = await createRoom(req("POST", null, { playerName: "x" }));
    expect(anon.status).toBe(400);
    const bad = await post(data.code, ASHA, { action: { type: "submit", cards: "all of them" } });
    expect(bad.status).toBe(422);
  });

  it("lets a spectator look without seeing anyone's hand", async () => {
    const { data } = await create(ASHA, { bots: ["pammi", "chacha"] });
    await post(data.code, ASHA, { action: { type: "start" } });
    const v: View = (await get(data.code, null)).data.view;
    expect(v.you).toBeNull();
    expect(v.phase).toBe("submitting");
  });

  it("survives two players acting at the same moment", async () => {
    const { data } = await create(ASHA, {});
    const names = ["A", "B", "C", "D", "E", "F"];
    const results = await Promise.all(
      names.map((n, i) => post(data.code, `${n}-concurrent-token-${i}xx`, { join: { name: n } })),
    );
    expect(results.every((r) => r.status === 200)).toBe(true);
    const v: View = (await get(data.code, ASHA)).data.view;
    expect(v.players).toHaveLength(7);
  });
});
