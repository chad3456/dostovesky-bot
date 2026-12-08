import type { Metadata } from "next";
import { WrappedApp } from "@/components/wrapped/wrapped-app";

export const metadata: Metadata = {
  title: "Claude Wrapped — free",
  description:
    "Your year with Claude as a tap-through story — hours together, streaks, peak hour, projects, tools, models and your Claude personality. Free, no sign-up, and it runs entirely in your browser.",
};

export default function WrappedPage() {
  return <WrappedApp />;
}
