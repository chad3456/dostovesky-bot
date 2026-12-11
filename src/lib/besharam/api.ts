// Shared request parsing for the Besharam API routes.

import { z } from "zod";
import { error } from "@/lib/api";
import { GameError } from "./game";
import { RoomNotFound } from "./store";

export { TOKEN_HEADER } from "./api-header";

/** The caller has a token but no seat in this room. */
export class NotSeated extends Error {}

const personaId = z.string().max(24);

export const createSchema = z.object({
  name: z.string().max(60).default(""),
  playerName: z.string().max(60),
  isPublic: z.boolean().default(true),
  target: z.number().int().default(7),
  bots: z.array(personaId).max(9).default([]),
});

export const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("start") }),
  z.object({ type: z.literal("restart") }),
  z.object({ type: z.literal("addBot"), persona: personaId.optional() }),
  z.object({ type: z.literal("remove"), playerId: z.string().max(12) }),
  z.object({ type: z.literal("leave") }),
  z.object({ type: z.literal("submit"), cards: z.array(z.number().int().nonnegative()).min(1).max(2) }),
  z.object({ type: z.literal("pick"), index: z.number().int().nonnegative().max(20) }),
  z.object({ type: z.literal("next") }),
]);

export const roomPostSchema = z.union([
  z.object({ join: z.object({ name: z.string().max(60) }) }),
  z.object({ action: actionSchema }),
]);

/** Turn game and lookup errors into friendly 4xx responses; rethrow the rest. */
export function gameErrors(err: unknown): Response {
  if (err instanceof RoomNotFound) return error(err.message, 404);
  if (err instanceof NotSeated) return error("Join the room first.", 403);
  if (err instanceof GameError) return error(err.message, 409);
  throw err;
}
