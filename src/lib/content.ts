import fs from "node:fs";
import path from "node:path";
import { withBasePath } from "../../scripts/paths.mjs";

export type Profile = {
  name: string;
  subtitle: string;
  role: string;
  // The same site under another title, each at its own address (/engineer/, /researcher/): only the title differs.
  roles: Record<string, string>;
  heroLines: string[];
  stats: string[];
  resume: Resume;
  links: { label: string; url: string }[];
};

// The 프로필 panel. Dates are "YYYY-MM" or "YYYY-MM-DD"; the lists and the timeline are both drawn from them. An entry
// with a `bar` also stands on the timeline: `ink` is the one black bar, `mute` a grey one, `open` an outlined one,
// `plan` a dashed one (not finished yet), `tick` a single mark for a week-long event.
export type ResumeBar = { label: string; tone: "ink" | "mute" | "open" | "plan" | "tick" };
export type Resume = {
  // `role` is the end of `title` that names what was held; it is the bold part.
  // `mark` names a logo drawn before the entry in the line on top (src/components/resume.tsx).
  experiences: { title: string; role: string; mark?: string; from: string; to: string; description: string; link?: { label: string; href: string }; bar?: ResumeBar }[];
  // `leaderboard` writes the contest's ranks from metrics.json instead of a hand-typed line.
  awards: { event: string; prize: string; date: string; detail?: string; leaderboard?: boolean }[];
  education: { title: string; mark?: string; from: string; to: string; detail?: string; bar?: ResumeBar }[];
  // A certificate or test: its name, the grade it gave (none where the name holds it), who runs it, and when.
  // `detail` holds the lines under the row, one each; **…** in them is set in bold.
  certs: { name: string; grade?: string; issuer: string; date: string; detail?: string[] }[];
};

export type Project = {
  id: string;
  short: string;
  title: string;
  period: string;
  role: string;
  summary: string;
  intro?: string;
  displayRole?: string;
  // The contest a project's award came from, shown above the award.
  contest?: string;
  outcome: string;
  skills: string[];
  defaultOpen: boolean;
  links?: { label: string; url: string }[];
  parts?: { id: string; title: string; description: string }[];
  // The head of a product's own scene: what was built under which constraint as its largest line, the words of it in
  // the signal's colour, then what the lead did, how far it got, the team in the small line, and the numbers behind it.
  // A line break in the title is kept on screen.
  home?: { title: string; accent?: string; sub?: string; line?: string; team?: string; stats?: string[] };
  // What a project without parts consists of, for its summary on the first screen.
  highlights?: { label: string; line: string }[];
};

export type Writing = { slug: string; title: string; excerpt: string; body: string };
// The stack as a table: a section is a row, a level a column (`levels`, from the technologies that led the work to those
// tried in a part of it), `use` says where it was used, and under a technology stands what was used through it. The 프로필 lists the `primary` languages.
export type StackItem = { name: string; icon: string; level: string; primary?: boolean; use?: string; under?: { name: string; icon: string }[] };
export type Stack = { levels: string[]; sections: { title: string; note?: string; items: StackItem[] }[] };
export type Milestone = { sha: string; date: string; title: string; description: string };
export type HistoryRepository = { id: string; projectId: string; title: string; branch: string; branches?: { name: string; snapshot: string; commits: number; authorCommits: number }[]; scopeNote: string; snapshot: string; commits: number; authorCommits: number; firstDate: string; lastDate: string; months: { month: string; count: number }[]; milestones: Milestone[] };
export type History = { author: string; method: string; months: string[]; repositories: HistoryRepository[] };
export type Metrics = { engine: { frontendBeforeMs: number; frontendAfterMs: number; computeMs: number; budgetMs: number; controlTicks: number; note: string }; vqa: { matrix: { size: string; pixels: number; score: number }[]; stages: { label: string; score: number }[]; extraInference: { total: number; uncertain: number }; checks: { chance: { label: string; gain: number; range: number }; confirmed: { label: string; public: number; private: number }[] }; leaderboard: { rank: number; teams: number; private: { seoul: number; overall: number; score: number }; award: { name: string; teams: number } }; note: string }; app: { platforms: string[] } };
// The head of a unit's home scene: the problem it answers or what it is, its largest line, the line
// under it, and metric keys shown small.
export type CaseHome = { problem?: string; context?: string; title: string; sub?: string; stats?: string[] };
export type Case = { id: string; projectId: string; part?: string; repo: string; title?: string; short: string; home?: CaseHome; fold?: boolean; lead?: string[]; stack: string[]; hardest?: { title: string; body: string }[]; metrics: string[]; results?: string[] };
export type UnitWork = { label: string; line: string; body: string; anchor?: string };
export type UnitDoc = { overview: string; work: UnitWork[]; result?: UnitWork };
export type ContractStage = { id: string; owner: "app" | "engine"; name: string; rate: string; handoff?: { direction: "to-engine" | "to-app" | "both"; label: string }; input: string; output: string; rule: string };
export type BodyWindow = { channels: number; mixChannels: number; referenceChannels: number; bins: number; columns: number; hopMs: number; blockMs: number; receptiveField: number; lookahead: number; outputSlots: number[] };
export type Contracts = { engine: { lanes: { app: string; engine: string }; stages: ContractStage[]; threadRules: { subject: string; rule: string }[]; window: BodyWindow; note: string } };
export type MiniProject = { id: string; title: string; period: string; program: string; role?: string; summary: string; tags: string[]; thumb?: string;
  // Its public pages, such as its code repository (empty when it has none), and what a reader finds there.
  links: { label: string; url: string }[]; linksNote?: string };
const directory = path.join(process.cwd(), "content");

export const profile: Profile = JSON.parse(fs.readFileSync(path.join(directory, "profile.json"), "utf8"));
export const projects: Project[] = JSON.parse(fs.readFileSync(path.join(directory, "projects.json"), "utf8"));
export const stack: Stack = JSON.parse(fs.readFileSync(path.join(directory, "stack.json"), "utf8"));
export const stackItems = stack.sections.flatMap((section) => section.items);
// The technologies a home screen or a mini project's detail stands on, by the screen's id or the detail's address, up
// to three of the stack's own names: their logos stand by the way to the stack.
export const screenStack: Record<string, string[]> = JSON.parse(fs.readFileSync(path.join(directory, "screen-stack.json"), "utf8"));
export const stackIcon = (name: string) => stackItems.flatMap((item) => [item, ...(item.under ?? [])]).find((item) => item.name === name)?.icon;
export const history: History = JSON.parse(fs.readFileSync(path.join(directory, "history.json"), "utf8"));
export const metrics: Metrics = JSON.parse(fs.readFileSync(path.join(directory, "metrics.json"), "utf8"));
export const cases: Case[] = JSON.parse(fs.readFileSync(path.join(directory, "cases.json"), "utf8"));
export const contracts: Contracts = JSON.parse(fs.readFileSync(path.join(directory, "contracts.json"), "utf8"));
export const miniProjects: MiniProject[] = JSON.parse(fs.readFileSync(path.join(directory, "mini-projects.json"), "utf8"));

export function sitePath(pathname: string) {
  return withBasePath(process.env.PAGES_BASE_PATH || "", pathname);
}

// The posts have pages of their own and nothing on the site leads to them: their addresses are in applications already
// sent, so they stay up.
export function getWriting(): Writing[] {
  return fs.readdirSync(path.join(directory, "writing"))
    .filter((name) => name.endsWith(".md"))
    .sort()
    .map((name) => {
      const slug = name.slice(0, -3);
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
        throw new Error(`Use lowercase ASCII writing filenames: ${name}`);
      }
      const markdown = fs.readFileSync(path.join(directory, "writing", name), "utf8");
      const heading = markdown.match(/^# (.+)\r?\n/);
      if (!heading) throw new Error(`${name}: add a # title on the first line`);
      const body = markdown.slice(heading[0].length).trim();
      const excerpt = body.split(/\r?\n\r?\n/)[0].replace(/[*`]/g, "");
      return { slug, title: heading[1], excerpt, body };
    });
}

export function getProjectBody(id: string) {
  if (!projects.some((project) => project.id === id)) throw new Error(`Unknown project: ${id}`);
  return fs.readFileSync(path.join(directory, "projects", `${id}.md`), "utf8");
}

export function getProjectPartBody(id: string, part: string) {
  const project = projects.find((item) => item.id === id);
  if (!project?.parts?.some((item) => item.id === part)) throw new Error(`Unknown project part: ${id}/${part}`);
  return fs.readFileSync(path.join(directory, "projects", `${id}-${part}.md`), "utf8");
}

export function getMiniBody(id: string) {
  if (!miniProjects.some((item) => item.id === id)) throw new Error(`Unknown mini project: ${id}`);
  return fs.readFileSync(path.join(directory, "mini", `${id}.md`), "utf8");
}

// A unit is a project part, or a whole project that has no parts. Its Markdown is one overview
// paragraph, then a `## 라벨` section per piece of work: the first paragraph is the line the card
// shows, the rest opens under it. The `결과` section fills the card's result slot.
export function getUnitDoc(id: string, part?: string): UnitDoc {
  const markdown = (part ? getProjectPartBody(id, part) : getProjectBody(id)).replace(/\r\n/g, "\n");
  const [overview, ...sections] = markdown.split(/^## /m);
  const items = sections.map((section): UnitWork => {
    const end = section.indexOf("\n");
    const anchor = section.match(/<!--\s*anchor:\s*([a-z0-9-]+)\s*-->/);
    const [line, ...body] = section.slice(end + 1).replace(anchor?.[0] ?? "", "").trim().split(/\n\n+/);
    return { label: section.slice(0, end).trim(), line: line.trim(), body: body.join("\n\n"), anchor: anchor?.[1] };
  });
  return { overview: overview.trim(), work: items.filter((item) => item.label !== "결과"), result: items.find((item) => item.label === "결과") };
}

export function getSiteUrl() {
  const configured = process.env.PAGES_SITE_URL;
  if (!configured) return null;
  const url = new URL(configured);
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("PAGES_SITE_URL must be an HTTP URL");
  return url.href.replace(/\/$/, "");
}
