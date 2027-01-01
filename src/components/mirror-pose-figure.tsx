"use client";

import { type PointerEvent, useEffect, useRef, useState } from "react";
import sample from "@/lib/mirror-pose-sample.json";

type V2 = [number, number];
type V3 = [number, number, number];

// One sample photo: the joints found on the person and on the mirror image, and the 3D joints solved
// from the two (exported from the mirror-pose repository's saved reconstruction). 3D axes are x right,
// y away from the camera, z up. The camera is at the origin, the mirror is the plane n·p = d, and the
// camera-to-mirror distance is the unit.
const JOINTS = sample.joints as V3[], N = sample.normal as V3, D = sample.distance;
const NAMES = ["코", "왼눈", "오른눈", "왼귀", "오른귀", "왼어깨", "오른어깨", "왼팔꿈치", "오른팔꿈치", "왼손목", "오른손목", "왼골반", "오른골반", "왼무릎", "오른무릎", "왼발목", "오른발목"];
const LIMBS = [[5, 7], [7, 9], [6, 8], [8, 10], [11, 13], [13, 15], [12, 14], [14, 16], [5, 6], [5, 11], [6, 12], [11, 12]];
const BODY = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
const HEAD = 0.062;   // head radius as a share of body height
const WRIST = 9;      // the raised arm's wrist, shown first

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const along = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mirrored = (p: V3): V3 => { const k = 2 * (dot(N, p) - D); return [p[0] - k * N[0], p[1] - k * N[1], p[2] - k * N[2]]; };
const mean = <T extends number[]>(points: T[]) => points[0].map((_, k) => points.reduce((sum, p) => sum + p[k], 0) / points.length) as T;

const GHOSTS = JOINTS.map(mirrored);
const CAMERA: V3 = [0, 0, 0], TWIN = mirrored(CAMERA);
const FLOOR = Math.min(...JOINTS.map((p) => p[2])) - 0.04;
const TALL = Math.max(...JOINTS.map((p) => p[2])) - FLOOR;

// The room seen from above: `across` points from the camera to the mirror, `beside` runs along it.
const flat = Math.hypot(N[0], N[1]);
const across: V3 = [N[0] / flat, N[1] / flat, 0], beside: V3 = [-across[1], across[0], 0];
const wall = (D - N[2] * FLOOR) / flat;   // where the mirror meets the floor, measured along `across`
const onFloor = (a: number, b: number, z = FLOOR): V3 => [across[0] * a + beside[0] * b, across[1] * a + beside[1] * b, z];
const ROOM = [onFloor(wall - 2.6, -1.4), onFloor(wall, -1.4), onFloor(wall, 4.7), onFloor(wall - 2.6, 4.7)];
const BEYOND = [onFloor(wall, -1.4), onFloor(wall + 2.6, -1.4), onFloor(wall + 2.6, 4.7), onFloor(wall, 4.7)];
const MIRROR = [onFloor(wall, 0.75), onFloor(wall, 3.95), onFloor(wall, 3.95, FLOOR + TALL + 0.3), onFloor(wall, 0.75, FLOOR + TALL + 0.3)];
// What the view keeps in frame; the floor runs past the edges.
const SUBJECT = [...MIRROR, ...JOINTS, ...GHOSTS, CAMERA, TWIN];

// The photo standing in the scene where the lens throws it, SHOT in front of the camera: a line from the camera to a joint
// crosses it where the joint was found. FOCAL (px) was fitted to the 34 joints found on the photo.
const SHOT = 1.3, FOCAL = 2916.5;
const SHEET = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]): V3 => [(x - 0.5) * sample.image[0] / FOCAL * SHOT, SHOT, (0.5 - y) * sample.image[1] / FOCAL * SHOT]);
const onSheet = (p: V3) => along(CAMERA, p, SHOT / p[1]);
const CENTER = mean(SUBJECT);

// A view of the scene turned by `yaw` and tilted down by `pitch` (degrees), one unit to one pixel at the centre.
const REACH = 9;
function lens(yaw: number, pitch: number) {
  const cy = Math.cos(yaw * Math.PI / 180), sy = Math.sin(yaw * Math.PI / 180), cp = Math.cos(pitch * Math.PI / 180), sp = Math.sin(pitch * Math.PI / 180);
  const depth = (p: V3) => ((p[0] - CENTER[0]) * sy + (p[1] - CENTER[1]) * cy) * cp - (p[2] - CENTER[2]) * sp;
  const scale = (p: V3) => REACH / (REACH + depth(p));
  const place = (p: V3): V2 => {
    const x = p[0] - CENTER[0], y = p[1] - CENTER[1], z = p[2] - CENTER[2], k = scale(p);
    return [k * (x * cy - y * sy), -k * (z * cp + (x * sy + y * cy) * sp)];
  };
  return { depth, scale, place };
}

// The opening view looks along the mirror, so the room sits on the left and its reflection on the right.
const W = 423, H = 302, PHOTO = 0.1;
// It looks down far enough for the standing photo to leave the person clear.
const OPEN = { yaw: 14, pitch: 36 }, SWAY = 9, PERIOD = 14;
type Margin = { side: number; top: number; foot: number };
const NAMED: Margin = { side: 28, top: 20, foot: 28 }, BARE: Margin = { side: 18, top: 14, foot: 14 };

function Person({ points, radius }: { points: V2[]; radius: number }) {
  const head = mean(points.slice(0, 5)), neck = mean([points[5], points[6]]);
  return <>
    {LIMBS.map(([a, b]) => <line key={`${a}-${b}`} x1={points[a][0]} y1={points[a][1]} x2={points[b][0]} y2={points[b][1]} />)}
    <line x1={neck[0]} y1={neck[1]} x2={head[0]} y2={head[1]} />
    <circle className="mp-head" cx={head[0]} cy={head[1]} r={radius} />
  </>;
}

// Joints as dots. With `onSelect` each one can be pointed at or pressed to choose it.
function Dots({ points, selected, onSelect }: { points: V2[]; selected: number; onSelect?: (joint: number) => void }) {
  return <>{BODY.map((i) => <g key={i} onPointerEnter={onSelect && (() => onSelect(i))} onPointerDown={onSelect && (() => onSelect(i))}>
    {onSelect && <circle className="mp-hit" cx={points[i][0]} cy={points[i][1]} r={11} />}
    <circle className={i === selected ? "mp-dot on" : "mp-dot"} cx={points[i][0]} cy={points[i][1]} r={i === selected ? 4.6 : 2.4} />
  </g>)}</>;
}

function Camera({ at, className }: { at: V2; className: string }) {
  return <g className={className} transform={`translate(${at[0]} ${at[1]})`}><rect x={-10} y={-6.5} width={20} height={13} rx={2.5} /><rect x={-4} y={-9.5} width={8} height={3.5} rx={1} /><circle r={3.6} /></g>;
}

// One viewing angle fitted to the pane: whatever the angle, the people, the mirror and both cameras (and the photo, when it
// stands there) fill it.
function view(yaw: number, pitch: number, margin: Margin, subject: V3[]) {
  const eye = lens(yaw, pitch);
  const framed = subject.map(eye.place);
  const span = (k: number) => [Math.min(...framed.map((p) => p[k])), Math.max(...framed.map((p) => p[k]))];
  const [left, right] = span(0), [top, bottom] = span(1);
  const zoom = Math.min((W - 2 * margin.side) / (right - left), (H - margin.top - margin.foot) / (bottom - top));
  const ox = W / 2 - zoom * (left + right) / 2, oy = (margin.top + H - margin.foot) / 2 - zoom * (top + bottom) / 2;
  const place = (p: V3): V2 => { const [x, y] = eye.place(p); return [ox + zoom * x, oy + zoom * y]; };
  return { eye, zoom, place };
}
type View = ReturnType<typeof view>;
const route = (place: View["place"], points: V3[], close = false) => points.map(place).map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("") + (close ? "Z" : "");
const underFeet = (place: View["place"], points: V3[]): V2 => { const [x, y] = place([...mean([points[15], points[16]]).slice(0, 2), FLOOR] as V3); return [x, y + 17]; };

// The matrix that lays a w x h picture onto four points (its corners from the top left, clockwise).
function laidOn(w: number, h: number, to: V2[]) {
  const rows = [[0, 0], [w, 0], [w, h], [0, h]].flatMap(([x, y], i) => { const [u, v] = to[i]; return [[x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]]; });
  for (let i = 0; i < 8; i++) {
    let best = i;
    for (let k = i + 1; k < 8; k++) if (Math.abs(rows[k][i]) > Math.abs(rows[best][i])) best = k;
    [rows[i], rows[best]] = [rows[best], rows[i]];
    for (let k = 0; k < 8; k++) if (k !== i) { const m = rows[k][i] / rows[i][i]; for (let c = i; c < 9; c++) rows[k][c] -= m * rows[i][c]; }
  }
  const [a, b, c, d, e, f, g, i] = rows.map((row, k) => row[8] / row[k]);
  return `matrix3d(${[a, d, 0, g, b, e, 0, i, 0, 0, 1, 0, c, f, 0, 1].map((n) => n.toFixed(9)).join(",")})`;
}

// The room, the mirror and the reflection behind it, drawn for one viewing angle. The floor goes under this, the photo and
// what lies over it (the camera, the names) go on top.
function Scene({ seen, selected, onSelect }: { seen: View; selected: number; onSelect?: (joint: number) => void }) {
  const { eye, zoom, place } = seen;
  const path = (points: V3[], close = false) => route(place, points, close);
  const headSize = (points: V3[]) => HEAD * TALL * zoom * eye.scale(mean(points.slice(0, 5)));

  const joint = JOINTS[selected], ghost = GHOSTS[selected];
  const bounce = along(CAMERA, ghost, D / dot(N, ghost));   // where the camera's line to the mirror image meets the mirror
  const real = JOINTS.map(place), ghosts = GHOSTS.map(place);
  const twin = place(TWIN);

  // Painted far to near: whichever side of the mirror is farther from the viewer goes under the mirror.
  const room = <g key="room">
    <path className="mp-ray" d={path([CAMERA, joint])} />
    <path className="mp-ray" d={path([CAMERA, bounce, joint])} />
    <g className="mp-real"><Person points={real} radius={headSize(JOINTS)} /></g>
  </g>;
  const reflection = <g key="reflection">
    <g className="mp-ghost"><Person points={ghosts} radius={headSize(GHOSTS)} /></g>
    <path className="mp-ray virtual" d={path([bounce, ghost])} />
    <path className="mp-ray virtual" d={path([TWIN, bounce])} />
    <path className="mp-stand" d={path([TWIN, [TWIN[0], TWIN[1], FLOOR]])} />
    <Camera at={twin} className="mp-cam virtual" />
  </g>;
  const glass = <path key="glass" className="mp-mirror" d={path(MIRROR, true)} />;
  const roomIsNear = eye.depth(onFloor(wall - 1, 2)) < eye.depth(onFloor(wall + 1, 2));

  return <>
    {roomIsNear ? [reflection, glass, room] : [room, glass, reflection]}
    <g className="mp-ghost"><Dots points={ghosts} selected={selected} onSelect={onSelect} /></g>
    <g className="mp-real"><Dots points={real} selected={selected} onSelect={onSelect} /></g>
  </>;
}

function Floor({ place }: { place: View["place"] }) {
  return <><path className="mp-floor" d={route(place, ROOM, true)} /><path className="mp-floor virtual" d={route(place, BEYOND, true)} /></>;
}

// What lies over the standing photo: its edge, the lines from the camera to its corners and through the two places the joint
// was found, the camera and the names.
function Front({ place, selected, named }: { place: View["place"]; selected: number; named: boolean }) {
  const marks = [JOINTS[selected], GHOSTS[selected]].map(onSheet), cam = place(CAMERA), twin = place(TWIN);
  const top = place(along(MIRROR[3], MIRROR[2], 0.5)), real = underFeet(place, JOINTS), ghost = underFeet(place, GHOSTS);
  return <>
    <path className="mp-sheet" d={route(place, SHEET, true)} />
    {[...SHEET, [0, 0, FLOOR] as V3].map((p, i) => <path key={i} className="mp-stand" d={route(place, [CAMERA, p])} />)}
    {marks.map((p, i) => <path key={i} className="mp-ray" d={route(place, [CAMERA, p])} />)}
    {marks.map(place).map(([x, y], i) => <circle key={i} className="mp-dot on" cx={x} cy={y} r={3.6} />)}
    <Camera at={cam} className="mp-cam" />
    {named && <><text className="mp-label" x={real[0]} y={real[1]}>실제</text>
    <text className="mp-label" x={ghost[0]} y={ghost[1]}>거울상</text>
    <text className="mp-label" x={top[0]} y={top[1] - 7}>거울</text>
    <text className="mp-label" x={cam[0]} y={cam[1] + 21}>카메라</text>
    <text className="mp-label" x={twin[0]} y={twin[1] + 24}>거울 속 카메라</text></>}
  </>;
}

// The mirror's relation on the same photo. A joint and its reflection always lie along the mirror's normal, so the line
// through each of the 17 pairs runs towards one point, where that direction meets the picture. The point is found much
// as the engine's RANSAC finds its relation: from every two lines, keep the meeting point most lines pass near (within
// 100 px of the photo), then fit it to those lines alone (least squares). Lines that miss it, where a joint was found
// off its place, are drawn broken. Each line is drawn as its two joints give it, out to the point's column. The height
// is drawn taller than the width's scale so the fan can be read: a stretch keeps lines straight and lines through one
// point through one point.
const PAIRS = sample.real2d.map((real, i) => [real, sample.mirror2d[i]] as [V2, V2]);
const NEAR = 100, SHOULDER = 5;
const LINES = PAIRS.map(([[x1, y1], [x2, y2]]) => {
  const n = Math.hypot(y1 - y2, x2 - x1), a = (y1 - y2) / n, b = (x2 - x1) / n;
  return [a, b, -(a * x1 + b * y1)] as V3;
});
const meet = (which: number[]): V2 => {
  let xx = 0, xy = 0, yy = 0, bx = 0, by = 0;
  for (const i of which) { const [a, b, c] = LINES[i]; xx += a * a; xy += a * b; yy += b * b; bx -= a * c; by -= b * c; }
  const det = xx * yy - xy * xy;
  return [(bx * yy - xy * by) / det, (xx * by - xy * bx) / det];
};
const miss = (p: V2) => LINES.map(([a, b, c]) => Math.abs(a * p[0] + b * p[1] + c));
const [VANISH, AGREE] = (() => {
  let best: number[] = [];
  for (let i = 0; i < LINES.length; i++) for (let j = i + 1; j < LINES.length; j++) {
    const p = meet([i, j]);
    if (!Number.isFinite(p[0])) continue;
    const near = miss(p).flatMap((d, k) => (d < NEAR ? [k] : []));
    if (near.length > best.length) best = near;
  }
  const p = meet(best);
  return [p, new Set(miss(p).flatMap((d, k) => (d < NEAR ? [k] : [])))] as const;
})();

// Drawn twice: a wide pane, and for a phone a narrow one whose labels stay readable (taller stretch, larger type).
export function MirrorVanishing() {
  return <figure className="mirror-vanish">
    <figcaption>짝지은 관절의 선이 지나는 한 점</figcaption>
    <Fan width={720} stretch={1.8} pad={200} className="mv-wide" />
    <Fan width={430} stretch={2.6} pad={900} className="mv-narrow" />
  </figure>;
}

function Fan({ width, stretch, pad, className }: { width: number; stretch: number; pad: number; className: string }) {
  const left = -pad, right = VANISH[0] + 700, top = 250, bottom = 2860, sx = width / (right - left), sy = sx * stretch;
  const height = Math.round((bottom - top) * sy);
  const at = ([x, y]: V2): V2 => [(x - left) * sx, (y - top) * sy];
  const real = sample.real2d.map((p) => at(p as V2)), ghost = sample.mirror2d.map((p) => at(p as V2));
  const reach = PAIRS.map(([r, m]) => at([VANISH[0], r[1] + (m[1] - r[1]) * (VANISH[0] - r[0]) / (m[0] - r[0])]));
  const point = at(VANISH), edge = at([sample.image[0], 0])[0];
  const tall = (points: V2[]) => Math.max(...points.map((p) => p[1])) - Math.min(...points.map((p) => p[1]));
  const foot = (points: V2[]): V2 => [mean(points)[0], Math.max(...points.map((p) => p[1])) + 16];
  const kind = (i: number) => (i === SHOULDER ? "mv-line on" : AGREE.has(i) ? "mv-line" : "mv-line off");
  return <svg className={className} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="사진 속 실제 사람의 관절과 거울상에서 좌우를 바꿔 짝지은 관절을 이은 선들이 사진 오른쪽 바깥의 한 점으로 모인다. 그 점이 거울면에 수직인 방향의 소실점이다. 검출이 어긋난 몇 쌍은 그 점을 비켜 간다.">
      <line className="mv-edge" x1={edge} y1={0} x2={edge} y2={height} />
      <text className="mp-label mv-start mv-note" x={edge + 5} y={12}>사진 끝</text>
      {real.map((p, i) => <line key={i} className={kind(i)} x1={p[0]} y1={p[1]} x2={reach[i][0]} y2={reach[i][1]} />)}
      <g className="mp-ghost"><Person points={ghost} radius={HEAD * tall(ghost) * 0.6} /><Dots points={ghost} selected={SHOULDER} /></g>
      <g className="mp-real"><Person points={real} radius={HEAD * tall(real) * 0.6} /><Dots points={real} selected={SHOULDER} /></g>
      <line className="mv-lead" x1={point[0]} y1={point[1] + 8} x2={point[0]} y2={height - 30} />
      <circle className="mv-point" cx={point[0]} cy={point[1]} r={6} />
      <text className="mp-label" x={foot(real)[0]} y={foot(real)[1]}>실제</text>
      <text className="mp-label" x={foot(ghost)[0]} y={foot(ghost)[1]}>거울상</text>
      <text className="mp-label mv-end" x={real[SHOULDER][0] - 8} y={real[SHOULDER][1] + 4}>왼어깨</text>
      <text className="mp-label mv-start" x={ghost[SHOULDER][0] + 8} y={ghost[SHOULDER][1] - 6}>거울 속 오른어깨</text>
      <text className="mp-label mv-end mv-key" x={point[0] + 6} y={height - 16}>한 점 = 거울면에 수직인 방향의 소실점</text>
      <text className="mp-label mv-end mv-note" x={width - 8} y={12}>점선: 검출이 어긋나 비켜 간 쌍</text>
    </svg>;
}

// The scene in its layers: the floor, the people and the mirror, the photo, and what lies over it. The photo is laid in by the
// size the layers are shown at, so it keeps to its drawn edge at any size.
function Layers({ seen, selected, picture, named = false, onSelect }: { seen: View; selected: number; picture: string; named?: boolean; onSelect?: (joint: number) => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [fit, setFit] = useState<V3 | null>(null);   // the drawing's scale on screen and where its corner falls
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const watch = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect, k = Math.min(width / W, height / H);
      setFit([k, (width - W * k) / 2, (height - H * k) / 2]);
    });
    watch.observe(box);
    return () => watch.disconnect();
  }, []);
  const { eye, place } = seen, box = `0 0 ${W} ${H}`;
  const behind = eye.depth([0, SHOT, 0]) > eye.depth(mean(JOINTS));   // seen from the far side, the photo goes under the people
  return <span ref={ref} className="mirror-layers">
    <svg viewBox={box}><Floor place={place} /></svg>
    <svg viewBox={box} className="mirror-people"><Scene seen={seen} selected={selected} onSelect={onSelect} /></svg>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className="mirror-sheet" data-behind={behind ? "" : undefined} src={picture} alt="" draggable={false} style={fit ? { transform: laidOn(W, H, SHEET.map(place).map(([x, y]): V2 => [fit[1] + x * fit[0], fit[2] + y * fit[0]])) } : { visibility: "hidden" }} />
    <svg viewBox={box} className="mirror-front"><Front place={place} selected={selected} named={named} /></svg>
  </span>;
}

// A still of the scene, for the card on the home page and the symbol beside the detail.
const STILL = view(OPEN.yaw, OPEN.pitch, BARE, [...SUBJECT, ...SHEET]);
export function MirrorPoseThumb({ picture }: { picture: string }) {
  return <span className="mirror-thumb" aria-hidden="true"><Layers seen={STILL} selected={WRIST} picture={picture} /></span>;
}

// `picture` stands for the sample photo: a mannequin set on the same joints and drawn from the same camera.
export function MirrorPoseFigure({ picture }: { picture: string }) {
  const [selected, setSelected] = useState(WRIST);
  const [angle, setAngle] = useState(OPEN);
  const paneRef = useRef<HTMLDivElement>(null);
  const drag = useRef<V2 | null>(null);
  const touched = useRef(false);

  // Until the reader turns it, the scene sways a little so it reads as 3D.
  useEffect(() => {
    const pane = paneRef.current;
    if (!pane || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0, visible = false;
    const start = performance.now();
    const tick = (now: number) => {
      frame = 0;
      if (touched.current || !visible) return;
      setAngle((v) => ({ ...v, yaw: OPEN.yaw + SWAY * Math.sin((now - start) / 1000 * 2 * Math.PI / PERIOD) }));
      frame = requestAnimationFrame(tick);
    };
    const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible && !frame) frame = requestAnimationFrame(tick); });
    seen.observe(pane);
    return () => { seen.disconnect(); cancelAnimationFrame(frame); };
  }, []);

  // Dragging turns the scene: sideways all the way round, up and down between eye level and straight above.
  const down = (event: PointerEvent<HTMLDivElement>) => { touched.current = true; drag.current = [event.clientX, event.clientY]; event.currentTarget.setPointerCapture(event.pointerId); };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const dx = event.clientX - drag.current[0], dy = event.clientY - drag.current[1];
    drag.current = [event.clientX, event.clientY];
    // A finger moving up or down scrolls the page, so only the mouse tilts the view.
    setAngle((v) => ({ yaw: v.yaw + dx * 0.45, pitch: event.pointerType === "mouse" ? Math.min(88, Math.max(0, v.pitch + dy * 0.35)) : v.pitch }));
  };
  const release = () => { drag.current = null; };
  const reset = () => { touched.current = true; setAngle(OPEN); };

  const photo = (points: number[][]) => points.map(([x, y]): V2 => [x * PHOTO, y * PHOTO]);
  const real2 = photo(sample.real2d), ghost2 = photo(sample.mirror2d);
  const tall2 = (points: V2[]) => Math.max(...points.map((p) => p[1])) - Math.min(...points.map((p) => p[1]));
  const below = (points: V2[]): V2 => [mean(points)[0], Math.max(...points.map((p) => p[1])) + 20];

  const seen = view(angle.yaw, angle.pitch, NAMED, [...SUBJECT, ...SHEET]);

  return <figure className="mirror-figure">
    <div className="mirror-panes">
      <div className="mirror-pane is-photo">
        <p><b>사진 한 장</b><span>촬영 장면을 재현한 그림</span></p>
        <svg viewBox={`0 0 ${sample.image[0] * PHOTO} ${sample.image[1] * PHOTO}`} role="img" aria-label="거울 앞에 앉은 사람을 찍은 사진 장면. 실제 사람과 거울상에서 찾은 관절이 그 위에 표시된다">
          <image href={picture} width={sample.image[0] * PHOTO} height={sample.image[1] * PHOTO} />
          <line className="mp-ray virtual" x1={real2[selected][0]} y1={real2[selected][1]} x2={ghost2[selected][0]} y2={ghost2[selected][1]} />
          <g className="mp-ghost"><Person points={ghost2} radius={HEAD * tall2(ghost2)} /><Dots points={ghost2} selected={selected} onSelect={setSelected} /></g>
          <g className="mp-real"><Person points={real2} radius={HEAD * tall2(real2)} /><Dots points={real2} selected={selected} onSelect={setSelected} /></g>
          <text className="mp-label" x={below(real2)[0]} y={below(real2)[1]}>실제</text>
          <text className="mp-label" x={below(ghost2)[0]} y={below(ghost2)[1]}>거울상</text>
        </svg>
      </div>
      <div className="mirror-pane is-space">
        <p><b>복원한 3D</b><span>끌어서 돌리기 · 두 번 누르면 처음 각도</span></p>
        <div ref={paneRef} className="mirror-stage" role="img" aria-label="카메라, 거울, 실제 사람과 거울상을 3D로 놓은 그림. 카메라 앞에 사진이 서 있고, 카메라에서 나온 시선이 사진 속 관절을 지나 3D 관절로 간다. 카메라와 거울 속 카메라에서 나온 두 시선이 고른 관절에서 만난다."
          onPointerDown={down} onPointerMove={move} onPointerUp={release} onPointerCancel={release} onDoubleClick={reset}>
          <Layers seen={seen} selected={selected} picture={picture} named onSelect={setSelected} />
        </div>
      </div>
    </div>
    <p className="mirror-status" aria-live="polite"><b>{NAMES[selected]}</b> 카메라가 관절을 본 시선과 거울에 비친 관절을 본 시선이 만나는 곳이 이 관절의 3D 위치다.</p>
  </figure>;
}
