// The three clocks of the engine design, drawn from the engine's run over a real performance:
// the singer (observed, never controlled), the follower (stops when there is no evidence) and the
// accompaniment (never stops, never goes back, never jumps).
import { STATES, TOTAL, accompTempo, accompU, anchorU, coupleGain, frozenFor, passShift, sceneAt, singerSeen, singerU, sungNote } from "@/lib/halt-score";
import { cssColour } from "@/lib/stage-ground";

// The strip sits on the panorama's stage and is drawn in its ink (`--stage-ink` over `--stage`), in the steps the words
// around it use: full ink, the words' softer ink, a tick, a rule. Read once per theme, from the page itself.
type Palette = { INK: string; MID: string; DIM: string; FAINT: string; GUIDE: string; GLOW: number };
const palettes: Partial<Record<"dark" | "light", Palette>> = {};
function palette(el: Element): Palette {
  const dark = document.documentElement.classList.contains("dark"), key = dark ? "dark" : "light";
  if (palettes[key]) return palettes[key];
  const ink = cssColour(el, "--stage-ink") ?? (dark ? [231, 229, 235] : [35, 35, 35]), stage = cssColour(el, "--stage") ?? (dark ? [17, 15, 21] : [250, 250, 250]);
  const mix = (part: number) => `rgb(${ink.map((v, i) => Math.round(stage[i] + (v - stage[i]) * part)).join(",")})`;
  return palettes[key] = { INK: mix(1), MID: mix(0.66), DIM: mix(0.25), FAINT: mix(0.11), GUIDE: `rgba(${ink.join(",")},.18)`, GLOW: dark ? 14 : 3.75 };
}

export function clockStates(t: number) {
  // The singer as sung (the notes of the take); the follower named still once the silence lasts, not at every consonant.
  const scene = sceneAt(t), v = sungNote(t);
  const singer = scene.name === "전주" ? "노래 시작 전" : scene.name === "후주" ? "노래 종료" : v.pitch === null ? "쉼 · 무음" : "노래 중";
  const follower = frozenFor(t) > 0.3 ? "관측 없음 · 정지" : "관측 반영 중";
  const speed = `${accompTempo(t).toFixed(2)}×`;
  const accomp = !singerSeen(t) ? `단독 진행 ${speed}` : coupleGain(t) < 0.2 ? `고유 템포로 진행 ${speed}` : `추종 중 ${speed}`;
  return { scene, singer, follower, accomp };
}

// The singer has finished once the last note ends; after that only the piano plays.
const SONG_END = (() => { const last = [...STATES].reverse().find((s) => s.pitch !== null)!; return last.start + last.dur; })();
const singing = (tau: number) => singerU(tau) - passShift(tau) < SONG_END;
function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, color: string, font: string, size = 11, weight = 600, align: CanvasTextAlign = "left") {
  ctx.font = `${weight} ${size}px ${font}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = "middle"; ctx.fillText(s, x, y);
}

/* ---------- The strip: three cursors on the score around the singer ---------- */
const BAND = 12;
export function drawStrip(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, font: string) {
  const { INK, MID, DIM, FAINT, GUIDE, GLOW } = palette(ctx.canvas);
  ctx.clearRect(0, 0, w, h);
  // The rows share the strip above a band at its foot that names the two ends of time, so no note runs under the words.
  // The rows beside the strip are as high as these (.clock-rows p, 3 × height + BAND = .clock-track).
  const span = 6, centre = singerU(t), X = (beat: number) => w / 2 + (beat - centre) / span * (w / 2 - 8), rowH = (h - BAND) / 3;
  const rows: { at: number; draw: (x: number, y: number) => void }[] = [
    { at: centre, draw: (x, y) => { ctx.strokeStyle = singing(t) ? MID : DIM; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.stroke(); } },
    { at: anchorU(t), draw: (x, y) => { ctx.fillStyle = INK; ctx.fillRect(x - 4.5, y - 4.5, 9, 9); } },
    { at: accompU(t), draw: (x, y) => { ctx.save(); ctx.shadowColor = INK; ctx.shadowBlur = GLOW; ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.lineTo(x + 7, y); ctx.lineTo(x, y + 7); ctx.lineTo(x - 7, y); ctx.fill(); ctx.restore(); } },
  ];
  const loopStart = Math.floor(centre / TOTAL) * TOTAL;
  rows.forEach((row, r) => {
    const y = rowH * (r + 0.5);
    ctx.fillStyle = FAINT; ctx.fillRect(0, y - 1, w, 2);
    // Written notes as ticks along each row so distance reads in notes.
    for (const base of [loopStart - TOTAL, loopStart, loopStart + TOTAL]) STATES.forEach((s) => {
      const x0 = X(base + s.start), x1 = X(base + s.start + s.dur);
      if (x1 < 0 || x0 > w || s.pitch === null) return;
      ctx.fillStyle = DIM; ctx.fillRect(x0 + 1, y - 4, Math.max(1, x1 - x0 - 3), 8);
    });
    row.draw(X(row.at), y);
  });
  ctx.strokeStyle = GUIDE; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h - BAND); ctx.stroke(); ctx.setLineDash([]);
  text(ctx, "← 지난 음", 4, h - BAND / 2, MID, font, 10, 600);
  text(ctx, "다음 음 →", w - 4, h - BAND / 2, MID, font, 10, 600, "right");
}
