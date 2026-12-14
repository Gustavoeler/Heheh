import { Club, Player } from '../types/game';
import {
  computeTargetPositions,
  LiveTeamState,
  TacticalMatchState,
} from './matchEngine25D';
import { getPlayerPersonality } from './tacticsCoach';

export interface InspectedPlayerInfo {
  player: Player;
  energy: number;
  yellows: number;
  teamName: string;
}

const WORLD_W = 1000;
const WORLD_H = 600;
const BUTTON_RADIUS = 17;

type AnimMode = 'LOCOMOTION' | 'KICK' | 'TACKLE' | 'HEADER' | 'GK_DIVE' | 'STUMBLE';

interface ButtonActor {
  key: string;
  playerId: string;
  isHome: boolean;
  slotIdx: number;
  player: Player;
  px: number;
  pz: number; // corresponds to engine Y (0..600)
  vx: number;
  vz: number;
  yaw: number;
  runCycle: number;
  animMode: AnimMode;
  animTimer: number;
  animDuration: number;
  diveDir: number;
}

interface TrailPoint {
  x: number;
  y: number;
  age: number;
}

interface ClashPulse {
  x: number;
  y: number;
  color: string;
  age: number;
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function getContrastText(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#ffffff';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.66 ? '#0f172a' : '#ffffff';
}

export class Match2DController {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private turfOffscreen: HTMLCanvasElement;
  private turfBuiltW = 0;
  private turfBuiltH = 0;
  private turfBuiltDpr = 0;

  private homeClub: Club;
  private awayClub: Club;
  private actors = new Map<string, ButtonActor>();

  private bx = 500;
  private by = 300;
  private bzHeight = 0;
  private ballSpin = 0;
  private segStartX = 500;
  private segStartY = 300;
  private ballTrail: TrailPoint[] = [];
  private clashPulses: ClashPulse[] = [];
  private woodworkBanner: { x: number; y: number; age: number } | null = null;

  private topLinesmanX = 740;
  private botLinesmanX = 260;
  private refX = 500;
  private refY = 235;
  private whistlePulseAge = 99;

  private actionElapsedSec = 0;
  private shootoutElapsedSec = 0;
  private timeSec = 0;
  private lastNow = performance.now();
  private frameId = 0;
  private disposed = false;
  private inspectedPlayerId: string | null = null;

  private cssW = 900;
  private cssH = 540;
  private dpr = 1;
  private resizeObserver: ResizeObserver;

  private callbacks: {
    getState: () => TacticalMatchState;
    isPaused: () => boolean;
    getSpeed: () => 1 | 2;
    getDurationMinutes: () => number;
    onStepMatch: (syncedState: TacticalMatchState, matchDelta: number) => void;
    onStepShootout: (next: TacticalMatchState) => void;
    onInspectPlayer: (info: InspectedPlayerInfo | null) => void;
  };

  constructor(
    container: HTMLElement,
    homeClub: Club,
    awayClub: Club,
    initialState: TacticalMatchState,
    callbacks: {
      getState: () => TacticalMatchState;
      isPaused: () => boolean;
      getSpeed: () => 1 | 2;
      getDurationMinutes: () => number;
      onStepMatch: (syncedState: TacticalMatchState, matchDelta: number) => void;
      onStepShootout: (next: TacticalMatchState) => void;
      onInspectPlayer: (info: InspectedPlayerInfo | null) => void;
    }
  ) {
    this.container = container;
    this.homeClub = homeClub;
    this.awayClub = awayClub;
    this.callbacks = callbacks;

    this.canvas = document.createElement('canvas');
    this.canvas.style.display = 'block';
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.style.cursor = 'pointer';
    container.appendChild(this.canvas);

    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D indisponível');
    this.ctx = ctx;

    this.turfOffscreen = document.createElement('canvas');

    this.syncSize();
    this.syncActorsWithState(initialState, true);
    this.bx = initialState.targetBallX;
    this.by = initialState.targetBallY;
    this.segStartX = this.bx;
    this.segStartY = this.by;

    this.bindPointerEvents();
    this.resizeObserver = new ResizeObserver(() => this.syncSize());
    this.resizeObserver.observe(container);

    this.lastNow = performance.now();
    this.tick();
  }

  private syncSize() {
    if (this.disposed) return;
    const rect = this.container.getBoundingClientRect();
    this.cssW = Math.max(320, Math.round(rect.width || this.container.clientWidth || 720));
    this.cssH = Math.max(220, Math.round(rect.height || this.container.clientHeight || 440));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(this.cssW * this.dpr);
    this.canvas.height = Math.round(this.cssH * this.dpr);
  }

  private ensureTurfCache() {
    if (
      this.turfBuiltW === this.cssW &&
      this.turfBuiltH === this.cssH &&
      this.turfBuiltDpr === this.dpr
    ) {
      return;
    }
    this.turfBuiltW = this.cssW;
    this.turfBuiltH = this.cssH;
    this.turfBuiltDpr = this.dpr;

    const pw = Math.round(this.cssW * this.dpr);
    const ph = Math.round(this.cssH * this.dpr);
    this.turfOffscreen.width = pw;
    this.turfOffscreen.height = ph;

    const tctx = this.turfOffscreen.getContext('2d');
    if (!tctx) return;

    tctx.save();
    tctx.scale(this.dpr * (this.cssW / WORLD_W), this.dpr * (this.cssH / WORLD_H));

    // Outer stadium apron
    tctx.fillStyle = '#0d4a26';
    tctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Inner playable turf (40..960 x 32..568)
    const fx = 42;
    const fy = 32;
    const fw = 916;
    const fh = 536;

    const stripes = 14;
    const sw = fw / stripes;
    for (let i = 0; i < stripes; i++) {
      tctx.fillStyle = i % 2 === 0 ? '#15803d' : '#166534';
      tctx.fillRect(fx + i * sw, fy, sw + 0.6, fh);
    }

    // Subtle stadium vignette over pitch
    const vig = tctx.createRadialGradient(500, 300, 140, 500, 300, 580);
    vig.addColorStop(0, 'rgba(255,255,255,0.04)');
    vig.addColorStop(1, 'rgba(2, 6, 23, 0.28)');
    tctx.fillStyle = vig;
    tctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Crisp FIFA pitch lines
    tctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    tctx.lineWidth = 2.6;
    tctx.strokeRect(fx, fy, fw, fh);

    // Halfway line
    tctx.beginPath();
    tctx.moveTo(500, fy);
    tctx.lineTo(500, fy + fh);
    tctx.stroke();

    // Center circle & spot
    tctx.beginPath();
    tctx.arc(500, 300, 72, 0, Math.PI * 2);
    tctx.stroke();

    tctx.fillStyle = '#ffffff';
    tctx.beginPath();
    tctx.arc(500, 300, 4.2, 0, Math.PI * 2);
    tctx.fill();

    // Left & Right Penalty Boxes
    const boxW = 132;
    const boxH = 264;
    const sixW = 46;
    const sixH = 128;

    tctx.strokeRect(fx, 300 - boxH / 2, boxW, boxH);
    tctx.strokeRect(fx + fw - boxW, 300 - boxH / 2, boxW, boxH);

    tctx.strokeRect(fx, 300 - sixH / 2, sixW, sixH);
    tctx.strokeRect(fx + fw - sixW, 300 - sixH / 2, sixW, sixH);

    // Penalty spots
    tctx.beginPath();
    tctx.arc(fx + 94, 300, 3.6, 0, Math.PI * 2);
    tctx.arc(fx + fw - 94, 300, 3.6, 0, Math.PI * 2);
    tctx.fill();

    // Penalty arcs
    tctx.beginPath();
    tctx.arc(fx + 94, 300, 62, -0.88, 0.88);
    tctx.stroke();

    tctx.beginPath();
    tctx.arc(fx + fw - 94, 300, 62, Math.PI - 0.88, Math.PI + 0.88);
    tctx.stroke();

    // Corner arcs
    const cR = 14;
    tctx.beginPath();
    tctx.arc(fx, fy, cR, 0, Math.PI / 2);
    tctx.stroke();
    tctx.beginPath();
    tctx.arc(fx + fw, fy, cR, Math.PI / 2, Math.PI);
    tctx.stroke();
    tctx.beginPath();
    tctx.arc(fx, fy + fh, cR, -Math.PI / 2, 0);
    tctx.stroke();
    tctx.beginPath();
    tctx.arc(fx + fw, fy + fh, cR, Math.PI, Math.PI * 1.5);
    tctx.stroke();

    // Goals with net pattern (left & right)
    const drawGoal = (left: boolean) => {
      const gx = left ? fx - 24 : fx + fw;
      const gy = 300 - 48;
      const gw = 24;
      const gh = 96;

      tctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
      tctx.fillRect(gx, gy, gw, gh);

      tctx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
      tctx.lineWidth = 1;
      for (let x = gx + 6; x < gx + gw; x += 6) {
        tctx.beginPath();
        tctx.moveTo(x, gy);
        tctx.lineTo(x, gy + gh);
        tctx.stroke();
      }
      for (let y = gy + 8; y < gy + gh; y += 8) {
        tctx.beginPath();
        tctx.moveTo(gx, y);
        tctx.lineTo(gx + gw, y);
        tctx.stroke();
      }

      tctx.strokeStyle = '#f8fafc';
      tctx.lineWidth = 3;
      tctx.strokeRect(gx, gy, gw, gh);

      // Goalposts dots
      tctx.fillStyle = '#ffffff';
      tctx.beginPath();
      tctx.arc(left ? fx : fx + fw, gy, 3.8, 0, Math.PI * 2);
      tctx.arc(left ? fx : fx + fw, gy + gh, 3.8, 0, Math.PI * 2);
      tctx.fill();
    };
    drawGoal(true);
    drawGoal(false);

    tctx.restore();
  }

  private unbindPointerEvents = () => {};

  private bindPointerEvents() {
    const onPointerDown = (e: PointerEvent) => {
      const rect = this.canvas.getBoundingClientRect();
      const wx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * WORLD_W;
      const wy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * WORLD_H;

      let closest: ButtonActor | null = null;
      let bestDist = 30;
      for (const actor of this.actors.values()) {
        const d = Math.hypot(actor.px - wx, actor.pz - wy);
        if (d < bestDist) {
          bestDist = d;
          closest = actor;
        }
      }

      if (closest) {
        const st = this.callbacks.getState();
        const team = closest.isHome ? st.home : st.away;
        this.inspectedPlayerId = closest.playerId;
        this.callbacks.onInspectPlayer({
          player: closest.player,
          energy: Math.round(team.liveEnergy[closest.playerId] ?? 85),
          yellows: team.yellowCards[closest.playerId] ?? 0,
          teamName: team.club.identity.shortName,
        });
      } else {
        this.inspectedPlayerId = null;
        this.callbacks.onInspectPlayer(null);
      }
    };

    this.canvas.addEventListener('pointerdown', onPointerDown);
    this.unbindPointerEvents = () => {
      this.canvas.removeEventListener('pointerdown', onPointerDown);
    };
  }

  public snapToState(st: TacticalMatchState) {
    this.bx = st.targetBallX;
    this.by = st.targetBallY;
    this.bzHeight = 0;
    this.segStartX = this.bx;
    this.segStartY = this.by;
    this.ballTrail = [];
    this.actionElapsedSec = 0;
    this.syncActorsWithState(st, true);
  }

  private syncActorsWithState(st: TacticalMatchState, snapPositions = false) {
    const activeKeys = new Set<string>();
    const targets = computeTargetPositions(st);

    const processTeam = (
      positions: ({ x: number; y: number; player: Player; slotIdx: number } | null)[],
      isHome: boolean
    ) => {
      positions.forEach((pos) => {
        if (!pos) return;
        const { player, slotIdx } = pos;
        const key = `${isHome ? 'H' : 'A'}_${player.id}`;
        activeKeys.add(key);

        let actor = this.actors.get(key);
        if (!actor) {
          const h = hashString(player.id);
          // Substitutes entering mid-match jog onto the field from the sideline instead of popping in
          const expectedMinActors = Math.max(
            8,
            st.home.onPitchIds.length + st.away.onPitchIds.length - 2
          );
          const isInitialSetup = snapPositions || this.actors.size < expectedMinActors;
          actor = {
            key,
            playerId: player.id,
            isHome,
            slotIdx,
            player,
            px: isInitialSetup ? pos.x : isHome ? 465 : 535,
            pz: isInitialSetup ? pos.y : 574,
            vx: 0,
            vz: 0,
            yaw: isHome ? 0 : Math.PI,
            runCycle: (h % 628) / 100,
            animMode: 'LOCOMOTION',
            animTimer: 0,
            animDuration: 0.4,
            diveDir: 1,
          };
          this.actors.set(key, actor);
        } else {
          actor.slotIdx = slotIdx;
          actor.player = player;
          if (snapPositions) {
            actor.px = pos.x;
            actor.pz = pos.y;
            actor.vx = 0;
            actor.vz = 0;
          }
        }
      });
    };

    processTeam(targets.homePositions, true);
    processTeam(targets.awayPositions, false);

    for (const key of this.actors.keys()) {
      if (!activeKeys.has(key)) {
        this.actors.delete(key);
      }
    }
  }

  private triggerActionAnimations(next: TacticalMatchState, prev: TacticalMatchState) {
    const carrierKey = next.carrierId
      ? `${next.possessionSide === 'HOME' ? 'H' : 'A'}_${next.carrierId}`
      : null;
    const prevCarrierKey = prev.carrierId
      ? `${prev.possessionSide === 'HOME' ? 'H' : 'A'}_${prev.carrierId}`
      : null;
    const defKey = next.duelDefenderId
      ? `${next.possessionSide === 'HOME' ? 'A' : 'H'}_${next.duelDefenderId}`
      : null;

    if (
      (next.motionKind === 'PASS_FLIGHT' || next.motionKind === 'SHOT_FLIGHT') &&
      prevCarrierKey
    ) {
      const kicker = this.actors.get(prevCarrierKey);
      if (kicker) {
        kicker.animMode = 'KICK';
        kicker.animTimer = 0;
        kicker.animDuration = 0.34;
      }
    }

    if (next.motionKind === 'CROSS_FLIGHT' && carrierKey && next.phase === 'SET_PIECE_CORNER') {
      const headerActor = this.actors.get(carrierKey);
      if (headerActor) {
        headerActor.animMode = 'HEADER';
        headerActor.animTimer = 0;
        headerActor.animDuration = 0.5;
      }
    }

    if (next.motionKind === 'SHOT_FLIGHT') {
      const defTeam = next.possessionSide === 'HOME' ? next.away : next.home;
      const gkId = defTeam.onPitchIds[0];
      if (gkId) {
        const gkActor = this.actors.get(`${next.possessionSide === 'HOME' ? 'A' : 'H'}_${gkId}`);
        if (gkActor) {
          gkActor.animMode = 'GK_DIVE';
          gkActor.animTimer = 0;
          gkActor.animDuration = 0.6;
          gkActor.diveDir = next.targetBallY >= gkActor.pz ? 1 : -1;
        }
      }
    }

    if (next.motionKind === 'TACKLE_CLASH' || next.motionKind === 'INTERCEPT_CUT') {
      if (defKey) {
        const tackler = this.actors.get(defKey);
        if (tackler) {
          tackler.animMode = 'TACKLE';
          tackler.animTimer = 0;
          tackler.animDuration = 0.45;
        }
      }
      if (
        (next.phase === 'SET_PIECE_FREEKICK' || next.phase === 'PENALTY_KICK') &&
        prevCarrierKey
      ) {
        const fouled = this.actors.get(prevCarrierKey);
        if (fouled) {
          fouled.animMode = 'STUMBLE';
          fouled.animTimer = 0;
          fouled.animDuration = 0.55;
        }
      }

      this.clashPulses.push({
        x: next.targetBallX,
        y: next.targetBallY,
        color: next.motionKind === 'TACKLE_CLASH' ? '#facc15' : '#38bdf8',
        age: 0,
      });
    }

    if (next.woodworkHitAt) {
      this.woodworkBanner = { x: next.woodworkHitAt.x, y: next.woodworkHitAt.y, age: 0 };
      this.clashPulses.push({
        x: next.woodworkHitAt.x,
        y: next.woodworkHitAt.y,
        color: '#f97316',
        age: 0,
      });
    }

    if (
      next.phase !== prev.phase &&
      (next.phase === 'OFFSIDE' ||
        next.phase === 'SET_PIECE_FREEKICK' ||
        next.phase === 'PENALTY_KICK' ||
        next.phase === 'KICKOFF')
    ) {
      this.whistlePulseAge = 0;
    }
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastNow) / 1000;
    this.lastNow = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    const paused = this.callbacks.isPaused();
    const speed = this.callbacks.getSpeed();
    let st = this.callbacks.getState();

    if (!paused) {
      this.timeSec += dt * speed;

      if (st.phase === 'PENALTY_SHOOTOUT' && !st.shootout.finished) {
        this.shootoutElapsedSec += dt * speed;
        if (this.shootoutElapsedSec >= 1.15) {
          this.shootoutElapsedSec = 0;
          this.callbacks.onStepShootout(st);
          st = this.callbacks.getState();
        }
      } else if (st.phase !== 'FULLTIME' && st.phase !== 'PENALTY_SHOOTOUT') {
        this.actionElapsedSec += dt * speed;
        const actionDur = Math.max(0.28, st.motionDurationSec || 0.48);

        if (this.actionElapsedSec >= actionDur) {
          const matchMinutesPerRealSecAt1x =
            90 / Math.max(60, this.callbacks.getDurationMinutes() * 60);
          const matchDelta = this.actionElapsedSec * matchMinutesPerRealSecAt1x;

          const updatedLivePos: Record<string, { x: number; y: number }> = {
            ...st.playerLivePos,
          };
          for (const actor of this.actors.values()) {
            updatedLivePos[actor.playerId] = { x: actor.px, y: actor.pz };
          }
          const syncedCur: TacticalMatchState = {
            ...st,
            playerLivePos: updatedLivePos,
          };

          this.segStartX = this.bx;
          this.segStartY = this.by;
          this.actionElapsedSec = 0;

          const prevPhase = st.phase;
          this.callbacks.onStepMatch(syncedCur, matchDelta);
          st = this.callbacks.getState();

          this.triggerActionAnimations(st, syncedCur);
          this.syncActorsWithState(st, false);
          if (prevPhase === 'GOAL_SCORED' && st.phase === 'KICKOFF') {
            this.ballTrail = [];
            // Place the ball cleanly onto the center spot while players return to their own halves
            this.bx = 500;
            this.by = 300;
            this.bzHeight = 0;
            this.segStartX = 500;
            this.segStartY = 300;
          }
        }
      }
    }

    this.syncActorsWithState(st, false);

    // Smoothly steer the 2 Assistant Referees ("bandeirinhas") & Main Referee
    const offsideActive = st.phase === 'OFFSIDE';
    const topTargetLine =
      offsideActive && st.targetBallX >= 500
        ? st.targetBallX
        : st.offsideLineAwayX ?? 745;
    const botTargetLine =
      offsideActive && st.targetBallX < 500
        ? st.targetBallX
        : st.offsideLineHomeX ?? 255;
    const refLerp = 1 - Math.exp(-7 * dt * speed);
    this.topLinesmanX += (Math.max(46, Math.min(954, topTargetLine)) - this.topLinesmanX) * refLerp;
    this.botLinesmanX += (Math.max(46, Math.min(954, botTargetLine)) - this.botLinesmanX) * refLerp;

    const targetRefX = Math.max(120, Math.min(880, this.bx * 0.62 + 500 * 0.38));
    const targetRefY =
      this.by > 300
        ? Math.max(82, this.by - 86)
        : Math.min(518, this.by + 86);
    this.refX += (targetRefX - this.refX) * (1 - Math.exp(-4.5 * dt * speed));
    this.refY += (targetRefY - this.refY) * (1 - Math.exp(-4.5 * dt * speed));

    // Continuous 60 FPS Player Steering (zero teleportation)
    const targets = computeTargetPositions(st);
    const actionDur = Math.max(0.28, st.motionDurationSec || 0.48);
    const t = Math.min(1, this.actionElapsedSec / actionDur);

    const stepTeam = (
      positions: ({ x: number; y: number; player: Player; slotIdx: number } | null)[],
      teamState: LiveTeamState,
      isHome: boolean
    ) => {
      positions.forEach((pos) => {
        if (!pos) return;
        const { player, slotIdx } = pos;
        const key = `${isHome ? 'H' : 'A'}_${player.id}`;
        const actor = this.actors.get(key);
        if (!actor) return;

        const isCarrier = st.carrierId === player.id;
        const isDuelDef = st.duelDefenderId === player.id;
        const isSupport = st.triangleReturnId === player.id;
        const pers = getPlayerPersonality(player);

        const waveX =
          isCarrier || isDuelDef || st.phase === 'KICKOFF' || st.phase === 'OFFSIDE'
            ? 0
            : Math.sin(this.timeSec * 1.4 + slotIdx * 2.1 + (isHome ? 0 : 1.1)) * 6.5;
        const waveY =
          isCarrier || isDuelDef || st.phase === 'KICKOFF' || st.phase === 'OFFSIDE'
            ? 0
            : Math.cos(this.timeSec * 1.15 + slotIdx * 1.7 + (isHome ? 0.4 : 1.8)) * 5.2;

        const tx = pos.x + waveX;
        const ty = pos.y + waveY;
        const dx = tx - actor.px;
        const dz = ty - actor.pz;
        const dist = Math.hypot(dx, dz);

        const energy = teamState.liveEnergy[player.id] ?? 85;
        const staminaFactor = 0.76 + 0.24 * (energy / 100);
        // Scale 0..1000 engine units per second cleanly from speed stat + personality sprint bias
        const baseMaxUnits = (128 + (player.stats.vel / 100) * 76) * (0.94 + pers.sprintBias * 0.08);
        const urgency =
          st.phase === 'KICKOFF' || st.phase === 'GOAL_SCORED'
            ? 1.92
            : st.phase === 'OFFSIDE' && isCarrier
            ? 1.55
            : isCarrier || isDuelDef || isSupport
            ? 1.28
            : 1.05;
        const maxSpeed = baseMaxUnits * staminaFactor * urgency * speed;

        const desiredSpeed = dist < 1.2 ? 0 : Math.min(maxSpeed, dist * 4.6);
        const dirX = dist > 0.01 ? dx / dist : 0;
        const dirZ = dist > 0.01 ? dz / dist : 0;
        const desiredVx = dirX * desiredSpeed;
        const desiredVz = dirZ * desiredSpeed;

        const accelAlpha = 1 - Math.exp(-11 * dt);
        actor.vx += (desiredVx - actor.vx) * accelAlpha;
        actor.vz += (desiredVz - actor.vz) * accelAlpha;

        actor.px = Math.max(24, Math.min(976, actor.px + actor.vx * dt));
        actor.pz = Math.max(24, Math.min(576, actor.pz + actor.vz * dt));

        const actualSpeed = Math.hypot(actor.vx, actor.vz);
        if (actualSpeed > 4) {
          actor.runCycle += dt * (4 + actualSpeed * 0.14);
        }

        const targetYaw =
          actualSpeed > 6
            ? Math.atan2(actor.vz, actor.vx)
            : Math.atan2(this.by - actor.pz, this.bx - actor.px);
        let yawDiff = targetYaw - actor.yaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        actor.yaw += yawDiff * (1 - Math.exp(-13 * dt));

        if (actor.animMode !== 'LOCOMOTION') {
          actor.animTimer += dt * speed;
          if (actor.animTimer >= actor.animDuration) {
            actor.animMode = 'LOCOMOTION';
            actor.animTimer = 0;
          }
        }
      });
    };

    stepTeam(targets.homePositions, st.home, true);
    stepTeam(targets.awayPositions, st.away, false);

    // Continuous Ball Interpolation + Arc Height + Spin
    const carrierKey = st.carrierId
      ? `${st.possessionSide === 'HOME' ? 'H' : 'A'}_${st.carrierId}`
      : null;
    const carrierActor = carrierKey ? this.actors.get(carrierKey) : undefined;
    const prevBx = this.bx;
    const prevBy = this.by;

    if (
      st.motionKind === 'PASS_FLIGHT' ||
      st.motionKind === 'CROSS_FLIGHT' ||
      st.motionKind === 'SHOT_FLIGHT' ||
      st.motionKind === 'INTERCEPT_CUT'
    ) {
      const easeT =
        st.motionKind === 'SHOT_FLIGHT'
          ? 1 - Math.pow(1 - t, 1.5)
          : 1 - Math.pow(1 - t, 2.0);
      this.bx = this.segStartX + (st.targetBallX - this.segStartX) * easeT;
      this.by = this.segStartY + (st.targetBallY - this.segStartY) * easeT;
      this.bzHeight = Math.sin(t * Math.PI) * Math.max(0, st.ballArcHeight);

      if (!paused) {
        this.ballTrail.push({ x: this.bx, y: this.by, age: 0 });
        if (this.ballTrail.length > 14) this.ballTrail.shift();
      }
    } else if (st.motionKind === 'DRIBBLE_RUN' && carrierActor) {
      const fx = Math.cos(carrierActor.yaw);
      const fy = Math.sin(carrierActor.yaw);
      const rx = -fy;
      const ry = fx;
      const tap = Math.sin(t * Math.PI * 4) * 5.2;
      const desiredX = carrierActor.px + fx * (BUTTON_RADIUS + 4) + rx * tap;
      const desiredY = carrierActor.pz + fy * (BUTTON_RADIUS + 4) + ry * tap;
      const alpha = 1 - Math.exp(-20 * dt);
      this.bx += (desiredX - this.bx) * alpha;
      this.by += (desiredY - this.by) * alpha;
      this.bzHeight = Math.abs(Math.sin(t * Math.PI * 4)) * 1.2;
    } else if (st.motionKind === 'TACKLE_CLASH') {
      const clashT = 1 - Math.pow(1 - t, 2.2);
      this.bx = this.segStartX + (st.targetBallX - this.segStartX) * clashT;
      this.by = this.segStartY + (st.targetBallY - this.segStartY) * clashT;
      this.bzHeight = Math.sin(t * Math.PI) * 5;
    } else if (carrierActor && st.motionKind === 'SETTLE_TOUCH') {
      const fx = Math.cos(carrierActor.yaw);
      const fy = Math.sin(carrierActor.yaw);
      const desiredX = carrierActor.px + fx * (BUTTON_RADIUS + 3);
      const desiredY = carrierActor.pz + fy * (BUTTON_RADIUS + 3);
      const alpha = 1 - Math.exp(-15 * dt);
      this.bx += (desiredX - this.bx) * alpha;
      this.by += (desiredY - this.by) * alpha;
      this.bzHeight = Math.max(0, 1 - t * 2) * 2.5;
    } else {
      const alpha = 1 - Math.exp(-10 * dt);
      this.bx += (st.targetBallX - this.bx) * alpha;
      this.by += (st.targetBallY - this.by) * alpha;
      this.bzHeight += (0 - this.bzHeight) * alpha;
    }

    const ballMove = Math.hypot(this.bx - prevBx, this.by - prevBy);
    this.ballSpin += ballMove * 0.14;

    // Age trails, clash ripples, woodwork callout & referee whistle
    for (let i = this.ballTrail.length - 1; i >= 0; i--) {
      this.ballTrail[i].age += dt;
      if (this.ballTrail[i].age > 0.28) this.ballTrail.splice(i, 1);
    }
    for (let i = this.clashPulses.length - 1; i >= 0; i--) {
      this.clashPulses[i].age += dt;
      if (this.clashPulses[i].age > 0.45) this.clashPulses.splice(i, 1);
    }
    if (this.woodworkBanner) {
      this.woodworkBanner.age += dt;
      if (this.woodworkBanner.age > 1.1) this.woodworkBanner = null;
    }
    if (this.whistlePulseAge < 1.2) {
      this.whistlePulseAge += dt;
    }

    this.renderFrame(st);
    this.frameId = requestAnimationFrame(this.tick);
  };

  private drawLinesman(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    isTop: boolean,
    flagRaised: boolean
  ) {
    ctx.save();
    // Ground shadow
    ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
    ctx.beginPath();
    ctx.ellipse(x + 1.5, y + 3, 9.5, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (flagRaised) {
      const pulse = 0.5 + 0.5 * Math.sin(this.timeSec * 14);
      ctx.strokeStyle = `rgba(250, 204, 21, ${0.45 + pulse * 0.5})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(x, y, 16 + pulse * 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Linesman disc (distinct referee kit: bright yellow/charcoal)
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(x, y, 9.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(x, y, 7.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y, 3.2, 0, Math.PI * 2);
    ctx.stroke();

    // Flag stick & checkered red/yellow flag!
    const dirY = isTop ? 1 : -1;
    const stickAngle = flagRaised
      ? (isTop ? Math.PI * 0.5 : -Math.PI * 0.5) + Math.sin(this.timeSec * 16) * 0.18
      : isTop
      ? Math.PI * 0.12
      : -Math.PI * 0.12;
    const stickLen = flagRaised ? 21 : 13;
    const tipX = x + Math.cos(stickAngle) * stickLen;
    const tipY = y + Math.sin(stickAngle) * stickLen + (flagRaised ? 0 : dirY * 2);

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x + 4, y);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    // Flag cloth (larger & waving when offside is flagged)
    const fw = flagRaised ? 12 : 7;
    const fh = flagRaised ? 8 : 5;
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(tipX, tipY - fh / 2, fw, fh);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(tipX, tipY - fh / 2, fw / 2, fh / 2);
    ctx.fillRect(tipX + fw / 2, tipY, fw / 2, fh / 2);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(tipX, tipY - fh / 2, fw, fh);

    if (flagRaised) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      const badgeW = 94;
      const badgeX = Math.max(54, Math.min(946, x)) - badgeW / 2;
      const badgeY = isTop ? y + 18 : y - 34;
      ctx.beginPath();
      ctx.roundRect(badgeX, badgeY, badgeW, 17, 5);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = '#fde047';
      ctx.font = '800 9.5px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('BANDEIRINHA!', badgeX + badgeW / 2, badgeY + 8.5);
    }

    ctx.restore();
  }

  private renderFrame(st: TacticalMatchState) {
    this.ensureTurfCache();
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.turfOffscreen, 0, 0);

    ctx.save();
    ctx.scale(this.dpr * (this.cssW / WORLD_W), this.dpr * (this.cssH / WORLD_H));

    // 0. Goal Net Celebration Ripple
    if (st.phase === 'GOAL_SCORED') {
      const rightGoal = st.targetBallX > 500;
      const gx = rightGoal ? 958 : 18;
      const gy = 252;
      const wave = 0.5 + 0.5 * Math.sin(this.timeSec * 18);
      ctx.save();
      ctx.fillStyle = `rgba(250, 204, 21, ${0.18 + wave * 0.22})`;
      ctx.fillRect(gx, gy, 24, 96);
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.5 + wave * 0.4})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(gx - 2, gy - 2, 28, 100);
      ctx.restore();
    }

    // 0b. Center-circle Kickoff pulse ring
    if (st.phase === 'KICKOFF') {
      const pulse = 0.5 + 0.5 * Math.sin(this.timeSec * 8);
      ctx.save();
      ctx.strokeStyle = `rgba(250, 204, 21, ${0.35 + pulse * 0.4})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(500, 300, 16 + pulse * 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 1. Clash ripples on grass
    for (const pulse of this.clashPulses) {
      const p = pulse.age / 0.45;
      ctx.save();
      ctx.strokeStyle = pulse.color;
      ctx.globalAlpha = (1 - p) * 0.85;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(pulse.x, pulse.y, 12 + p * 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 1b. "NA TRAVE!" callout when shot hits goalpost
    if (this.woodworkBanner) {
      const p = this.woodworkBanner.age / 1.1;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p);
      ctx.fillStyle = '#f97316';
      ctx.font = '900 12px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      const wx = Math.max(85, Math.min(915, this.woodworkBanner.x));
      ctx.fillText('NA TRAVE!', wx, this.woodworkBanner.y - 16 - p * 14);
      ctx.restore();
    }

    // 2. Subtle pass/shot ball trail
    if (this.ballTrail.length > 1) {
      for (let i = 1; i < this.ballTrail.length; i++) {
        const pt = this.ballTrail[i];
        const prevPt = this.ballTrail[i - 1];
        const alpha = Math.max(0, 1 - pt.age / 0.28) * 0.35;
        ctx.strokeStyle =
          st.motionKind === 'SHOT_FLIGHT'
            ? `rgba(250, 204, 21, ${alpha})`
            : `rgba(255, 255, 255, ${alpha})`;
        ctx.lineWidth = 3.5 * (i / this.ballTrail.length);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(prevPt.x, prevPt.y);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
      }
    }

    // 2b. Offside line overlay + ball fetch guide when referee whistles offside
    if (st.phase === 'OFFSIDE') {
      const offsideX = Math.max(46, Math.min(954, st.targetBallX));
      ctx.save();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(offsideX, 32);
      ctx.lineTo(offsideX, 568);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.96)';
      ctx.font = 'bold 11px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('IMPEDIMENTO', Math.max(92, Math.min(908, offsideX)), 48);

      // Show dashed fetch path from the defending taker jogging to pick up the ball
      const takerKey = st.carrierId
        ? `${st.possessionSide === 'HOME' ? 'H' : 'A'}_${st.carrierId}`
        : null;
      const takerActor = takerKey ? this.actors.get(takerKey) : undefined;
      if (takerActor && Math.hypot(takerActor.px - this.bx, takerActor.pz - this.by) > 22) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(takerActor.px, takerActor.pz);
        ctx.lineTo(this.bx, this.by);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.beginPath();
        ctx.arc(this.bx, this.by, 15, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2c. Main Referee figure patrolling midfield + whistle shockwave
    {
      ctx.save();
      ctx.fillStyle = 'rgba(2, 6, 23, 0.36)';
      ctx.beginPath();
      ctx.ellipse(this.refX + 1.5, this.refY + 3, 9.5, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      if (this.whistlePulseAge < 0.75) {
        const wp = this.whistlePulseAge / 0.75;
        ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - wp) * 0.85})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(this.refX, this.refY, 10 + wp * 24, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(this.refX, this.refY, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(this.refX, this.refY, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2d. 2 Animated Assistant Referees ("Bandeirinhas") on top & bottom touchlines
    const flagTop = st.phase === 'OFFSIDE' && st.targetBallX >= 500;
    const flagBot = st.phase === 'OFFSIDE' && st.targetBallX < 500;
    this.drawLinesman(ctx, this.topLinesmanX, 18, true, flagTop);
    this.drawLinesman(ctx, this.botLinesmanX, 582, false, flagBot);

    // 3. Draw 22 Futebol de Botão Pieces (sorted by Y for clean overlap)
    const sortedActors = Array.from(this.actors.values()).sort((a, b) => a.pz - b.pz);

    for (const actor of sortedActors) {
      const teamState = actor.isHome ? st.home : st.away;
      const kit = actor.isHome ? this.homeClub.identity.homeKit : this.awayClub.identity.awayKit;
      const isGk = actor.slotIdx === 0;
      const shirtHex = isGk ? '#f59e0b' : kit.shirtPrimary;
      const accentHex = isGk
        ? '#0f172a'
        : kit.shirtSecondary === kit.shirtPrimary
        ? '#ffffff'
        : kit.shirtSecondary;

      const energy = teamState.liveEnergy[actor.playerId] ?? 90;
      const yellows = teamState.yellowCards[actor.playerId] ?? 0;
      const isCarrier = st.carrierId === actor.playerId;
      const isDuelDef = st.duelDefenderId === actor.playerId;
      const isInspected = this.inspectedPlayerId === actor.playerId;

      // Compute micro-animation offsets
      let offsetX = 0;
      let offsetY = 0;
      let scale = 1.0;

      if (actor.animMode === 'KICK') {
        const p = Math.min(1, actor.animTimer / actor.animDuration);
        const snap = Math.sin(p * Math.PI);
        offsetX = Math.cos(actor.yaw) * snap * 6.5;
        offsetY = Math.sin(actor.yaw) * snap * 6.5;
      } else if (actor.animMode === 'TACKLE') {
        const p = Math.min(1, actor.animTimer / actor.animDuration);
        const lunge = Math.sin(p * Math.PI);
        offsetX = Math.cos(actor.yaw) * lunge * 9.5;
        offsetY = Math.sin(actor.yaw) * lunge * 9.5;
      } else if (actor.animMode === 'HEADER') {
        const p = Math.min(1, actor.animTimer / actor.animDuration);
        const jump = Math.sin(p * Math.PI);
        scale = 1 + jump * 0.22;
        offsetY = -jump * 6;
      } else if (actor.animMode === 'GK_DIVE') {
        const p = Math.min(1, actor.animTimer / actor.animDuration);
        const dive = Math.sin(p * Math.PI);
        offsetY = actor.diveDir * dive * 13;
        scale = 1 + dive * 0.06;
      } else if (actor.animMode === 'STUMBLE') {
        const p = Math.min(1, actor.animTimer / actor.animDuration);
        const wob = Math.sin(p * Math.PI * 3);
        offsetX = wob * 3.5;
      } else if (isCarrier && st.motionKind === 'DRIBBLE_RUN') {
        const weave = Math.sin(this.timeSec * 12) * 2.6;
        offsetX = -Math.sin(actor.yaw) * weave;
        offsetY = Math.cos(actor.yaw) * weave;
      }

      const drawX = actor.px + offsetX;
      const drawY = actor.pz + offsetY;
      const r = BUTTON_RADIUS * scale;

      // Ground contact shadow (2.5D depth)
      ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
      ctx.beginPath();
      ctx.ellipse(actor.px + 2, actor.pz + 4.5, r * 1.03, r * 0.94, 0, 0, Math.PI * 2);
      ctx.fill();

      // Status halo ring
      if (isInspected || isCarrier || isDuelDef) {
        ctx.save();
        ctx.strokeStyle = isInspected
          ? '#38bdf8'
          : isCarrier
          ? st.motionKind === 'DRIBBLE_RUN'
            ? '#10b981'
            : '#facc15'
          : '#f87171';
        ctx.lineWidth = isInspected ? 3.2 : 2.6;
        ctx.globalAlpha = 0.92;
        ctx.beginPath();
        ctx.arc(drawX, drawY, r + 4.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 2.5D acrylic bottom bevel rim
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(drawX, drawY + 2.4, r, 0, Math.PI * 2);
      ctx.fill();

      // Main colored disc clipped for stripe + acrylic sheen
      ctx.save();
      ctx.beginPath();
      ctx.arc(drawX, drawY, r, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = shirtHex;
      ctx.fillRect(drawX - r, drawY - r, r * 2, r * 2);

      // Center vertical stripe in club secondary color
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(drawX - r * 0.28, drawY - r, r * 0.56, r * 2);
      ctx.globalAlpha = 1;

      // Glossy top-left highlight arc
      const sheen = ctx.createLinearGradient(drawX - r, drawY - r, drawX + r, drawY + r);
      sheen.addColorStop(0, 'rgba(255,255,255,0.34)');
      sheen.addColorStop(0.5, 'rgba(255,255,255,0.03)');
      sheen.addColorStop(1, 'rgba(0,0,0,0.18)');
      ctx.fillStyle = sheen;
      ctx.fillRect(drawX - r, drawY - r, r * 2, r * 2);
      ctx.restore();

      // Crisp outer acrylic ring
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(drawX, drawY, r - 0.5, 0, Math.PI * 2);
      ctx.stroke();

      // Small dark badge medallion behind jersey number so number pops over any stripe
      ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
      ctx.beginPath();
      ctx.arc(drawX, drawY, r * 0.56, 0, Math.PI * 2);
      ctx.fill();

      // Facing direction pip on rim
      const pipX = drawX + Math.cos(actor.yaw) * (r - 1);
      const pipY = drawY + Math.sin(actor.yaw) * (r - 1);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(pipX, pipY, 3, 0, Math.PI * 2);
      ctx.fill();

      // Jersey number
      const numStr = String(actor.player.number || actor.slotIdx + 1);
      ctx.fillStyle = getContrastText('#0f172a');
      ctx.font = `900 ${Math.round(12.5 * scale)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(numStr, drawX, drawY + 0.5);

      // Compact Name + Stamina bar underneath button
      const labelY = drawY + r + 10.5;
      const nameStr = actor.player.shortName;
      ctx.font = '700 10px "Plus Jakarta Sans", system-ui, sans-serif';
      const textW = Math.min(74, ctx.measureText(nameStr).width);
      const pillW = textW + (yellows > 0 ? 18 : 10);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.beginPath();
      ctx.roundRect(drawX - pillW / 2, labelY - 7, pillW, 13, 4);
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(nameStr, yellows > 0 ? drawX - 4 : drawX, labelY - 0.2, 68);

      if (yellows > 0) {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(drawX + pillW / 2 - 8, labelY - 5, 4.5, 7);
      }

      // Thin stamina bar below nameplate
      const barW = 28;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(drawX - barW / 2, labelY + 7, barW, 2.5);
      ctx.fillStyle = energy > 65 ? '#10b981' : energy > 42 ? '#f59e0b' : '#ef4444';
      ctx.fillRect(
        drawX - barW / 2,
        labelY + 7,
        (barW * Math.max(0, Math.min(100, energy))) / 100,
        2.5
      );
    }

    // 4. Ball Ground Shadow + Elevated Ball Sprite
    const arcLift = this.bzHeight * 0.9;
    const ballScale = 1 + Math.min(0.45, this.bzHeight * 0.024);
    const br = 7.2 * ballScale;

    ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
    ctx.beginPath();
    ctx.ellipse(
      this.bx + 2 + arcLift * 0.32,
      this.by + 3 + arcLift * 0.35,
      7.4 * Math.max(0.6, 1 - this.bzHeight * 0.015),
      6.2 * Math.max(0.6, 1 - this.bzHeight * 0.015),
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    const drawBallX = this.bx;
    const drawBallY = this.by - arcLift * 0.55;

    ctx.save();
    ctx.translate(drawBallX, drawBallY);
    ctx.rotate(this.ballSpin);

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, br, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Classic pentagon spots
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, br * 0.34, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * br * 0.72, Math.sin(a) * br * 0.72, br * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.restore();
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    this.resizeObserver.disconnect();
    this.unbindPointerEvents();
    if (this.canvas.parentNode === this.container) {
      this.container.removeChild(this.canvas);
    }
  }
}
