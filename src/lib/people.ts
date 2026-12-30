// The team members of a project are kept as one line of names, so names typed before staff had
// logins, and people without one, stay possible.
export const splitNames = (text: string | null) => (text ?? "").split(/\s*(?:,|;|&|\n|\band\b)\s*/i).map((s) => s.trim()).filter(Boolean);
export const joinNames = (names: string[]) => names.join(", ");
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const hasName = (names: string[], name: string) => names.some((n) => same(n, name));

const clean = (s: string) => s.trim().replace(/\s+/g, " ");
const TITLE = /^\s*(?:(?:dr|mr|mrs|ms|prof|sri|shri|smt)(?:\.\s*|\s+))+/i;
/** Two spellings with the same key are one person: capitals, spaces, dots and titles don't count. */
export const nameKey = (s: string) => clean(s.replace(TITLE, "").toLowerCase().replace(/\./g, " "));
/** One person's name and nothing else. */
export const isName = (s: string) => {
  const words = clean(s).split(" ");
  return words.length <= 5 && s.length <= 60 && words.every((w) => /^[\p{L}.'’-]+$/u.test(w)) && /\p{L}{3}/u.test(s);
};

// Team lines also say what people do ("Dr. A. Rao (MIS Expert)", "Interns_Asha, Ravi"), and some name no one.
const JOB = /^(?:director|head|prog|programme|manager|coordinator|res\w*ch|asso\w*|interns?|experts?|specialist|spl|moderator|executive|assistant|officer|consultant|engineer|vertical|compiled|designed|prepared|by)$/i;
const TITLED = /\b(?:director|head|manager|coordinator|asso\w*|interns?|expert|specialist|spl|moderator|assistant|officer|consultant|engineer)\b/i;
const TOPIC = /^(?:trainings?|workshops?|designs?|bag|cover|page|infographics|compilation|capacity|building|communications?|circularity|sustainability|banking|finance|team|people|there|were|worked)$/i;
const OFFICE = /^(?:NIUM|SBM|SPIU|PDMU|PDMC|UIIC|CITIIS|CDMA|IEC|EAP|UCF|MIS|IT|CB|TCB)$/;
const SEPARATOR = /[,;:\n()/_]|&(?=\s)|(?<=\s)&|\band\b|-(?=\s)|(?<=\s)-|(?<![\w.])\d+\.(?=\s)/gi;

type Found = { name: string; start: number; end: number; job: string | null };
/** The people in a line, where their names stand in it, and what it says they do. */
export function readNames(text: string | null): Found[] {
  const line = text ?? "";
  const found: Found[] = [];
  /** From "Interns_": holds for the names after it, until the line ends or another one comes. */
  let heading: string | null = null;
  let last: Found | null = null;
  const part = (from: number, to: number, after: string) => {
    const raw = line.slice(from, to);
    const title = TITLE.exec(raw)?.[0].length ?? 0;
    const words = [...raw.slice(title).matchAll(/\S+/g)].map((m) => ({ w: m[0], at: from + title + m.index }));
    const bare = (w: string) => w.replace(/^[.'-]+|[.'-]+$/g, "");
    if (!words.length || words.some((x) => TOPIC.test(bare(x.w)))) return;
    const cut = words.findIndex((x) => JOB.test(bare(x.w)) || bare(x.w).split("-").every((p) => OFFICE.test(p)));
    const named = cut < 0 ? words : words.slice(0, cut);
    const says = cut < 0 ? "" : line.slice(words[cut]!.at, to);
    let end = named.length ? named.at(-1)!.at + named.at(-1)!.w.length : 0;
    // A full stop after a whole word ends the sentence; after an initial it belongs to the name.
    if (named.length && /\p{L}{3}\.$/u.test(named.at(-1)!.w)) end--;
    const name = named.length ? line.slice(named[0]!.at, end) : "";
    if (named.length && isName(name)) {
      last = { name: clean(name), start: named[0]!.at, end, job: job(says) ?? heading };
      found.push(last);
      return;
    }
    const said = job(raw);
    if (!said) return;
    if (/^[_:-]$/.test(after)) { heading = said; last = null; } else if (last && !last.job) last.job = said;
  };
  let from = 0;
  for (const m of line.matchAll(SEPARATOR)) {
    part(from, m.index, m[0]);
    if (m[0] === "\n") { heading = null; last = null; }
    from = m.index + m[0].length;
  }
  part(from, line.length, "");
  return found;
}
/** What a person does, tidied; null when the words only name an office. */
function job(says: string) {
  const s = clean(says).replace(/^(?:compiled|designed|prepared) by /i, "").replace(/\.$/, "");
  if (!TITLED.test(s) || s.length > 60) return null;
  return /^interns?$/i.test(s) ? "Intern" : /^res\w*ch asso\w*$/i.test(s) ? "Research Associate" : s;
}

/** Writes one person's name another way in a project's line; null when the line does not have it. */
export function renameIn(text: string | null, from: string, to: string) {
  const all = readNames(text);
  const hits = all.filter((f) => nameKey(f.name) === nameKey(from));
  if (!hits.length) return null;
  const plain = splitNames(text).map((n) => n.replace(TITLE, "")).every((n, i) => all[i] && clean(n) === all[i].name) && !/[()_\n]/.test(text!);
  if (plain) {
    const out: string[] = [];
    for (const n of splitNames(text).map((x) => (nameKey(x) === nameKey(from) ? to : x))) if (!out.some((o) => nameKey(o) === nameKey(n))) out.push(n);
    return joinNames(out);
  }
  // Anything else written on the line stays exactly as it is.
  return hits.reduceRight((line, f) => line.slice(0, f.start) + to + line.slice(f.end), text!);
}

function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    row = next;
  }
  return row[b.length]!;
}
const letters = (w: string) => [...w].sort().join("");
/** The same word, an initial of it, or one letter off (two when only swapped). */
const wordFits = (a: string, b: string) => {
  if (a === b || (Math.min(a.length, b.length) === 1 && a[0] === b[0])) return true;
  // "Prasanna" and "Prasannai" are two names.
  if (Math.min(a.length, b.length) < 6 || a.startsWith(b) || b.startsWith(a)) return false;
  const d = distance(a, b);
  return d === 1 || (d === 2 && letters(a) === letters(b));
};
/** Every word of the shorter name is in the longer one, and not by initials alone. */
function mayBeSame(a: string, b: string) {
  const [short, long] = [a.split(" "), b.split(" ")].sort((x, y) => x.length - y.length) as [string[], string[]];
  const left = [...long];
  let whole = false;
  for (const w of short) {
    // A whole word before an initial, so "Sekharan" finds the second word of "S Sekharan".
    const word = left.findIndex((x) => x.length > 1 && wordFits(w, x));
    const i = word >= 0 ? word : left.findIndex((x) => wordFits(w, x));
    if (i < 0) return false;
    if (w.length > 2 && left[i]!.length > 2) whole = true;
    left.splice(i, 1);
  }
  return whole;
}

export type TeamProject = { id: string; name: string; vertical_id: string; project_head: string | null; team_members: string | null };
export type TeamPerson = {
  key: string;
  name: string;
  /** The vertical with most of their projects first. */
  verticals: string[];
  projects: { id: string; name: string }[];
  /** What the projects say they do, if anything. */
  job: string | null;
  /** A fuller or more used spelling that may be the same person: only ever a suggestion. */
  like: string | null;
};

/** Everyone named as a project's head or team member, and who of them has no login yet. */
export function teamPeople(projects: TeamProject[], logins: string[]) {
  const all = new Map<string, { spellings: Map<string, number>; jobs: Map<string, number>; verticals: Map<string, number>; projects: Map<string, string> }>();
  /** Lines with something written but no name in it. */
  const remarks: { project: string; text: string }[] = [];
  const add = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
  for (const p of projects)
    for (const line of [p.project_head, p.team_members]) {
      const names = readNames(line);
      if (!names.length && line?.trim()) remarks.push({ project: p.name, text: clean(line) });
      for (const { name, job } of names) {
        const key = nameKey(name);
        const x = all.get(key) ?? { spellings: new Map(), jobs: new Map(), verticals: new Map(), projects: new Map() };
        all.set(key, x);
        add(x.spellings, name);
        if (job) add(x.jobs, job);
        if (!x.projects.has(p.id)) add(x.verticals, p.vertical_id);
        x.projects.set(p.id, p.name);
      }
    }
  // Between equally used spellings, one that isn't all capitals reads better.
  const most = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1] || Number(a[0] === a[0].toUpperCase()) - Number(b[0] === b[0].toUpperCase())).map(([k]) => k);
  const has = new Map(logins.map((l) => [nameKey(l), clean(l)]));
  const known = [...all].map(([key, x]) => ({ key, name: has.get(key) ?? most(x.spellings)[0]!, login: has.has(key), uses: x.projects.size }));
  for (const [key, name] of has) if (!all.has(key)) known.push({ key, name, login: true, uses: 0 });

  const full = (key: string) => key.split(" ").filter((w) => w.length > 1).length;
  const like = (key: string, uses: number) => {
    const rank = (o: { key: string; login: boolean; uses: number }) => [Number(o.login), full(o.key), o.key.split(" ").length, o.uses];
    const above = (a: number[], b: number[]) => { const i = a.findIndex((n, j) => n !== b[j]); return i < 0 ? 0 : a[i]! - b[i]!; };
    const mine = rank({ key, login: false, uses });
    const fits = known.filter((o) => o.key !== key && mayBeSame(key, o.key) && (above(rank(o), mine) || (o.key < key ? 1 : -1)) > 0).sort((a, b) => above(rank(b), rank(a)) || (a.key < b.key ? -1 : 1));
    const best = fits[0];
    // Two people it could be is no suggestion at all.
    return best && fits.every((o) => o === best || mayBeSame(o.key, best.key)) ? best.name : null;
  };
  const people: TeamPerson[] = [];
  const withLogin: { name: string; verticals: string[] }[] = [];
  for (const [key, x] of all) {
    const verticals = most(x.verticals);
    if (has.has(key)) withLogin.push({ name: has.get(key)!, verticals });
    else people.push({ key, name: most(x.spellings)[0]!, verticals, projects: [...x.projects].map(([id, name]) => ({ id, name })), job: most(x.jobs)[0] ?? null, like: like(key, x.projects.size) });
  }
  people.sort((a, b) => a.name.localeCompare(b.name));
  return { people, withLogin, remarks };
}
