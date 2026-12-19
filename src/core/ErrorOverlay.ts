export function showFatalError(root: HTMLElement, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  root.innerHTML = "";
  const panel = document.createElement("main");
  panel.className = "fatal-error";
  panel.innerHTML = '<div class="fatal-error__mark">A</div><p class="fatal-error__eyebrow">APEX RACING · STARTUP ERROR</p><h1>ENGINE INITIALIZATION FAILED</h1><p class="fatal-error__copy">The game could not initialize its 3D engine. Try a current browser with hardware acceleration enabled.</p><pre class="fatal-error__details"></pre><button class="fatal-error__retry" type="button">RELOAD GAME</button>';
  const details = panel.querySelector("pre");
  if (details) details.textContent = message;
  panel.querySelector("button")?.addEventListener("click", () => window.location.reload());
  root.append(panel);
}
