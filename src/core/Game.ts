import { AssetManager } from "../assets/AssetManager";
import { GameLoop } from "./GameLoop";
import { Settings } from "./Settings";
import { InputManager } from "../input/InputManager";
import { GameRenderer } from "../graphics/Renderer";
import { PrototypeWorld } from "../game/PrototypeWorld";
import { TRACKS } from "../tracks/TrackCatalog";
import { VEHICLES } from "../vehicles/VehicleCatalog";

export class Game {
  private readonly settings = new Settings();
  private readonly assets = new AssetManager();
  private readonly input = new InputManager();
  private readonly world = new PrototypeWorld();
  private readonly viewport: HTMLElement;
  private readonly renderer: GameRenderer;
  private readonly loop: GameLoop;
  private readonly driveButton: HTMLButtonElement;
  private readonly statusLabel: HTMLElement;
  private readonly qualityButton: HTMLButtonElement;
  private readonly trackSelect: HTMLSelectElement;
  private readonly vehicleSelect: HTMLSelectElement;
  private readonly speedLabel: HTMLElement;
  private readonly gearLabel: HTMLElement;
  private readonly timerLabel: HTMLElement;
  private readonly vehicleProfile: HTMLElement;
  private lastHudUpdate = 0;
  private disposed = false;

  constructor(private readonly root: HTMLElement) {
    this.renderShell();
    this.viewport = this.requireElement("#viewport");
    this.driveButton = this.requireElement<HTMLButtonElement>("#drive");
    this.statusLabel = this.requireElement("#state");
    this.qualityButton = this.requireElement<HTMLButtonElement>("#quality");
    this.trackSelect = this.requireElement<HTMLSelectElement>("#track");
    this.vehicleSelect = this.requireElement<HTMLSelectElement>("#car");
    this.speedLabel = this.requireElement("#speed");
    this.gearLabel = this.requireElement("#gear");
    this.timerLabel = this.requireElement("#timer");
    this.vehicleProfile = this.requireElement("#vehicle-note");

    this.populateSelectors();
    this.updateTrackLabels();
    this.updateVehicleLabels();
    this.world.setQuality(this.settings.profile);

    this.renderer = new GameRenderer(
      this.viewport,
      this.settings.profile,
      () => this.handleContextLost(),
      (width, height) => this.world.cameraRig.resize(width, height)
    );

    this.loop = new GameLoop({
      fixedUpdate: (stepSeconds) => this.fixedUpdate(stepSeconds),
      update: (deltaSeconds, interpolation) => this.update(deltaSeconds, interpolation),
      render: () => this.renderer.render(this.world.scene, this.world.cameraRig.camera)
    });

    this.bindEvents();
    this.refreshQualityLabel();
  }

  start(): void {
    this.loop.start();
    this.statusLabel.textContent = "READY · PRESS ENTER THE CIRCUIT";
  }

  dispose = (): void => {
    if (this.disposed) return;
    this.disposed = true;
    this.loop.stop();
    this.input.dispose();
    this.assets.dispose();
    this.world.dispose();
    this.renderer.dispose();
  };

  private renderShell(): void {
    this.root.innerHTML = [
      '<header class="topbar"><a class="brand" href="#" aria-label="APEX RACING home"><span class="brand-mark">A</span><span>APEX<span class="brand-light">RACING</span></span></a><div class="top-meta"><span class="live-dot"></span> FOUNDATION BUILD 0.2 <span class="top-divider"></span> WEB ENGINE</div><button class="sound-button" id="quality" type="button" title="Cycle graphics quality">QUALITY: AUTO</button></header>',
      '<main class="layout"><section class="intro"><div class="eyebrow">THE ART OF THE DRIVE <i></i> BROWSER MOTORSPORT</div><h1>FIND YOUR<br><em>RACING LINE.</em></h1><p class="lead">A new kind of browser racing. Choose a machine, learn the circuit and push your limits.</p><div class="selectors"><label>SELECT CIRCUIT<select id="track" aria-label="Select circuit"></select></label><label>SELECT VEHICLE<select id="car" aria-label="Select vehicle"></select></label></div><div class="vehicle-note" id="vehicle-note">VEHICLE PROFILE · PROTOTYPE</div><div class="actions"><button id="drive" type="button" class="primary" aria-pressed="false">ENTER THE CIRCUIT <span>↗</span></button><button id="reset" type="button" class="secondary">RESET SESSION</button></div><div class="spec-row"><div><b>06</b><span>TRACK LAYOUT PROTOTYPES</span></div><div><b>05</b><span>VEHICLE PROFILES</span></div><div><b>60</b><span>FIXED SIM STEPS / SEC</span></div></div></section>',
      '<section class="sim"><div class="sim-head"><div><span class="eyebrow">LIVE ENVIRONMENT</span><h2 id="track-title">NORDSCHLEIFE</h2></div><div class="session"><span class="live-dot"></span> FREE PRACTICE<br><small id="country">GERMANY</small></div></div><div class="viewport" id="viewport"><div class="viewport-vignette"></div><div class="hud hud-left"><span>SESSION</span><b>FREE DRIVE</b><span>GEAR <strong id="gear">N</strong></span></div><div class="hud hud-right"><span>SPEED</span><b><strong id="speed">000</strong> <small>KM/H</small></b><span>TIME <strong id="timer">00:00.0</strong></span></div><div class="center-mark">APEX <i>RACING</i></div><div class="viewport-footer"><span id="state">INITIALIZING ENGINE…</span><span>W A S D / ARROWS</span></div></div><div class="sim-bottom"><span><i class="key">W</i> ACCELERATE</span><span><i class="key">S</i> BRAKE</span><span><i class="key">A</i><i class="key">D</i> STEER</span><span><i class="key">SPACE</i> HANDBRAKE</span></div><p class="prototype-notice">PROCEDURAL ENVIRONMENT · TRACK DATA AND VEHICLE MESHES ARE PROTOTYPES</p></section></main>',
      '<footer><span>APEX RACING © 2026</span><span>BUILT FOR THE LOVE OF DRIVING</span><span class="multiplayer">MULTIPLAYER <b>NOT YET IMPLEMENTED</b></span></footer>'
    ].join("");
  }

  private populateSelectors(): void {
    for (const track of TRACKS) this.trackSelect.add(new Option(track.name, track.id));
    for (const vehicle of VEHICLES) this.vehicleSelect.add(new Option(vehicle.name, vehicle.id));
    this.trackSelect.selectedIndex = 0;
    this.vehicleSelect.selectedIndex = 0;
  }

  private bindEvents(): void {
    this.driveButton.addEventListener("click", this.startSession);
    this.requireElement<HTMLButtonElement>("#reset").addEventListener("click", this.resetSession);
    this.trackSelect.addEventListener("change", this.changeTrack);
    this.vehicleSelect.addEventListener("change", this.changeVehicle);
    this.qualityButton.addEventListener("click", this.cycleQuality);
    window.addEventListener("beforeunload", this.dispose, { once: true });
  }

  private readonly startSession = (): void => {
    this.world.setRunning(true);
    this.driveButton.textContent = "SESSION ACTIVE";
    this.driveButton.setAttribute("aria-pressed", "true");
    this.statusLabel.textContent = "SESSION ACTIVE · HOLD W TO ACCELERATE";
  };

  private readonly resetSession = (): void => {
    this.world.setRunning(false);
    this.world.reset();
    this.driveButton.innerHTML = 'ENTER THE CIRCUIT <span>↗</span>';
    this.driveButton.setAttribute("aria-pressed", "false");
    this.statusLabel.textContent = "READY · PRESS ENTER THE CIRCUIT";
    this.updateHud();
  };

  private readonly changeTrack = (): void => {
    this.world.setTrack(this.trackSelect.selectedIndex);
    this.resetSession();
    this.updateTrackLabels();
  };

  private readonly changeVehicle = (): void => {
    this.world.setVehicle(this.vehicleSelect.selectedIndex);
    this.resetSession();
    this.updateVehicleLabels();
  };

  private readonly cycleQuality = (): void => {
    this.settings.cycleQuality();
    this.renderer.setQuality(this.settings.profile);
    this.world.setQuality(this.settings.profile);
    this.refreshQualityLabel();
  };

  private readonly updateTrackLabels = (): void => {
    const track = this.world.currentTrack;
    this.requireElement("#track-title").textContent = track.name.toUpperCase();
    this.requireElement("#country").textContent = track.country;
  };

  private readonly updateVehicleLabels = (): void => {
    this.vehicleProfile.textContent = this.world.currentVehicle.profile;
  };

  private readonly fixedUpdate = (stepSeconds: number): void => {
    if (this.input.consumePressed("Enter")) this.startSession();
    if (this.input.consumePressed("KeyR")) this.resetSession();
    this.world.fixedUpdate(stepSeconds, this.input);
  };

  private readonly update = (deltaSeconds: number, interpolation: number): void => {
    this.world.update(deltaSeconds, interpolation);
    this.lastHudUpdate += deltaSeconds;
    if (this.lastHudUpdate >= 0.05) {
      this.lastHudUpdate = 0;
      this.updateHud();
    }
  };

  private updateHud(): void {
    const data = this.world.readout;
    this.speedLabel.textContent = Math.round(data.speedKmh).toString().padStart(3, "0");
    this.gearLabel.textContent = data.gear === 0 ? "N" : String(data.gear);
    const totalTenths = Math.floor(data.elapsedSeconds * 10);
    const minutes = Math.floor(totalTenths / 600);
    const seconds = Math.floor((totalTenths % 600) / 10);
    const tenths = totalTenths % 10;
    this.timerLabel.textContent = String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0") + "." + tenths;
  }

  private refreshQualityLabel(): void {
    this.qualityButton.textContent = "QUALITY: " + this.settings.requestedQuality.toUpperCase();
    this.qualityButton.title = "Active profile: " + this.settings.activeQuality.toUpperCase() + ". Click to cycle LOW / MEDIUM / HIGH / AUTO.";
  }

  private handleContextLost(): void {
    this.statusLabel.textContent = "GRAPHICS CONTEXT LOST · RELOAD THE GAME";
    this.world.setRunning(false);
  }

  private requireElement<T extends HTMLElement = HTMLElement>(selector: string): T {
    const element = this.root.querySelector<T>(selector);
    if (!element) throw new Error("Required game element was not found: " + selector);
    return element;
  }
}
