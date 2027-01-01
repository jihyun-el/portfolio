import type { ComponentType } from "react";
import Link from "next/link";
import { getMiniBody, miniProjects, sitePath, type MiniProject } from "@/lib/content";
import { MarkdownWithFigures } from "@/components/project-detail";
import { MaskThumb } from "@/components/mask-threshold";
import { MirrorPoseThumb } from "@/components/mirror-pose-figure";
import { ProjectLinks } from "@/components/project-links";

// Card pictures, by the `thumb` name in content/mini-projects.json.
const thumbs: Record<string, ComponentType> = { "desk-assistant": () => <MaskThumb count />, "mirror-pose": () => <MirrorPoseThumb picture={sitePath("/images/mini-mirror-scene.jpg")} /> };

export const miniTag = (item: MiniProject) => [item.period, item.program, item.role].filter(Boolean).join(" · ");

// Where a mini project's repository is found: on its card, in the head of its detail and on its own page, the one
// place that also says what is there (`note`). A project without a public page has an empty `links`.
export function MiniLinks({ item, note = false }: { item: MiniProject; note?: boolean }) {
  return item.links.length ? <div className="mini-links"><ProjectLinks project={{ short: item.title, links: item.links }} named />{note && item.linksNote && <span>{item.linksNote}</span>}</div> : null;
}

// Short projects outside the two main ones: a quiet row of cards. A card
// opens in the drawer and has its own page for links that arrive from outside.
export function MiniProjects() {
  return <section className="sec" id="mini" aria-labelledby="mini-title"><div className="wrap">
    <div className="sec-h"><h2 id="mini-title">미니 프로젝트</h2></div>
    <MiniProjectGrid />
  </div></section>;
}

export function MiniProjectGrid({ compact = false }: { compact?: boolean }) {
  return <div className={`mini-grid${compact ? " mini-grid-screen" : ""}`}>{miniProjects.map((item) => {
      const Thumb = item.thumb ? thumbs[item.thumb] : undefined;
      return <article key={item.id}><Link href={`/mini/${item.id}/`}>
        {Thumb && <span className="mini-thumb"><Thumb /></span>}
        <span className="pr-tag num">{compact ? item.period : miniTag(item)}</span>
        <h3>{item.title}</h3>
        <span className="mini-summary">{item.summary}</span>
        <span className="mini-tags">{item.tags.join(" · ")}</span>
        <span className="read">자세히 보기<i aria-hidden="true">→</i></span>
      </Link><MiniLinks item={item} /></article>;
    })}</div>;
}

// The detail of one mini project, shared by the drawer and its own page.
export function MiniProjectBody({ item }: { item: MiniProject }) {
  const [overview, ...body] = getMiniBody(item.id).split(/\r?\n\r?\n/);
  return <>
    <MarkdownWithFigures>{overview}</MarkdownWithFigures>
    <p className="unit-stack">{item.tags.join(" · ")}</p>
    <MarkdownWithFigures>{body.join("\n\n")}</MarkdownWithFigures>
  </>;
}
