# Claude Wrapped

A Spotify-Wrapped-style year in review of someone's time with Claude, built
from [`SKILL.md`](./SKILL.md) as a web app anyone can use at **`/wrapped`**.

## Privacy

Everything runs in the visitor's browser. Files are read with the File API and
parsed on the device; nothing is uploaded, and the page is static (no server
code, no database). The share posters show numbers, the top project name, the
favourite model and the personality — never prompt text. The story cards do
show prompt text (first, latest, longest sitting) on screen only.

## Two sources

| Source | What to pick | What it can show |
|---|---|---|
| **Claude Code** | `~/.claude/projects` (folder, `.jsonl` files, or a `.zip` of it) | hours together, Claude's working hours, streaks, peak hour, projects, tools, models, tokens, API value, personality |
| **claude.ai** | the data export (Settings → Privacy → Export data): the `.zip` or `conversations.json` | chats, messages, streaks, peak hour, busiest month, themes, longest chat, catchphrase, personality |

claude.ai's export has no usage or timing data, so hours, tokens, cost, models
and tools are skipped for it rather than guessed.

## How the numbers are counted

- **Prompts** are only what the person typed: lines tagged `origin.kind =
  "human"`, or in older logs, user text that isn't a tool result, slash
  command, system reminder, compaction summary or sub-agent message.
- **Usage is counted once per API message.** Claude Code writes one log line
  per content block and repeats the message's usage on each; summing lines
  would roughly double tokens and cost (measured: exactly 2.00× on a real log).
- **Hours together** = sittings built from those prompts (a new sitting after a
  30-minute gap), plus 5 minutes after the last prompt of each sitting.
- **Claude hours** = per session, from each prompt (or each burst of background
  work after a 30-minute pause) to the last thing Claude did, summed across
  sessions — so parallel sessions add up.
- **Sessions run from temp folders** (SDK / subprocess runs) are skipped;
  sessions in the home folder or app folders are grouped as **Scratch**.
- **API value** uses Anthropic's list prices as of November 2026
  (`src/lib/wrapped/pricing.ts`), cache writes at the 5-minute rate, fast mode
  at 2×. It's an equivalent, not a bill. Models without a known price are
  reported separately rather than priced at zero.
- **Value multiplier** = API value ÷ (plan price × months from the first to the
  last active month). When the plan cost more than the API would have, the
  story says so instead of showing a fractional "multiplier".
- **Themes** (claude.ai) are words and phrases that recur across chat titles;
  each chat counts toward one theme, so totals add up.
- **Personality** is chosen by fixed rules over these numbers (night-time share,
  streak, tool mix, project count, chat depth), and its line quotes a real stat.
- All dates and hours use the visitor's own time zone.

## Verification

The engine was run on a real Claude Code log and cross-checked against an
independent Python computation over the same frozen copy: prompts, messages,
tool calls, tokens and API value matched exactly. The same log read through the
browser UI produced the same figures.
