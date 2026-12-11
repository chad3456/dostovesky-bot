import type { Metadata } from "next";
import { SoloGame } from "@/components/besharam/solo";
import { TARGETS } from "@/lib/besharam/game";

export const metadata: Metadata = { title: "Solo vs bots · Besharam" };

type Props = { searchParams: { bots?: string; target?: string } };

export default function SoloPage({ searchParams }: Props) {
  const bots = (searchParams.bots ?? "").split(",").filter(Boolean).slice(0, 9);
  const t = Number(searchParams.target);
  const target = (TARGETS as readonly number[]).includes(t) ? t : 5;
  return <SoloGame key={`${bots.join(",")}:${target}`} bots={bots} target={target} />;
}
