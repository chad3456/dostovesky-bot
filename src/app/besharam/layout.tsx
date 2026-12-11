import type { Metadata, Viewport } from "next";
import { FONT_HREF } from "@/components/besharam/ui";

export const metadata: Metadata = {
  title: "Besharam: the desi party card game",
  description:
    "Sharam nahi aati? A free fill-in-the-blank party game for adults, Indian edition: Bollywood, cricket, rishtas, netas and nosy aunties. Open a room for friends, join a public one, or play solo against desi bots. No sign-up.",
};

export const viewport: Viewport = { themeColor: "#d81b72" };

export default function BesharamLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="bs-root min-h-screen">
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href={FONT_HREF} />
      {children}
    </div>
  );
}
