"use client";

import { SessionProvider } from "next-auth/react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Pages that never need a signed-in session. They skip SessionProvider so a
 * visit makes no request to the auth API (no serverless call, no database
 * lookup): Claude Wrapped runs entirely in the browser, and Besharam uses its
 * own anonymous player tokens.
 */
const SESSIONLESS = ["/wrapped", "/besharam"];

export function Providers({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  if (SESSIONLESS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return <>{children}</>;
  }
  return <SessionProvider>{children}</SessionProvider>;
}
