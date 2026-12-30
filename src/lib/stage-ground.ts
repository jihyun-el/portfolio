// The theme's colours (globals.css) read by the canvases, so a picture keeps to the page's own ink and stage whichever
// theme or colour is set.
let probe: CanvasRenderingContext2D | null = null;
// A colour variable of the page as red, green and blue, 0–255; null where it is not set or not a plain colour.
export function cssColour(el: Element, name: string): [number, number, number] | null {
  const value = getComputedStyle(el).getPropertyValue(name).trim();
  probe ??= document.createElement("canvas").getContext("2d");
  if (!value || !probe) return null;
  // The 2D canvas reads any CSS colour back as #rrggbb.
  probe.fillStyle = "#000"; probe.fillStyle = value;
  const hex = String(probe.fillStyle);
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return null;
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
}
// The stage's colour (`--stage`) as display values 0–1. The light pictures draw their cleared stage in it, so a canvas
// meets the panel around it without an edge.
export function stageGround(el: Element, dark: boolean): [number, number, number] {
  const fallback = dark ? 5 / 255 : 250 / 255, colour = cssColour(el, "--stage");
  return colour ? colour.map((v) => v / 255) as [number, number, number] : [fallback, fallback, fallback];
}
