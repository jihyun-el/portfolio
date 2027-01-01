// A browser keeps only so many WebGL contexts and drops the oldest past that. A picture that has left the page gives its
// own back at once instead of waiting to be collected. A canvas still on the page (a remount) keeps its context.
export const letGo = (canvas: HTMLCanvasElement, gl: WebGLRenderingContext | WebGL2RenderingContext | null) => {
  setTimeout(() => { if (!canvas.isConnected) gl?.getExtension("WEBGL_lose_context")?.loseContext(); }, 0);
};
