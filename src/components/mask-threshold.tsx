"use client";

import { useEffect, useRef, useState } from "react";
import sample from "@/lib/mask-sample.json";

// The masking mini's two pictures. First why there is a model at all: where the found text leaves the PC and where the
// model stands; the same memo as the outside AI would receive it, masked by format rules alone and by the model, under
// each how many of the 95 items in a teammate's test were left readable; and the background in three short parts. Then, inside its unit of work, the model's one decision on one screen: how sure it must be before a word is let through. Left, a memo
// about to go to an outside AI, each line holding one thing to hide (the last holds none); right, the loss at each of
// the 24 thresholds tried, where one miss weighs ten wrong masks. Moving the threshold changes both. The memo is made
// up; what is masked on it and how surely is the shipped model's own output, and the counts are its record on 131
// documents (src/lib/mask-sample.json, written by the exporter beside the notes).
type Mask = { line: number; from: number; to: number; score?: number; ask?: boolean };
type Line = { text: string; from: number; to: number; kind: string; hide: boolean };
const LINES = sample.lines as Line[], STEPS = sample.steps as { at: number; miss: number; wrong: number; masks: Mask[] }[];
const CHOSEN = STEPS.findIndex((step) => step.at === sample.chosen);
const loss = (step: { miss: number; wrong: number }) => step.miss * sample.missCost + step.wrong;
const MOST = Math.max(...STEPS.map(loss));
const SWEEP_MS = 125;

// A line cut where its state changes: plain words, a bar over what is masked (`ask` where a person is asked), and
// what should have been hidden and was not.
function runs(line: Line, masks: Mask[]) {
  const state = [...line.text].map((_, i) => {
    const over = masks.find((mask) => i >= mask.from && i < mask.to);
    return over ? (over.ask ? "ask" : "mask") : line.hide && i >= line.from && i < line.to ? "leak" : "plain";
  });
  const cuts = state.flatMap((s, i) => (i === 0 || s !== state[i - 1] ? [i] : []));
  return cuts.map((from, k) => ({ from, state: state[from], text: line.text.slice(from, cuts[k + 1]) }));
}
function verdict(line: Line, masks: Mask[]) {
  const ask = masks.some((mask) => mask.ask), word = line.text.slice(line.from, line.to);
  if (!line.hide) return masks.length ? { state: "wrong", name: `‘${word}’ 잘못 가림`, ask } : { state: "pass", name: `‘${word}’ 통과`, ask };
  const hidden = [...word].filter((_, i) => masks.some((mask) => line.from + i >= mask.from && line.from + i < mask.to)).length;
  return hidden === word.length ? { state: "hidden", name: `${line.kind} 가림`, ask } : { state: "leak", name: `${line.kind} ${hidden ? "일부 놓침" : "놓침"}`, ask };
}
const Words = ({ line, masks }: { line: Line; masks: Mask[] }) => <>{runs(line, masks).map((run) => <span key={run.from} data-s={run.state}>{run.text}</span>)}</>;

const CASE = sample.case as { lines: Line[]; total: number; rules: { left: number; masks: Mask[] }; model: { left: number; masks: Mask[] } };

// What goes out in place of a word, written as the app writes it: its kind and a letter (people, companies) or a number,
// the same wherever the same word stands, so a reader of the text still sees who did what.
const ALIAS: Record<string, { kind: string; letter?: boolean }> = { 이름: { kind: "인물", letter: true }, 전화번호: { kind: "전화" }, 회사: { kind: "회사", letter: true }, 비밀번호: { kind: "키" } };
const aliases = (() => {
  const given = new Map<string, string>(), count: Record<string, number> = {};
  return CASE.lines.map((line) => {
    const word = line.text.slice(line.from, line.to), { kind, letter } = ALIAS[line.kind];
    if (!given.has(word)) {
      const n = count[kind] = (count[kind] ?? 0) + 1;
      given.set(word, `${kind}_${letter ? String.fromCharCode(64 + n) : n}`);
    }
    return given.get(word)!;
  });
})();
const Sent = ({ index, masks }: { index: number; masks: Mask[] }) => <>{runs(CASE.lines[index], masks.filter((mask) => mask.line === index)).map((run) =>
  <span key={run.from} data-s={run.state === "mask" ? "name" : run.state}>{run.state === "mask" ? aliases[index] : run.text}</span>)}</>;

// The memo as the app sends it, for the card on the home (`count`: with what it changed) and beside the detail.
export function MaskThumb({ count = false }: { count?: boolean }) {
  return <span className="mask-thumb" data-count={count ? "" : undefined} aria-hidden="true"><span className="mask-sheet">
    {CASE.lines.slice(0, count ? 4 : 5).map((line, i) => <span className="mask-line" key={line.text}><Sent index={i} masks={CASE.model.masks} /></span>)}
    {count && <b className="mask-count">유출 {CASE.rules.left}개 → {CASE.model.left}개</b>}
  </span></span>;
}

const WHY = [
  { head: "간편한 검색, AutoRAG와 Dazzi", body: "AutoRAG Agent와 데스크톱 앱 Dazzi는 문서 · 메신저 · 메일 · AI 대화 기록을 한 번에 검색해 출처와 함께 답한다." },
  { head: "찾은 구절은 외부 모델로", body: "색인은 PC에 남지만, 답을 만들 때 찾은 구절이 남의 이름과 연락처까지 외부 모델로 나간다. 팀은 해커톤에서 이 지점에 집중했다." },
  { head: "지우지 않고 ‘인물_A’로 모음", body: "같은 이름은 어느 글에서나 같은 ‘인물_A’로 바꾼다. 이름은 숨기고, 누가 한 일인지는 외부 모델이 읽을 수 있게 남긴다." },
];
// The way a piece of text goes, from the PC to the outside model; the model stands at the last step inside.
const WAY = [{ name: "내 자료", what: "문서 · AI 대화 기록" }, { name: "AutoRAG 검색", what: "질문에 맞는 구절" }, { name: "마스킹 모델", what: "찾아서 ‘인물_A’로 바꿈", own: true }];

export function MaskCase() {
  const { lines, total, rules, model } = CASE;
  const side = (name: string, note: string, { left, masks }: { left: number; masks: Mask[] }) => <div className="mask-pane" data-left={left ? "" : undefined}>
    <p><b>{name}</b><span>{note}</span></p>
    <div className="mask-letter">
      <ol>{lines.slice(0, 4).map((line, i) => <li key={line.text} className="mask-line"><Sent index={i} masks={masks} /></li>)}</ol>
      <p className="mask-left"><b className="num">{left}<small>개</small></b><span>{left ? `개인정보 ${total}개 중 그대로 나간 수` : `같은 ${total}개 중 그대로 나간 수`}</span></p>
    </div>
  </div>;
  return <figure className="mask-figure mask-case">
    <figcaption>컴퓨터의 글을 찾아 주는 AI, 찾은 글은 외부 모델로 나간다</figcaption>
    <div className="mask-way">
      <div className="mask-pc"><span className="mask-where">내 PC</span><ol>{WAY.map((step) => <li key={step.name} data-own={step.own ? "" : undefined}><b>{step.name}</b><span>{step.what}</span></li>)}</ol></div>
      <div className="mask-out"><span className="mask-where">PC 밖</span><p><b>외부 모델</b><span>받은 글로 답을 만듦</span></p></div>
    </div>
    <div className="mask-panes">{side("규칙만 썼을 때", "외부 모델이 받는 글", rules)}{side("마스킹 모델을 썼을 때", "외부 모델이 받는 글", model)}</div>
    <p className="mask-note">숫자는 평가를 맡은 팀원이 자신의 시험 문서 3건에서 잰 결과다. 글은 예시이고, 가린 자리는 두 방법의 실제 출력이다.</p>
    <ol className="mask-why" aria-label="배경">{WHY.map((item, i) => <li key={item.head}><b><i className="num">{i + 1}</i>{item.head}</b><p>{item.body}</p></li>)}</ol>
  </figure>;
}

export function MaskThreshold() {
  const [index, setIndex] = useState(CHOSEN);
  const root = useRef<HTMLElement>(null), touched = useRef(false);
  const choose = (next: number) => { touched.current = true; setIndex(next); };

  // Once, as it first comes into view, the threshold comes down from the highest tried to the one the app uses.
  useEffect(() => {
    const figure = root.current;
    if (!figure || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0;
    const seen = new IntersectionObserver((entries) => {
      if (touched.current || !entries.some((entry) => entry.isIntersecting)) return;
      seen.disconnect();
      let at = STEPS.length - 1;
      setIndex(at);
      timer = window.setInterval(() => {
        if (touched.current || at <= CHOSEN) { window.clearInterval(timer); return; }
        setIndex(--at);
      }, SWEEP_MS);
    }, { threshold: 0.4 });
    seen.observe(figure);
    return () => { seen.disconnect(); window.clearInterval(timer); };
  }, []);

  const step = STEPS[index], first = STEPS[0].at, last = STEPS[STEPS.length - 1].at;
  return <figure className="mask-figure" ref={root}>
    <div className="mask-panes">
      <div className="mask-pane">
        <p><b>외부 모델로 보내는 글</b><span>예시 글 · 앱에 넣은 모델의 출력</span></p>
        <ol className="mask-memo">{LINES.map((line, i) => {
          const masks = step.masks.filter((mask) => mask.line === i), is = verdict(line, masks);
          return <li key={line.text}>
            <span className="mask-line" aria-hidden="true"><Words line={line} masks={masks} /></span>
            <span className="mask-is" data-is={is.state}><b>{is.name}</b>{is.ask && <em>사람에게 확인</em>}</span>
          </li>;
        })}</ol>
      </div>
      <div className="mask-pane">
        <p><b>기준 점수 <i className="num">{step.at.toFixed(2)}</i></b><span>막대를 끌어서 바꾸기</span></p>
        <div className="mask-chart">
          <p className="mask-sum num"><span>손해</span><b>{loss(step).toLocaleString("ko-KR")}</b><span><i data-k="miss" />놓침 {step.miss} × {sample.missCost}</span><span><i data-k="wrong" />잘못 가림 {step.wrong}</span></p>
          <div className="mask-cols">
            {STEPS.map((item, i) => <span key={item.at} data-on={i === index ? "" : undefined} aria-hidden="true">
              <i data-k="wrong" style={{ height: `${(item.wrong / MOST * 100).toFixed(2)}%` }} /><i data-k="miss" style={{ height: `${(item.miss * sample.missCost / MOST * 100).toFixed(2)}%` }} />
            </span>)}
            <input type="range" min={0} max={STEPS.length - 1} step={1} value={index} aria-label="기준 점수" aria-valuetext={`${step.at}: 놓침 ${step.miss}개, 잘못 가림 ${step.wrong}개`}
              onPointerDown={() => { touched.current = true; }} onChange={(event) => choose(Number(event.target.value))} />
          </div>
          <p className="mask-ends num"><span><b>{first.toFixed(2)}</b> 앱의 기준</span><span>{last.toFixed(2)}</span></p>
        </div>
      </div>
    </div>
    <p className="mask-note">점수가 기준 이상인 말을 가리고, {sample.sure} 미만은 사람에게 확인을 받는다. 손해는 대화 문서 131개에서 쟀다.</p>
  </figure>;
}
