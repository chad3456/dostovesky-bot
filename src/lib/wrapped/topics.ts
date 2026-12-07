// Themes and catchphrases from chat titles, without sending anything anywhere.
//
// The skill asks Claude to name topics; a browser can't, so this finds the
// words and phrases that genuinely recur across titles and counts the chats
// that contain them. The story labels them as themes from your titles.

const STOP = new Set(
  `a an and are as at be but by can could did do does for from get got had has have how i if in into is it its
  me my of on or our so than that the their them then there these this to up us was we what when where which
  who why will with would you your yours not no yes vs via about over under after before more most new old
  using use used make making made create creating build building help helping need needs want wants
  question questions request requests guide guides tips tip ways way best simple quick basic basics overview
  explained explain explaining understanding understand analysis analyze analyzing review reviewing discussion
  general info information ideas idea options option list lists summary summarize summarizing
  chat conversation untitled new-chat assistance assist issue issues problem problems fix fixing help-with
  writing write rewrite rewriting draft drafting improve improving update updating check checking
  vs between across within without one two three four five six seven eight nine ten first second
  am be been being like just really very also please some any im ive id dont cant lets thats whats`
    .split(/\s+/)
    .filter(Boolean),
);

function tokens(title: string): string[] {
  return title
    .toLowerCase()
    .replace(/[’']/g, "")
    .split(/[^a-z0-9+#.]+/)
    .map((w) => w.replace(/^\.+|\.+$/g, ""))
    .filter((w) => w.length >= 2 && !/^\d+$/.test(w));
}

function titleCase(phrase: string): string {
  return phrase
    .split(" ")
    .map((w) => (w.length <= 3 && /[0-9+#.]/.test(w) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)))
    .join(" ");
}

export interface Theme {
  topic: string;
  count: number;
}

/**
 * Up to `max` themes, biggest first. Greedy: take the term found in the most
 * titles, set those chats aside, repeat — so one chat counts toward one theme
 * and the counts add up honestly.
 */
export function themesFromTitles(titles: string[], max = 6): Theme[] {
  const docs = titles.map((t) => {
    const words = tokens(t).filter((w) => !STOP.has(w));
    const terms = new Set<string>(words);
    for (let i = 0; i + 1 < words.length; i++) terms.add(`${words[i]} ${words[i + 1]}`);
    return terms;
  });

  const remaining = new Set(docs.map((_, i) => i));
  const out: Theme[] = [];
  while (out.length < max && remaining.size) {
    const df = new Map<string, number>();
    remaining.forEach((i) => docs[i].forEach((term) => df.set(term, (df.get(term) ?? 0) + 1)));

    let best: string | null = null;
    let bestScore = 0;
    df.forEach((count, term) => {
      if (count < 2) return;
      // Prefer a two-word phrase when it's nearly as common as its words.
      const score = count + (term.includes(" ") ? 0.5 : 0);
      if (score > bestScore || (score === bestScore && best !== null && term < best)) {
        best = term;
        bestScore = score;
      }
    });
    if (!best) break;

    const chosen: string = best;
    let count = 0;
    remaining.forEach((i) => {
      if (docs[i].has(chosen)) {
        remaining.delete(i);
        count += 1;
      }
    });
    const label = titleCase(chosen);
    out.push({ topic: label.length > 22 ? `${label.slice(0, 21)}…` : label, count });
  }
  return out;
}

/**
 * A phrase of 2-4 words that clearly repeats across titles (3+ chats), or null.
 * Longer phrases win ties, and phrases made only of filler words are ignored.
 */
/** Words as written (lower-cased, apostrophes kept), for quoting phrases back. */
function phraseWords(title: string): string[] {
  return title
    .toLowerCase()
    .replace(/[’]/g, "'")
    .split(/\s+/)
    .map((w) => w.replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, ""))
    .filter(Boolean);
}

const bare = (w: string) => w.replace(/'/g, "");

/**
 * Pure grammar words. A catchphrase may contain them ("explain like I am
 * five") but must carry at least two real words and not start or end on one.
 * Deliberately narrower than the theme stop-list: "explain" or "five" are
 * filler for a theme but perfectly good words in a phrase.
 */
const FUNCTION_WORDS = new Set(
  `a an and are as at be been being but by can could did do does for from had has have how i id if im in
  into is it its ive me my no not of on or our so than that the their them then there these this to up us
  vs via was we what when where which who why will with would you your am`
    .split(/\s+/)
    .filter(Boolean),
);

const isFunctionWord = (w: string) => FUNCTION_WORDS.has(bare(w)) || bare(w).length < 2;

/** "explain like i'm five" -> "explain like I'm five" */
function displayPhrase(words: string[]): string {
  return words.map((w) => (w === "i" ? "I" : w.startsWith("i'") ? `I${w.slice(1)}` : w)).join(" ");
}

export function catchphraseFromTitles(titles: string[]): { phrase: string; count: number } | null {
  const counts = new Map<string, number>();
  for (const t of titles) {
    const words = phraseWords(t);
    const seen = new Set<string>();
    for (let n = 2; n <= 6; n++) {
      for (let i = 0; i + n <= words.length; i++) {
        const gram = words.slice(i, i + n);
        if (isFunctionWord(gram[0]) || isFunctionWord(gram[gram.length - 1])) continue;
        if (gram.filter((w) => !isFunctionWord(w)).length < 2) continue;
        seen.add(displayPhrase(gram));
      }
    }
    seen.forEach((g) => counts.set(g, (counts.get(g) ?? 0) + 1));
  }
  let best: { phrase: string; count: number } | null = null;
  counts.forEach((count, phrase) => {
    if (count < 3) return;
    const len = phrase.split(" ").length;
    if (
      !best ||
      count > best.count ||
      (count === best.count && len > best.phrase.split(" ").length)
    ) {
      best = { phrase, count };
    }
  });
  return best;
}
