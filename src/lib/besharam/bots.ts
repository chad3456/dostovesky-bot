// The bots: fictional desi archetypes, not real people. Each has a taste — a
// few tags it finds funny — and a line it says when it wins a round.

import type { Tag } from "@/lib/besharam/cards";
import { ANSWERS } from "@/lib/besharam/cards";

export interface Persona {
  id: string;
  name: string;
  /** One-line description shown in the lobby. */
  bio: string;
  likes: Tag[];
  /** Said when this bot wins a round. */
  brag: string;
  /** Avatar background. */
  color: string;
}

export const PERSONAS: Persona[] = [
  { id: "sharma", name: "Sharma Ji Ka Beta", bio: "98.6% in boards. Never lets you forget.", likes: ["family", "college"], brag: "Obviously. I also topped this round.", color: "#1f7a8c" },
  { id: "pammi", name: "Pammi Aunty", bio: "Knows whose rishta broke before the family does.", likes: ["wedding", "family", "cheeky"], brag: "Haaye, I knew it! Tell everyone.", color: "#e4007c" },
  { id: "whatsapp", name: "WhatsApp Uncle", bio: "Forwards first, reads never.", likes: ["meme", "news", "politics"], brag: "Forward this to 10 people or lose your points.", color: "#3fa34d" },
  { id: "startup", name: "Startup Bro", bio: "Pre-revenue, post-hype, always pitching.", likes: ["tech", "city"], brag: "Let's take this win offline and scale it.", color: "#5b4bdb" },
  { id: "struggler", name: "Bollywood Struggler", bio: "Six auditions a day. One dialogue in his head.", likes: ["bollywood", "meme"], brag: "Picture abhi baaki hai, mere dost!", color: "#c2410c" },
  { id: "netaji", name: "Neta Ji", bio: "Promises everything. Delivers speeches.", likes: ["politics", "slang"], brag: "This victory belongs to the janta. And to me.", color: "#d7263d" },
  { id: "anchor", name: "Breaking News Anchor", bio: "Volume: maximum. Facts: optional.", likes: ["news", "politics", "absurd"], brag: "THE NATION WANTS TO KNOW WHO WON. ME!", color: "#0f4c81" },
  { id: "influencer", name: "Influencer Didi", bio: "Lives for the reel. Eats for the reel.", likes: ["meme", "food", "cheeky"], brag: "Like, share and subscribe to this win!", color: "#f97316" },
  { id: "chacha", name: "Cricket Chacha", bio: "Could have played for India. Will tell you why.", likes: ["cricket", "family"], brag: "Last ball, six! Just like '83.", color: "#0e9f6e" },
  { id: "senior", name: "Hostel Senior", bio: "Fifth year. Knows every canteen secret.", likes: ["college", "slang", "cheeky"], brag: "Junior, take notes. This is how it's done.", color: "#7c3aed" },
  { id: "mummy", name: "Mummy Ji", bio: "Cure for everything: haldi doodh.", likes: ["family", "food"], brag: "Dekha? Mummy is always right.", color: "#b45309" },
  { id: "bhaiya", name: "Delhi Wale Bhaiya", bio: "Tu jaanta nahi uska baap kaun hai.", likes: ["city", "slang", "cheeky"], brag: "Bhai ne bola, toh ho gaya.", color: "#be123c" },
];

export function personaById(id: string | null | undefined): Persona | undefined {
  return PERSONAS.find((p) => p.id === id);
}

/** How funny a persona finds a set of answer cards: tag matches plus a little chaos. */
export function taste(persona: Persona, cardIds: number[], rand: () => number): number {
  let score = 0;
  for (const id of cardIds) {
    const card = ANSWERS[id];
    if (!card) continue;
    score += card.tags.filter((t) => persona.likes.includes(t)).length * 2;
  }
  return score + rand() * 3;
}

/** Choose `pick` cards from a hand the way this persona would. */
export function botChoose(persona: Persona, hand: number[], pick: number, rand: () => number): number[] {
  const scored = hand.map((id) => ({ id, s: taste(persona, [id], rand) }));
  scored.sort((x, y) => y.s - x.s);
  return scored.slice(0, pick).map((x) => x.id);
}

/** Choose the winning submission the way this persona would. */
export function botJudge(persona: Persona, submissions: number[][], rand: () => number): number {
  let best = 0;
  let bestScore = -Infinity;
  submissions.forEach((cards, i) => {
    const s = taste(persona, cards, rand);
    if (s > bestScore) {
      bestScore = s;
      best = i;
    }
  });
  return best;
}
