import { stack } from "@/lib/content";
import icons from "@/lib/brand-icons.json";
import colors from "@/lib/brand-colors.json";
import type { CSSProperties } from "react";

type MarkPath = string | { d: string; paper: true };
// A brand's own colour: one for the light theme, one for the dark. A mark of several colours carries its own paths.
type Tint = string[];
type ColorMark = Tint | { viewBox: string; transform?: string; paths: { d: string; fill: Tint }[] };
type Mark = string | { viewBox: string; transform?: string; paths: MarkPath[] };

// A technology's logo in the text colour, so it follows the light and dark themes. A string is one
// 24×24 path from Simple Icons (CC0); an object carries a mark in its own coordinates, where a
// `paper` path is filled with the page colour to cover what lies behind it.
// `color` draws it in the brand's colours; a brand whose mark is black keeps the text colour.
export function Logo({ icon, color }: { icon?: string; color?: boolean }) {
  const mark = icon ? (icons as Record<string, Mark>)[icon] : undefined;
  if (!mark) return <span className="stack-logo" aria-hidden="true" />;
  const tint = color ? (colors as Record<string, ColorMark>)[icon!] : undefined;
  const fill = ([light, dark]: Tint) => ({ "--l": light, "--d": dark }) as CSSProperties;
  if (tint && !Array.isArray(tint)) return <svg className="stack-logo" viewBox={tint.viewBox} aria-hidden="true"><g transform={tint.transform}>{tint.paths.map((path, i) => <path key={i} className="tint" style={fill(path.fill)} d={path.d} />)}</g></svg>;
  const { viewBox, transform, paths }: { viewBox: string; transform?: string; paths: MarkPath[] } = typeof mark === "string" ? { viewBox: "0 0 24 24", paths: [mark] } : mark;
  return <svg className="stack-logo" viewBox={viewBox} aria-hidden="true"><g transform={transform} {...(tint ? { className: "tint", style: fill(tint) } : { fill: "currentColor" })}>{paths.map((path, i) => typeof path === "string" ? <path key={i} d={path} /> : <path key={i} d={path.d} fill="var(--paper)" />)}</g></svg>;
}

// The tech stack as one table: a row per field, a column per level, and the further left the larger the name. Under a
// name stand where it was used and what was used through it. A narrow pane drops the head row, so each cell names its own level.
export function StackSection() {
  return <section className="sec" id="skills" aria-labelledby="skills-title"><div className="wrap">
    <div className="sec-h"><h2 id="skills-title">기술 스택</h2></div>
    <div className="stack-table">
      <div className="stack-head" aria-hidden="true"><span />{stack.levels.map((level) => <span key={level}>{level}</span>)}</div>
      {stack.sections.map((section) => <section className="stack-row" key={section.title}>
        <h3>{section.title}{section.note && <small>{section.note}</small>}</h3>
        {stack.levels.map((level, i) => {
          const items = section.items.filter((item) => item.level === level);
          return <div className="stack-cell" data-rank={i} key={level}>{items.length > 0 && <><p className="stack-level">{level}</p>
            <ul>{items.map((item) => <li key={item.name}><p className="stack-name"><Logo icon={item.icon} color /><b>{item.name}</b></p>
              {item.use && <p className="stack-use">{item.use}</p>}
              {item.under && <ul className="stack-under">{item.under.map((part) => <li key={part.name}><Logo icon={part.icon} color />{part.name}</li>)}</ul>}</li>)}</ul></>}</div>;
        })}
      </section>)}
    </div>
  </div></section>;
}
