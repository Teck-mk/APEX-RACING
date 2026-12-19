export interface GameLoopCallbacks {
  fixedUpdate: (stepSeconds: number) => void;
  update: (deltaSeconds: number, interpolation: number) => void;
  render: () => void;
}

export class GameLoop {
  private frameId = 0;
  private running = false;
  private previousTime = 0;
  private accumulator = 0;
  private readonly stepSeconds = 1 / 60;
  private readonly maxFrameSeconds = 0.1;
  private readonly maxSubSteps = 5;
  private readonly onVisibilityChange = (): void => {
    this.previousTime = 0;
    this.accumulator = 0;
  };

  constructor(private readonly callbacks: GameLoopCallbacks) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.previousTime = 0;
    document.addEventListener("visibilitychange", this.onVisibilityChange);
    this.frameId = requestAnimationFrame(this.frame);
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    cancelAnimationFrame(this.frameId);
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
    this.accumulator = 0;
    this.previousTime = 0;
  }

  get isRunning(): boolean {
    return this.running;
  }

  private readonly frame = (timestamp: number): void => {
    if (!this.running) return;
    this.frameId = requestAnimationFrame(this.frame);

    if (document.hidden) {
      this.previousTime = timestamp;
      this.accumulator = 0;
      return;
    }

    if (this.previousTime === 0) this.previousTime = timestamp;
    const rawDelta = (timestamp - this.previousTime) / 1000;
    this.previousTime = timestamp;
    const delta = Math.min(Math.max(rawDelta, 0), this.maxFrameSeconds);
    this.accumulator += delta;

    let steps = 0;
    while (this.accumulator >= this.stepSeconds && steps < this.maxSubSteps) {
      this.callbacks.fixedUpdate(this.stepSeconds);
      this.accumulator -= this.stepSeconds;
      steps++;
    }

    if (steps === this.maxSubSteps && this.accumulator >= this.stepSeconds) {
      this.accumulator = 0;
    }

    const interpolation = this.accumulator / this.stepSeconds;
    this.callbacks.update(delta, interpolation);
    this.callbacks.render();
  };
}
