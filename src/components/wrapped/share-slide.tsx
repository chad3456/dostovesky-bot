"use client";

import { useEffect, useState } from "react";
import type { WrappedData } from "@/lib/wrapped/types";
import { drawPersonalityCard, drawStoryPoster, saveCanvas } from "@/components/wrapped/posters";

type Kind = "story" | "personality";

function siteLabel(): string {
  if (typeof window === "undefined") return "Claude Wrapped";
  return `${window.location.host}/wrapped`;
}

export function ShareSlide({ data, onReplay }: { data: WrappedData; onReplay: () => void }) {
  const [kind, setKind] = useState<Kind>("story");
  const [preview, setPreview] = useState<Record<Kind, string | null>>({ story: null, personality: null });
  const [canvases, setCanvases] = useState<Partial<Record<Kind, HTMLCanvasElement>>>({});
  const [status, setStatus] = useState<string | null>(null);
  const [canShareFiles, setCanShareFiles] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const label = siteLabel();
      const [story, personality] = await Promise.all([
        drawStoryPoster(data, label),
        drawPersonalityCard(data, label),
      ]);
      if (cancelled) return;
      setCanvases({ story, personality });
      setPreview({ story: story.toDataURL("image/png"), personality: personality.toDataURL("image/png") });

      try {
        const probe = new File([new Blob(["x"], { type: "image/png" })], "probe.png", { type: "image/png" });
        setCanShareFiles(Boolean(navigator.canShare?.({ files: [probe] })));
      } catch {
        setCanShareFiles(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [data]);

  async function act(share: boolean) {
    const canvas = canvases[kind];
    if (!canvas) return;
    setStatus(null);
    try {
      const result = await saveCanvas(canvas, `claude-wrapped-${data.year}-${kind}.png`, share);
      setStatus(result === "saved" ? "Saved to your downloads." : null);
    } catch {
      setStatus("Couldn't create the image on this browser.");
    }
  }

  const privacy =
    data.source === "code"
      ? "The image shows only numbers, your top project's name, your favourite model and your personality — no prompt text. If that project name is private, check before you post."
      : "The image shows only numbers, your top theme and your personality — no chat titles or messages. Check the theme is something you're happy to share.";

  return (
    <div className="flex flex-col gap-4" data-interactive>
      <p className="wr-in text-sm font-semibold uppercase tracking-[0.25em] text-white/70">That&apos;s a wrap</p>
      <p className="wr-in text-3xl font-extrabold leading-tight" style={{ animationDelay: "0.1s" }}>
        Share your {data.year}
      </p>

      <div className="wr-in flex gap-2" style={{ animationDelay: "0.2s" }} role="tablist">
        {(["story", "personality"] as Kind[]).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={kind === k}
            onClick={() => setKind(k)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
              kind === k ? "bg-white text-black" : "bg-white/15 text-white hover:bg-white/25"
            }`}
          >
            {k === "story" ? "Story poster" : "Personality card"}
          </button>
        ))}
      </div>

      <div
        className="wr-in mx-auto w-full overflow-hidden rounded-2xl bg-black/30 shadow-2xl ring-1 ring-white/20"
        style={{ animationDelay: "0.3s", maxWidth: kind === "story" ? 220 : 280, aspectRatio: kind === "story" ? "9 / 16" : "4 / 5" }}
      >
        {preview[kind] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview[kind]!} alt={`Your ${kind === "story" ? "story poster" : "personality card"}`} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-white/70">Drawing…</div>
        )}
      </div>

      <div className="wr-in flex flex-wrap justify-center gap-2" style={{ animationDelay: "0.4s" }}>
        <button
          type="button"
          onClick={() => act(false)}
          disabled={!canvases[kind]}
          className="rounded-full bg-white px-5 py-2.5 text-sm font-bold text-black transition hover:scale-[1.03] disabled:opacity-50"
        >
          Save image
        </button>
        {canShareFiles && (
          <button
            type="button"
            onClick={() => act(true)}
            disabled={!canvases[kind]}
            className="rounded-full bg-white/15 px-5 py-2.5 text-sm font-bold transition hover:bg-white/25 disabled:opacity-50"
          >
            Share…
          </button>
        )}
        <button
          type="button"
          onClick={onReplay}
          className="rounded-full bg-white/15 px-5 py-2.5 text-sm font-bold transition hover:bg-white/25"
        >
          Watch again
        </button>
      </div>

      {status && <p className="text-center text-sm text-white/80" role="status">{status}</p>}
      <p className="wr-in text-center text-xs leading-relaxed text-white/60" style={{ animationDelay: "0.5s" }}>
        {privacy}
      </p>
    </div>
  );
}
