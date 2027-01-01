import { useCallback, useLayoutEffect, useRef, type RefObject } from "react";

// The steps of a screen differ in the length of their words and the height of their picture, and each keeps its own
// size. What a turn would move in one frame glides there instead: the words from where the last step's stood, the
// page from where it was scrolled to. Nothing glides where the reader asked for less motion.
const MS = 420, EASE = "cubic-bezier(.3,.1,.2,1)", FAR = 160;
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const WORDS = ":scope>.vp-part>.vp-say";
// Where an element stands in `box` by the layout, whatever moves it on screen.
const place = (el: HTMLElement, box: HTMLElement) => { let y = 0; for (let at: Element | null = el; at instanceof HTMLElement && at !== box; at = at.offsetParent) y += at.offsetTop; return y; };

// For the step frame (src/components/step-parts.tsx). The function it returns is called as a turn begins, while the
// last step still stands.
export function useEasedTurn(stage: RefObject<HTMLElement | null>, turn: unknown) {
  const was = useRef<{ top: number; tall: number; scroll: number } | null>(null), floor = useRef<Animation | null>(null);
  const scroller = () => stage.current?.closest<HTMLElement>(".browser-main") ?? document.scrollingElement;
  const note = useCallback(() => {
    const box = stage.current, words = box?.querySelector<HTMLElement>(WORDS);
    // As seen, so a turn in the middle of another goes on from where things are.
    was.current = box && words && box.offsetParent ? { top: words.getBoundingClientRect().top - box.getBoundingClientRect().top, tall: box.offsetHeight, scroll: scroller()?.scrollTop ?? 0 } : null;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const from = was.current, box = stage.current, words = box?.querySelector<HTMLElement>(WORDS), page = scroller();
    was.current = null; floor.current?.cancel(); floor.current = null;
    if (!from || !box || !words || calm()) return;
    // A step that is far longer than the next (VQA's list on a phone) brings the words in from nearby, not all the way.
    const gone = Math.max(-FAR, Math.min(FAR, from.top - place(words, box)));
    if (Math.abs(gone) > 1) words.animate([{ translate: `0 ${gone}px` }, { translate: "0 0" }], { duration: MS, easing: EASE });
    // A shorter step would pull a page read to its foot up at once; its height is let down instead.
    const tall = box.offsetHeight;
    if (page && page.scrollTop < from.scroll - 1) {
      floor.current = box.animate([{ minHeight: `${from.tall}px` }, { minHeight: `${tall}px` }], { duration: MS, easing: EASE });
      page.scrollTop = from.scroll;
    }
  }, [turn]); // eslint-disable-line react-hooks/exhaustive-deps
  return note;
}

// For the engine, whose words change in place while its picture takes the height they leave: the words' box goes from
// one height to the next, and the picture follows it frame by frame.
export function useEasedHeight(ref: RefObject<HTMLElement | null>, turn: unknown) {
  const seen = useRef(0), run = useRef<Animation | null>(null);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const watch = new ResizeObserver(() => { seen.current = box.offsetHeight; });
    watch.observe(box);
    return () => watch.disconnect();
  }, [ref]);
  useLayoutEffect(() => {
    const box = ref.current, was = seen.current;
    if (!box) return;
    run.current?.cancel(); run.current = null; delete box.dataset.turning;
    const now = box.offsetHeight;
    if (!was || !now || Math.abs(was - now) < 2 || calm()) return;
    box.dataset.turning = "";
    const move = run.current = box.animate([{ height: `${was}px` }, { height: `${now}px` }], { duration: MS, easing: EASE });
    move.onfinish = () => { if (run.current === move) { run.current = null; delete box.dataset.turning; } };
  }, [ref, turn]);
}
