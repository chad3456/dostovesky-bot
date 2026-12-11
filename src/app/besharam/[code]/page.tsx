import type { Metadata } from "next";
import { OnlineRoom } from "@/components/besharam/room";
import { normalizeCode } from "@/lib/besharam/code";

type Props = { params: { code: string } };

export function generateMetadata({ params }: Props): Metadata {
  const code = normalizeCode(params.code);
  return {
    title: `Join room ${code} · Besharam`,
    description: "You've been invited to a game of Besharam, the desi party card game. Sharam nahi aati? Tap to join, no sign-up.",
  };
}

export default function RoomPage({ params }: Props) {
  return <OnlineRoom code={normalizeCode(params.code)} />;
}
