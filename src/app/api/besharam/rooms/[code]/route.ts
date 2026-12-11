import { NextRequest } from "next/server";
import { error, handle, json } from "@/lib/api";
import { act, advance, join, touch, view } from "@/lib/besharam/game";
import { NotSeated, TOKEN_HEADER, gameErrors, roomPostSchema } from "@/lib/besharam/api";
import { hashToken, updateRoom, validToken } from "@/lib/besharam/store";

export const dynamic = "force-dynamic";

/** Record a poll at most this often, so idle polling rarely writes. */
const TOUCH_EVERY_MS = 8_000;

type Ctx = { params: { code: string } };

function tokenHashOf(req: NextRequest): string | null {
  const token = req.headers.get(TOKEN_HEADER);
  return validToken(token) ? hashToken(token) : null;
}

// GET /api/besharam/rooms/:code — the room as this player may see it. Polling
// this also moves the game along: bots play and timeouts fire here.
export async function GET(req: NextRequest, { params }: Ctx) {
  return handle(async () => {
    const tokenHash = tokenHashOf(req);
    try {
      const { result } = await updateRoom(params.code, (s, now) => {
        let next = advance(s, now);
        const me = tokenHash ? next.players.find((p) => p.tokenHash === tokenHash) : undefined;
        if (me && now - me.lastSeen >= TOUCH_EVERY_MS) next = touch(next, me.id, now);
        return { state: next, result: view(next, me?.id ?? null, now) };
      });
      return json({ view: result });
    } catch (err) {
      return gameErrors(err);
    }
  });
}

// POST /api/besharam/rooms/:code — { join: { name } } or { action: {...} }.
export async function POST(req: NextRequest, { params }: Ctx) {
  return handle(async () => {
    const tokenHash = tokenHashOf(req);
    if (!tokenHash) return error("Missing player token.", 400);
    const body = roomPostSchema.parse(await req.json());
    try {
      const { result } = await updateRoom(params.code, (s, now) => {
        if ("join" in body) {
          const j = join(advance(s, now), { tokenHash, name: body.join.name, now });
          return { state: j.state, result: view(j.state, j.playerId, now) };
        }
        const me = s.players.find((p) => p.tokenHash === tokenHash);
        if (!me) throw new NotSeated();
        const next = touch(act(s, me.id, body.action, now), me.id, now);
        return { state: next, result: view(next, body.action.type === "leave" ? null : me.id, now) };
      });
      return json({ view: result });
    } catch (err) {
      return gameErrors(err);
    }
  });
}
