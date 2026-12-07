"use client";

// Reads what the visitor picks — a Claude Code projects folder, .jsonl files,
// a claude.ai export .zip, or conversations.json — entirely in the browser.
// Nothing is uploaded: files are read with the File API and parsed in place.

import JSZip from "jszip";
import { CodeLogAccumulator } from "@/lib/wrapped/code-logs";
import { parseConversations, type ChatRecord } from "@/lib/wrapped/chats";

export type Loaded =
  | { kind: "code"; acc: CodeLogAccumulator; files: number }
  | { kind: "chat"; records: ChatRecord[] };

export interface Progress {
  done: number;
  total: number;
  label: string;
}

/** Thrown with a message that is safe to show the visitor as-is. */
export class LoadError extends Error {}

const yieldToUi = () => new Promise<void>((r) => setTimeout(r, 0));

function pathOf(f: File): string {
  return (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
}

function sessionFromPath(path: string): string {
  const base = path.split(/[\\/]/).pop() ?? path;
  return base.replace(/\.jsonl$/i, "");
}

/**
 * Stream a File's text line by line, yielding to the UI regularly so a very
 * large log doesn't freeze the tab. Falls back to file.text() where streams
 * are unavailable.
 */
async function eachLine(
  file: Blob,
  onLine: (line: string) => void,
  onBytes: (n: number) => void,
): Promise<void> {
  if (typeof file.stream !== "function" || typeof TextDecoder === "undefined") {
    const text = await file.text();
    onBytes(file.size);
    text.split("\n").forEach(onLine);
    return;
  }
  const reader = file.stream().getReader();
  const decoder = new TextDecoder();
  let carry = "";
  let sinceYield = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    onBytes(value.byteLength);
    carry += decoder.decode(value, { stream: true });
    const lines = carry.split("\n");
    carry = lines.pop() ?? "";
    for (const line of lines) onLine(line);
    sinceYield += lines.length;
    if (sinceYield > 4000) {
      sinceYield = 0;
      await yieldToUi();
    }
  }
  carry += decoder.decode();
  if (carry) onLine(carry);
}

function looksLikeChatExport(name: string): boolean {
  return /(^|[\\/])conversations\.json$/i.test(name);
}

/** Pick the files that matter out of whatever was selected. */
function classify(files: File[]) {
  const jsonl = files.filter((f) => /\.jsonl$/i.test(f.name));
  // If a whole ~/.claude folder was picked, keep only session logs.
  const inProjects = jsonl.filter((f) => /(^|[\\/])projects[\\/]/.test(pathOf(f)));
  return {
    jsonl: inProjects.length ? inProjects : jsonl,
    zips: files.filter((f) => /\.zip$/i.test(f.name)),
    json: files.filter((f) => /\.json$/i.test(f.name)),
  };
}

export async function loadFiles(
  picked: File[],
  onProgress: (p: Progress) => void,
): Promise<Loaded> {
  const { jsonl, zips, json } = classify(picked);

  // ── Claude Code logs, picked directly ───────────────────────────────
  if (jsonl.length) {
    const acc = new CodeLogAccumulator();
    const total = jsonl.reduce((a, f) => a + f.size, 0) || 1;
    let done = 0;
    for (let i = 0; i < jsonl.length; i++) {
      const f = jsonl[i];
      const session = sessionFromPath(pathOf(f));
      onProgress({ done, total, label: `Reading session ${i + 1} of ${jsonl.length}` });
      await eachLine(
        f,
        (line) => acc.addLine(line, session),
        (n) => {
          done += n;
          onProgress({ done, total, label: `Reading session ${i + 1} of ${jsonl.length}` });
        },
      );
    }
    return { kind: "code", acc, files: jsonl.length };
  }

  // ── A .zip: either a claude.ai export or a zipped projects folder ───
  for (const zf of zips) {
    onProgress({ done: 0, total: 1, label: "Opening the archive" });
    let zip: JSZip;
    try {
      zip = await JSZip.loadAsync(zf);
    } catch {
      throw new LoadError(`${zf.name} isn't a readable .zip file.`);
    }
    const entries = Object.values(zip.files).filter((e) => !e.dir);

    const logs = entries.filter((e) => /\.jsonl$/i.test(e.name));
    if (logs.length) {
      const acc = new CodeLogAccumulator();
      for (let i = 0; i < logs.length; i++) {
        onProgress({ done: i, total: logs.length, label: `Reading session ${i + 1} of ${logs.length}` });
        const text = await logs[i].async("string");
        acc.addText(text, sessionFromPath(logs[i].name));
        await yieldToUi();
      }
      return { kind: "code", acc, files: logs.length };
    }

    const conv = entries.find((e) => looksLikeChatExport(e.name));
    if (conv) {
      onProgress({ done: 0, total: 1, label: "Reading your conversations" });
      return { kind: "chat", records: parseChatJson(await conv.async("string")) };
    }
  }

  // ── conversations.json picked directly ──────────────────────────────
  const conv = json.find((f) => looksLikeChatExport(f.name)) ?? json[0];
  if (conv) {
    onProgress({ done: 0, total: 1, label: "Reading your conversations" });
    const records = parseChatJson(await conv.text());
    if (records.length) return { kind: "chat", records };
  }

  throw new LoadError(
    "Nothing to read there. Pick your Claude Code projects folder (or its .jsonl files), or your claude.ai export (.zip or conversations.json).",
  );
}

function parseChatJson(text: string): ChatRecord[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new LoadError("That conversations.json couldn't be read — is it the file from your claude.ai export?");
  }
  const records = parseConversations(data);
  if (!records.length) {
    throw new LoadError("No conversations found in that file. It should be conversations.json from the claude.ai export.");
  }
  return records;
}
