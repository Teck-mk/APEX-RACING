import "./style.css";
import { Game } from "./core/Game";
import { showFatalError } from "./core/ErrorOverlay";

const root = document.querySelector<HTMLDivElement>("#app");

if (!root) {
  throw new Error("APEX RACING could not find its application root element.");
}

try {
  const game = new Game(root);
  game.start();
} catch (error) {
  console.error("[APEX RACING] Engine initialization failed:", error);
  showFatalError(root, error);
}
