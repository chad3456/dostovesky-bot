import type { Metadata } from "next";
import { WrappedApp } from "@/components/wrapped/wrapped-app";

export const metadata: Metadata = {
  title: "Claude Wrapped",
  description:
    "Your year with Claude as a tap-through story — hours together, streaks, peak hour, projects, tools, models and your Claude personality. Runs entirely in your browser.",
};

export default function WrappedPage() {
  return <WrappedApp />;
}
