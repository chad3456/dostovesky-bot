import { NextRequest } from "next/server";
import { error, handle, json } from "@/lib/api";
import { act, join, view } from "@/lib/besharam/game";
import { TOKEN_HEADER, createSchema, gameErrors } from "@/lib/besharam/api";
import { createRoom, hashToken, listPublicRooms, validToken } from "@/lib/besharam/store";

export const dynamic = "force-dynamic";

// GET /api/besharam/rooms — public rooms with people in them right now.
export async function GET() {
  return handle(async () => json({ rooms: await listPublicRooms() }));
}

// POST /api/besharam/rooms — open a room; the creator sits down as host.
export async function POST(req: NextRequest) {
  return handle(async () => {
    const token = req.headers.get(TOKEN_HEADER);
    if (!validToken(token)) return error("Missing player token.", 400);
    const body = createSchema.parse(await req.json());
    try {
      let you = "";
      const state = await createRoom(
        { name: body.name || `${body.playerName.trim() || "Someone"}'s adda`, isPublic: body.isPublic, target: body.target },
        (s, now) => {
          const j = join(s, { tokenHash: hashToken(token), name: body.playerName, now });
          you = j.playerId;
          let out = j.state;
          for (const persona of body.bots) out = act(out, you, { type: "addBot", persona }, now);
          return out;
        },
      );
      return json({ code: state.code, view: view(state, you, Date.now()) }, { status: 201 });
    } catch (err) {
      return gameErrors(err);
    }
  });
}
