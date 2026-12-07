// Personality, decided by rules over the user's real numbers — never random,
// and every line quotes a stat that actually appears in their story.

import type { Archetype, Ranked } from "@/lib/wrapped/types";
import { hourLabel } from "@/lib/wrapped/time";

export interface ArchetypeInput {
  hourHistogram: number[];
  streakDays: number;
  activeDays: number;
  // Claude Code
  tools?: Ranked[];
  toolCalls?: number;
  projectCount?: number;
  peakHour: number;
  // claude.ai
  chats?: number;
  messages?: number;
  topicCount?: number;
}

function share(hist: number[], hours: number[]): number {
  const total = hist.reduce((a, b) => a + b, 0);
  if (!total) return 0;
  return hours.reduce((a, h) => a + (hist[h] ?? 0), 0) / total;
}

const NIGHT = [22, 23, 0, 1, 2, 3, 4];
const DAWN = [5, 6, 7, 8];

const SHELL = ["Bash", "BashOutput", "KillShell", "PowerShell"];
const BUILD = ["Edit", "MultiEdit", "Write", "NotebookEdit"];
const LOOK = ["Read", "Grep", "Glob", "LS", "WebFetch", "WebSearch"];
const DELEGATE = ["Task", "Agent"];

function toolShare(tools: Ranked[], total: number, names: string[]): number {
  if (!total) return 0;
  return tools.filter((t) => names.includes(t.name)).reduce((a, t) => a + t.count, 0) / total;
}

function fmt(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

/** Join sentences without doubling the period after labels like "11 p.m." */
function sentences(...parts: string[]): string {
  return parts
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => (/[.!?…]$/.test(p) ? p : `${p}.`))
    .join(" ");
}

function clip(line: string): string {
  return line.length <= 120 ? line : `${line.slice(0, 117).trimEnd()}…`;
}

export function pickArchetype(i: ArchetypeInput): Archetype {
  const night = share(i.hourHistogram, NIGHT);
  const dawn = share(i.hourHistogram, DAWN);
  const peak = hourLabel(i.peakHour);
  const tools = i.tools ?? [];
  const toolTotal = i.toolCalls ?? 0;
  const topTool = tools[0];

  // Ordered: the first rule that fits wins, so distinctive habits beat generic ones.
  if (night >= 0.35) {
    return {
      title: "The Night Owl",
      line: clip(
        sentences(`${Math.round(night * 100)}% of your work happened after 10 p.m`, `Peak hour: ${peak}`, "Sleep is a suggestion"),
      ),
    };
  }
  if (dawn >= 0.3) {
    return {
      title: "The Early Riser",
      line: clip(`${Math.round(dawn * 100)}% of your sessions started before 9 a.m. Coffee, then Claude.`),
    };
  }
  if (i.streakDays >= 30) {
    return {
      title: "The Devoted",
      line: clip(`${i.streakDays} days in a row without missing one. That's a habit, not a phase.`),
    };
  }

  if (toolTotal >= 50) {
    if (toolShare(tools, toolTotal, DELEGATE) >= 0.1) {
      return {
        title: "The Delegator",
        line: clip(`You sent out agents ${fmt(toolShare(tools, toolTotal, DELEGATE) * toolTotal)} times. Management material.`),
      };
    }
    if (toolShare(tools, toolTotal, SHELL) >= 0.35) {
      return {
        title: "The Shell Whisperer",
        line: clip(`${fmt(toolShare(tools, toolTotal, SHELL) * toolTotal)} terminal commands. The prompt is your natural habitat.`),
      };
    }
    if (toolShare(tools, toolTotal, BUILD) >= 0.35) {
      return {
        title: "The Builder",
        line: clip(`${fmt(toolShare(tools, toolTotal, BUILD) * toolTotal)} edits shipped. You came here to make things.`),
      };
    }
    if (toolShare(tools, toolTotal, LOOK) >= 0.4) {
      return {
        title: "The Investigator",
        line: clip(`${fmt(toolShare(tools, toolTotal, LOOK) * toolTotal)} reads and searches. You read the code before you change it.`),
      };
    }
  }

  if ((i.projectCount ?? 0) >= 12) {
    return {
      title: "The Explorer",
      line: clip(`${i.projectCount} different projects this year. Never the same folder twice.`),
    };
  }

  if (i.chats && i.messages) {
    const perChat = i.messages / i.chats;
    if (perChat >= 12) {
      return {
        title: "The Deep Diver",
        line: clip(`${perChat.toFixed(1)} messages per chat on average. You don't do small talk.`),
      };
    }
    if (i.chats >= 150 && perChat <= 4) {
      return {
        title: "The Rapid Fire",
        line: clip(`${fmt(i.chats)} chats, about ${perChat.toFixed(1)} messages each. Quick question, always.`),
      };
    }
    if ((i.topicCount ?? 0) >= 6) {
      return {
        title: "The Curious One",
        line: clip(`${fmt(i.chats)} chats across more topics than we could fit on one card.`),
      };
    }
  }

  if (topTool) {
    return {
      title: "The Collaborator",
      line: clip(sentences(`${i.activeDays} days together, mostly around ${peak}`, `${topTool.name} was your go-to`)),
    };
  }
  return {
    title: "The Collaborator",
    line: clip(sentences(`${i.activeDays} days together, mostly around ${peak}`, "A steady partnership")),
  };
}
