import { FORMATIONS, PLAY_STYLES, canPlayerPlaySlot } from '../data/realPlayers';
import {
  AttackFocus,
  Club,
  DefensiveLine,
  FormationId,
  MatchEvent,
  Mentality,
  PassingStyle,
  Player,
  PlayerStats,
  PlayStyleId,
  PressureLevel,
  TeamTactics,
} from '../types/game';
import {
  evaluateSquadChemistry,
  evaluateTacticalMatchup,
  getPlayerPersonality,
} from './tacticsCoach';

export type MatchPhase =
  | 'KICKOFF'
  | 'BUILD_UP'
  | 'TRANSITION'
  | 'ATTACK_BOX'
  | 'CROSS_IN_BOX'
  | 'SET_PIECE_FREEKICK'
  | 'SET_PIECE_CORNER'
  | 'SET_PIECE_THROWIN'
  | 'PENALTY_KICK'
  | 'OFFSIDE'
  | 'GOAL_SCORED'
  | 'FULLTIME'
  | 'PENALTY_SHOOTOUT';

export type MotionKind =
  | 'KICKOFF'
  | 'PASS_FLIGHT'
  | 'DRIBBLE_RUN'
  | 'SETTLE_TOUCH'
  | 'TACKLE_CLASH'
  | 'INTERCEPT_CUT'
  | 'SHOT_FLIGHT'
  | 'CROSS_FLIGHT'
  | 'SET_PIECE';

export interface LiveTeamStats {
  shots: number;
  shotsOnTarget: number;
  saves: number;
  passesCompleted: number;
  passesAttempted: number;
  foulsCommitted: number;
  offsides: number;
  corners: number;
  yellowCards: number;
  redCards: number;
  possessionTicks: number;
}

export interface LiveTeamState {
  club: Club;
  tactics: TeamTactics;
  onPitchIds: (string | null)[]; // 5 or 11 slots; null = ejected/empty
  benchIds: string[];
  subsUsed: number;
  liveEnergy: Record<string, number>;
  yellowCards: Record<string, number>;
  redCards: Record<string, boolean>;
  injuredIds: Record<string, boolean>;
  stats: LiveTeamStats;
  lastAiDecision?: string;
}

export interface ShootoutAttempt {
  round: number;
  teamSide: 'HOME' | 'AWAY';
  kickerName: string;
  gkName: string;
  scored: boolean;
  saved: boolean;
  targetCorner: 'LEFT' | 'CENTER' | 'RIGHT';
}

export interface TacticalMatchState {
  minuteFloat: number;
  phase: MatchPhase;
  possessionSide: 'HOME' | 'AWAY';
  carrierId: string | null;
  lastAssisterId: string | null;
  triangleReturnId: string | null;
  controlSettleTicks: number;
  lastDecisionKind: string;
  throwInSideY: 'TOP' | 'BOTTOM';
  // Kinematic state for locked 60 FPS continuous ball & player simulation
  motionKind: MotionKind;
  motionFromX: number;
  motionFromY: number;
  motionDurationSec: number;
  duelDefenderId: string | null;
  dribbleChainCount: number;
  postDribbleBoost: boolean;
  playerLivePos: Record<string, { x: number; y: number }>;
  ballX: number; // 0..1000
  ballY: number; // 0..600
  targetBallX: number;
  targetBallY: number;
  ballArcHeight: number;
  offsideLineHomeX?: number;
  offsideLineAwayX?: number;
  lastGoalSide?: 'HOME' | 'AWAY' | null;
  woodworkHitAt?: { x: number; y: number; side: 'LEFT' | 'RIGHT' } | null;
  homeGoals: number;
  awayGoals: number;
  home: LiveTeamState;
  away: LiveTeamState;
  events: MatchEvent[];
  scorers: { clubId: string; playerId: string; assistId?: string }[];
  yellows: { clubId: string; playerId: string }[];
  reds: { clubId: string; playerId: string }[];
  injuries: { clubId: string; playerId: string }[];
  isKnockout: boolean;
  shootout: {
    active: boolean;
    finished: boolean;
    turnSide: 'HOME' | 'AWAY';
    homeScore: number;
    awayScore: number;
    homeAttempts: ShootoutAttempt[];
    awayAttempts: ShootoutAttempt[];
    winnerSide: 'HOME' | 'AWAY' | null;
  };
  lastActionLabel: string;
  aiLastCheckMinute: number;
}

export function effStat(
  player: Player,
  key: keyof PlayerStats,
  energy: number,
  morale: number
): number {
  const base = player.stats[key];
  const energyMult = 0.72 + (0.28 * Math.max(0, Math.min(100, energy))) / 100;
  const moraleMult = 0.94 + (0.06 * Math.max(0, Math.min(100, morale))) / 100;
  return base * energyMult * moraleMult;
}

export interface FormationProfile {
  label: string;
  summary: string;
  midfieldCtrl: number;
  centralShield: number;
  wingTransition: number;
  positionalAttack: number;
  boxAerialDef: number;
  flankVulnerability: number;
  twinStrikerSynergy: number;
  lateMidRunBonus: number;
  counterLaunchBonus: number;
  staminaMult: number;
}

export const FORMATION_PROFILES: Record<FormationId, FormationProfile> = {
  '4-3-3 Ofensivo': {
    label: '4-3-3 Ofensivo',
    summary: 'Pontas abertos e agressivos com 1 volante e 2 meias adiantados; forte pelos lados, deixa espaço atrás.',
    midfieldCtrl: 0.0,
    centralShield: -0.04,
    wingTransition: 0.16,
    positionalAttack: 0.12,
    boxAerialDef: -0.02,
    flankVulnerability: 0.11,
    twinStrikerSynergy: 0.0,
    lateMidRunBonus: 0.05,
    counterLaunchBonus: 0.06,
    staminaMult: 1.05,
  },
  '4-4-2 Clássico': {
    label: '4-4-2 Clássico',
    summary: 'Duas linhas compactas de 4 com dupla de ataque; boa cobertura lateral e presença na área, exige fôlego no meio.',
    midfieldCtrl: 0.02,
    centralShield: 0.03,
    wingTransition: 0.04,
    positionalAttack: 0.03,
    boxAerialDef: 0.07,
    flankVulnerability: -0.06,
    twinStrikerSynergy: 0.14,
    lateMidRunBonus: 0.04,
    counterLaunchBonus: 0.05,
    staminaMult: 1.08,
  },
  '4-2-3-1': {
    label: '4-2-3-1',
    summary: 'Dupla de volantes protege a zaga com 3 meias armando atrás do centroavante; controle central e transição segura.',
    midfieldCtrl: 0.14,
    centralShield: 0.15,
    wingTransition: 0.05,
    positionalAttack: 0.09,
    boxAerialDef: 0.02,
    flankVulnerability: -0.03,
    twinStrikerSynergy: 0.0,
    lateMidRunBonus: 0.08,
    counterLaunchBonus: 0.02,
    staminaMult: 1.01,
  },
  '3-5-2': {
    label: '3-5-2',
    summary: '3 zagueiros, 5 no meio com alas altos e dupla de ataque; domina posse, mas sofre nas costas dos alas.',
    midfieldCtrl: 0.16,
    centralShield: 0.09,
    wingTransition: 0.09,
    positionalAttack: 0.06,
    boxAerialDef: 0.09,
    flankVulnerability: 0.16,
    twinStrikerSynergy: 0.14,
    lateMidRunBonus: 0.06,
    counterLaunchBonus: 0.04,
    staminaMult: 1.09,
  },
  '5-3-2': {
    label: '5-3-2',
    summary: 'Linha de 5 atrás fecha a área contra cruzamentos e infiltrações, apostando em lançamentos para os 2 atacantes.',
    midfieldCtrl: -0.07,
    centralShield: 0.12,
    wingTransition: 0.02,
    positionalAttack: -0.06,
    boxAerialDef: 0.18,
    flankVulnerability: -0.15,
    twinStrikerSynergy: 0.12,
    lateMidRunBonus: 0.0,
    counterLaunchBonus: 0.13,
    staminaMult: 0.94,
  },
  '4-1-4-1': {
    label: '4-1-4-1',
    summary: '1 cabeça de área trava entrelinhas enquanto 4 meias fecham o bloco e chegam de surpresa pelos lados e centro.',
    midfieldCtrl: 0.08,
    centralShield: 0.17,
    wingTransition: 0.13,
    positionalAttack: 0.04,
    boxAerialDef: 0.05,
    flankVulnerability: -0.05,
    twinStrikerSynergy: 0.0,
    lateMidRunBonus: 0.16,
    counterLaunchBonus: 0.06,
    staminaMult: 1.03,
  },
  '2-1-1 (4+1)': {
    label: '2-1-1 (4+1)',
    summary: 'Dois defensores fixos, 1 armador central e 1 pivô/atacante; equilíbrio ideal para quadra/campo reduzido.',
    midfieldCtrl: 0.08,
    centralShield: 0.1,
    wingTransition: 0.08,
    positionalAttack: 0.08,
    boxAerialDef: 0.08,
    flankVulnerability: 0.0,
    twinStrikerSynergy: 0.0,
    lateMidRunBonus: 0.12,
    counterLaunchBonus: 0.08,
    staminaMult: 1.02,
  },
  '1-2-1 (4+1)': {
    label: '1-2-1 (4+1)',
    summary: 'Losango clássico com 1 zagueiro, 2 alas abertos e 1 atacante; amplitude e triangulações rápidas pelos lados.',
    midfieldCtrl: 0.11,
    centralShield: 0.02,
    wingTransition: 0.16,
    positionalAttack: 0.11,
    boxAerialDef: 0.0,
    flankVulnerability: 0.06,
    twinStrikerSynergy: 0.0,
    lateMidRunBonus: 0.1,
    counterLaunchBonus: 0.09,
    staminaMult: 1.06,
  },
  '2-2 (4+1)': {
    label: '2-2 (4+1)',
    summary: 'Quadrado compacto com 2 defensores e dupla de ataque; forte presença na área e pressão direta na saída.',
    midfieldCtrl: -0.02,
    centralShield: 0.08,
    wingTransition: 0.06,
    positionalAttack: 0.1,
    boxAerialDef: 0.1,
    flankVulnerability: 0.02,
    twinStrikerSynergy: 0.16,
    lateMidRunBonus: 0.04,
    counterLaunchBonus: 0.11,
    staminaMult: 1.04,
  },
  '1-1-2 (4+1)': {
    label: '1-1-2 (4+1)',
    summary: 'Proposta agressiva com apenas 1 fixo, 1 meia de ligação e 2 atacantes agudos buscando o gol a todo momento.',
    midfieldCtrl: 0.04,
    centralShield: -0.08,
    wingTransition: 0.11,
    positionalAttack: 0.16,
    boxAerialDef: -0.06,
    flankVulnerability: 0.14,
    twinStrikerSynergy: 0.16,
    lateMidRunBonus: 0.12,
    counterLaunchBonus: 0.1,
    staminaMult: 1.09,
  },
  '3-1 (4+1)': {
    label: '3-1 (4+1)',
    summary: 'Linha de 3 protegendo o goleiro e 1 atacante isolado na frente para segurar resultado e sair no contra-ataque.',
    midfieldCtrl: -0.04,
    centralShield: 0.18,
    wingTransition: 0.03,
    positionalAttack: -0.05,
    boxAerialDef: 0.18,
    flankVulnerability: -0.14,
    twinStrikerSynergy: 0.0,
    lateMidRunBonus: 0.02,
    counterLaunchBonus: 0.15,
    staminaMult: 0.94,
  },
};

interface PlayStyleProfile {
  offBallPush: number;
  onBallPush: number;
  widePushBonus: number;
  zagPushBonus: number;
  triangleMult: number;
  switchMult: number;
  recycleMult: number;
  forwardMult: number;
  carryMult: number;
  dribbleAttemptMult: number;
  tempoMult: number;
  controlBonus: number;
  passAccBonus: number;
  crossBonus: number;
  shotQualityBonus: number;
  boxDefBonus: number;
  pressBonus: number;
  foulRiskBonus: number;
  yellowBias: number;
  counterBonus: number;
  spaceBehindVulnerability: number;
  throughBallBlock: number;
  concedeLongShots: number;
  staminaCost: number;
  oneTouchCapable: boolean;
}

function getPlayStyleProfile(id: PlayStyleId): PlayStyleProfile {
  switch (id) {
    case 'CONTRA_ATAQUE_RAPIDO':
      return {
        offBallPush: -42,
        onBallPush: 48,
        widePushBonus: 18,
        zagPushBonus: -16,
        triangleMult: 0.62,
        switchMult: 1.15,
        recycleMult: 0.55,
        forwardMult: 1.68,
        carryMult: 1.28,
        dribbleAttemptMult: 1.1,
        tempoMult: 0.84,
        controlBonus: 0,
        passAccBonus: -1,
        crossBonus: 0.08,
        shotQualityBonus: 1.8,
        boxDefBonus: 0.06,
        pressBonus: -2,
        foulRiskBonus: 0,
        yellowBias: 0,
        counterBonus: 0.22,
        spaceBehindVulnerability: -0.06,
        throughBallBlock: 0.1,
        concedeLongShots: 0.04,
        staminaCost: 1.0,
        oneTouchCapable: false,
      };
    case 'POSSE_DE_BOLA':
      return {
        offBallPush: 12,
        onBallPush: 16,
        widePushBonus: 10,
        zagPushBonus: 4,
        triangleMult: 1.62,
        switchMult: 1.38,
        recycleMult: 1.48,
        forwardMult: 0.72,
        carryMult: 0.92,
        dribbleAttemptMult: 0.95,
        tempoMult: 1.06,
        controlBonus: 5.5,
        passAccBonus: 4.5,
        crossBonus: -0.06,
        shotQualityBonus: 0.5,
        boxDefBonus: 0.02,
        pressBonus: 1,
        foulRiskBonus: -0.004,
        yellowBias: -0.03,
        counterBonus: -0.04,
        spaceBehindVulnerability: 0.02,
        throughBallBlock: 0,
        concedeLongShots: 0,
        staminaCost: 0.91,
        oneTouchCapable: true,
      };
    case 'PRESSAO_ALTA':
      return {
        offBallPush: 50,
        onBallPush: 26,
        widePushBonus: 14,
        zagPushBonus: 14,
        triangleMult: 1.02,
        switchMult: 1.05,
        recycleMult: 0.72,
        forwardMult: 1.26,
        carryMult: 1.08,
        dribbleAttemptMult: 1.05,
        tempoMult: 0.91,
        controlBonus: 0,
        passAccBonus: 0,
        crossBonus: 0.06,
        shotQualityBonus: 1.8,
        boxDefBonus: -0.04,
        pressBonus: 11,
        foulRiskBonus: 0.024,
        yellowBias: 0.11,
        counterBonus: 0.08,
        spaceBehindVulnerability: 0.15,
        throughBallBlock: -0.08,
        concedeLongShots: -0.04,
        staminaCost: 1.22,
        oneTouchCapable: false,
      };
    case 'TIKI_TAKA':
      return {
        offBallPush: 26,
        onBallPush: 28,
        widePushBonus: 0,
        zagPushBonus: 8,
        triangleMult: 1.98,
        switchMult: 0.92,
        recycleMult: 1.22,
        forwardMult: 0.84,
        carryMult: 1.06,
        dribbleAttemptMult: 1.12,
        tempoMult: 0.87,
        controlBonus: 7.5,
        passAccBonus: 6.0,
        crossBonus: -0.14,
        shotQualityBonus: 2.2,
        boxDefBonus: -0.02,
        pressBonus: 3,
        foulRiskBonus: -0.004,
        yellowBias: 0,
        counterBonus: 0.0,
        spaceBehindVulnerability: 0.06,
        throughBallBlock: -0.02,
        concedeLongShots: 0,
        staminaCost: 1.07,
        oneTouchCapable: true,
      };
    case 'JOGO_DIRETO':
      return {
        offBallPush: -10,
        onBallPush: 40,
        widePushBonus: 16,
        zagPushBonus: -10,
        triangleMult: 0.44,
        switchMult: 1.45,
        recycleMult: 0.42,
        forwardMult: 1.92,
        carryMult: 0.86,
        dribbleAttemptMult: 0.88,
        tempoMult: 0.86,
        controlBonus: -2,
        passAccBonus: -4.5,
        crossBonus: 0.18,
        shotQualityBonus: 1.4,
        boxDefBonus: 0.02,
        pressBonus: -1,
        foulRiskBonus: 0.005,
        yellowBias: 0,
        counterBonus: 0.11,
        spaceBehindVulnerability: 0.0,
        throughBallBlock: 0.02,
        concedeLongShots: 0,
        staminaCost: 0.97,
        oneTouchCapable: false,
      };
    case 'LINHA_BAIXA':
      return {
        offBallPush: -58,
        onBallPush: -14,
        widePushBonus: -14,
        zagPushBonus: -26,
        triangleMult: 0.78,
        switchMult: 0.9,
        recycleMult: 1.38,
        forwardMult: 1.12,
        carryMult: 0.82,
        dribbleAttemptMult: 0.82,
        tempoMult: 1.09,
        controlBonus: 0,
        passAccBonus: 1,
        crossBonus: -0.04,
        shotQualityBonus: -1.8,
        boxDefBonus: 0.16,
        pressBonus: -6,
        foulRiskBonus: -0.012,
        yellowBias: -0.05,
        counterBonus: 0.07,
        spaceBehindVulnerability: -0.18,
        throughBallBlock: 0.25,
        concedeLongShots: 0.14,
        staminaCost: 0.85,
        oneTouchCapable: false,
      };
    case 'ALAS_OFENSIVOS':
      return {
        offBallPush: 14,
        onBallPush: 34,
        widePushBonus: 64,
        zagPushBonus: 2,
        triangleMult: 1.02,
        switchMult: 1.72,
        recycleMult: 0.88,
        forwardMult: 1.18,
        carryMult: 1.16,
        dribbleAttemptMult: 1.16,
        tempoMult: 0.95,
        controlBonus: 1,
        passAccBonus: 1,
        crossBonus: 0.34,
        shotQualityBonus: 1.2,
        boxDefBonus: -0.04,
        pressBonus: 2,
        foulRiskBonus: 0.004,
        yellowBias: 0,
        counterBonus: 0.06,
        spaceBehindVulnerability: 0.14,
        throughBallBlock: -0.05,
        concedeLongShots: 0.02,
        staminaCost: 1.12,
        oneTouchCapable: false,
      };
    case 'TRANSICAO_RAPIDA':
      return {
        offBallPush: 6,
        onBallPush: 42,
        widePushBonus: 22,
        zagPushBonus: 0,
        triangleMult: 0.96,
        switchMult: 1.26,
        recycleMult: 0.7,
        forwardMult: 1.46,
        carryMult: 1.24,
        dribbleAttemptMult: 1.14,
        tempoMult: 0.87,
        controlBonus: 1,
        passAccBonus: 0.5,
        crossBonus: 0.1,
        shotQualityBonus: 1.6,
        boxDefBonus: 0.02,
        pressBonus: 3,
        foulRiskBonus: 0.006,
        yellowBias: 0.03,
        counterBonus: 0.14,
        spaceBehindVulnerability: 0.05,
        throughBallBlock: 0,
        concedeLongShots: 0,
        staminaCost: 1.05,
        oneTouchCapable: false,
      };
    case 'CONTROLE_DE_RITMO':
      return {
        offBallPush: -4,
        onBallPush: 6,
        widePushBonus: 4,
        zagPushBonus: -4,
        triangleMult: 1.36,
        switchMult: 1.22,
        recycleMult: 1.56,
        forwardMult: 0.78,
        carryMult: 0.88,
        dribbleAttemptMult: 0.86,
        tempoMult: 1.2,
        controlBonus: 4.5,
        passAccBonus: 4.0,
        crossBonus: -0.05,
        shotQualityBonus: 0,
        boxDefBonus: 0.05,
        pressBonus: -2,
        foulRiskBonus: -0.008,
        yellowBias: -0.05,
        counterBonus: -0.03,
        spaceBehindVulnerability: -0.04,
        throughBallBlock: 0.05,
        concedeLongShots: 0,
        staminaCost: 0.84,
        oneTouchCapable: false,
      };
    case 'TUDO_OU_NADA':
      return {
        offBallPush: 58,
        onBallPush: 78,
        widePushBonus: 34,
        zagPushBonus: 30,
        triangleMult: 0.95,
        switchMult: 1.25,
        recycleMult: 0.35,
        forwardMult: 1.82,
        carryMult: 1.32,
        dribbleAttemptMult: 1.32,
        tempoMult: 0.81,
        controlBonus: -1,
        passAccBonus: -2.5,
        crossBonus: 0.24,
        shotQualityBonus: 6.2,
        boxDefBonus: -0.14,
        pressBonus: 7,
        foulRiskBonus: 0.02,
        yellowBias: 0.1,
        counterBonus: 0.1,
        spaceBehindVulnerability: 0.28,
        throughBallBlock: -0.18,
        concedeLongShots: -0.05,
        staminaCost: 1.28,
        oneTouchCapable: false,
      };
  }
}

function getMentalityProfile(mentality: Mentality) {
  switch (mentality) {
    case 'RETRANCA':
      return {
        shift: -68,
        forwardMult: 0.65,
        recycleMult: 1.6,
        shotBonus: -3.2,
        boxDefBonus: 0.13,
        spaceBehindRisk: -0.12,
        staminaMult: 0.86,
      };
    case 'DEFENSIVO':
      return {
        shift: -34,
        forwardMult: 0.82,
        recycleMult: 1.28,
        shotBonus: -1.4,
        boxDefBonus: 0.07,
        spaceBehindRisk: -0.06,
        staminaMult: 0.92,
      };
    case 'EQUILIBRADO':
      return {
        shift: 0,
        forwardMult: 1.0,
        recycleMult: 1.0,
        shotBonus: 0,
        boxDefBonus: 0,
        spaceBehindRisk: 0,
        staminaMult: 1.0,
      };
    case 'OFENSIVO':
      return {
        shift: 38,
        forwardMult: 1.26,
        recycleMult: 0.72,
        shotBonus: 2.0,
        boxDefBonus: -0.05,
        spaceBehindRisk: 0.07,
        staminaMult: 1.08,
      };
    case 'ULTRAOFENSIVO':
      return {
        shift: 72,
        forwardMult: 1.52,
        recycleMult: 0.44,
        shotBonus: 4.4,
        boxDefBonus: -0.12,
        spaceBehindRisk: 0.16,
        staminaMult: 1.18,
      };
  }
}

function getPressureProfile(pressure: PressureLevel) {
  switch (pressure) {
    case 'BAIXA':
      return {
        pressShift: -16,
        approachGap: 56,
        pressMod: -8,
        foulMod: -0.016,
        yellowMod: -0.08,
        staminaMult: 0.82,
        spaceBehindRisk: -0.06,
      };
    case 'MEDIA':
      return {
        pressShift: 0,
        approachGap: 42,
        pressMod: 0,
        foulMod: 0,
        yellowMod: 0,
        staminaMult: 1.0,
        spaceBehindRisk: 0,
      };
    case 'ALTA':
      return {
        pressShift: 38,
        approachGap: 24,
        pressMod: 9.5,
        foulMod: 0.026,
        yellowMod: 0.13,
        staminaMult: 1.28,
        spaceBehindRisk: 0.1,
      };
  }
}

function getDefensiveLineProfile(line: DefensiveLine) {
  switch (line) {
    case 'RECUADA':
      return {
        lineShift: -54,
        maxZagOnBall: 452,
        maxZagOffBall: 426,
        throughBallBlock: 0.18,
        longShotAllow: 0.11,
        compactPressMod: -3,
      };
    case 'EQUILIBRADA':
      return {
        lineShift: 0,
        maxZagOnBall: 495,
        maxZagOffBall: 465,
        throughBallBlock: 0,
        longShotAllow: 0,
        compactPressMod: 0,
      };
    case 'ADIANTADA':
      return {
        lineShift: 54,
        maxZagOnBall: 536,
        maxZagOffBall: 498,
        throughBallBlock: -0.19,
        longShotAllow: -0.08,
        compactPressMod: 5.5,
      };
  }
}

function getPassingProfile(passing: PassingStyle) {
  switch (passing) {
    case 'CURTO':
      return {
        triangleMult: 1.48,
        forwardMult: 0.74,
        switchMult: 0.64,
        longPassProb: 0.08,
        passAccBonus: 6.5,
        leadPx: 11,
        arcBonus: 0,
      };
    case 'MISTO':
      return {
        triangleMult: 1.0,
        forwardMult: 1.0,
        switchMult: 1.0,
        longPassProb: 0.35,
        passAccBonus: 1.0,
        leadPx: 16,
        arcBonus: 3,
      };
    case 'LONGO':
      return {
        triangleMult: 0.52,
        forwardMult: 1.65,
        switchMult: 1.56,
        longPassProb: 0.88,
        passAccBonus: -5.5,
        leadPx: 26,
        arcBonus: 11,
      };
  }
}

function getAttackFocusProfile(focus: AttackFocus | undefined) {
  switch (focus || 'BALANCED') {
    case 'LEFT':
      return {
        id: 'LEFT' as AttackFocus,
        label: 'Ponta Esquerda',
        forwardMult: 1.05,
        crossMult: 1.32,
        switchMult: 1.18,
        carryMult: 1.14,
      };
    case 'RIGHT':
      return {
        id: 'RIGHT' as AttackFocus,
        label: 'Ponta Direita',
        forwardMult: 1.05,
        crossMult: 1.32,
        switchMult: 1.18,
        carryMult: 1.14,
      };
    case 'CENTER':
      return {
        id: 'CENTER' as AttackFocus,
        label: 'Pelo Centro',
        forwardMult: 1.12,
        crossMult: 0.55,
        switchMult: 0.7,
        carryMult: 1.1,
      };
    case 'COUNTER':
      return {
        id: 'COUNTER' as AttackFocus,
        label: 'Contra-Ataque Direto',
        forwardMult: 1.48,
        crossMult: 0.9,
        switchMult: 1.12,
        carryMult: 1.32,
      };
    default:
      return {
        id: 'BALANCED' as AttackFocus,
        label: 'Equilibrado',
        forwardMult: 1.0,
        crossMult: 1.0,
        switchMult: 1.0,
        carryMult: 1.0,
      };
  }
}

export function describeTeamTactics(tactics: TeamTactics): {
  formationSummary: string;
  playStyleSummary: string;
  focusLabel: string;
} {
  const form = FORMATION_PROFILES[tactics.formation];
  const style = PLAY_STYLES.find((s) => s.id === tactics.playStyle);
  const focus = getAttackFocusProfile(tactics.attackFocus);
  return {
    formationSummary: form?.summary ?? '',
    playStyleSummary: style?.summary ?? '',
    focusLabel: focus.label,
  };
}

export function createInitialTeamState(club: Club): LiveTeamState {
  const used = new Set<string>();
  const slotCount =
    FORMATIONS[club.tactics.formation]?.length ??
    (club.starterIds.length === 5 ? 5 : 11);
  const onPitchIds: (string | null)[] = new Array(slotCount).fill(null);

  // Fill valid unique starterIds first
  for (let idx = 0; idx < slotCount; idx++) {
    const id = club.starterIds[idx];
    if (id && !used.has(id) && club.players.some((p) => p.id === id)) {
      onPitchIds[idx] = id;
      used.add(id);
    }
  }

  // Ensure slot 0 is a GOL if any GOL exists in the club
  const slot0Player = onPitchIds[0]
    ? club.players.find((p) => p.id === onPitchIds[0])
    : undefined;
  if (!slot0Player || slot0Player.position !== 'GOL') {
    const bestGk = club.players
      .filter((p) => p.position === 'GOL')
      .sort((a, b) => b.ovr - a.ovr)[0];
    if (bestGk) {
      const prevSlotIdx = onPitchIds.indexOf(bestGk.id);
      if (prevSlotIdx > 0) {
        onPitchIds[prevSlotIdx] = onPitchIds[0];
      }
      if (onPitchIds[0] && onPitchIds[0] !== bestGk.id && prevSlotIdx <= 0) {
        used.delete(onPitchIds[0]!);
      }
      onPitchIds[0] = bestGk.id;
      used.add(bestGk.id);
    }
  }

  // Never leave a reserve GOL in an outfield slot (1..10) if an unused outfielder exists
  const unusedOutfielders = club.players
    .filter((p) => p.position !== 'GOL' && !used.has(p.id))
    .sort((a, b) => b.ovr - a.ovr);

  for (let idx = 1; idx < slotCount; idx++) {
    const curId = onPitchIds[idx];
    const curPlayer = curId ? club.players.find((p) => p.id === curId) : undefined;
    if (!curPlayer || (curPlayer.position === 'GOL' && unusedOutfielders.length > 0)) {
      const replacement = unusedOutfielders.shift() || club.players.find((p) => !used.has(p.id));
      if (replacement) {
        if (curId) used.delete(curId);
        onPitchIds[idx] = replacement.id;
        used.add(replacement.id);
      }
    }
  }

  // Also ensure slot 0 is filled if still null
  if (!onPitchIds[0]) {
    const fallback0 = club.players.find((p) => !used.has(p.id));
    if (fallback0) {
      onPitchIds[0] = fallback0.id;
      used.add(fallback0.id);
    }
  }

  const benchIds = club.benchIds.filter((id) => !used.has(id));
  const liveEnergy: Record<string, number> = {};
  club.players.forEach((p) => {
    liveEnergy[p.id] = Math.max(68, Math.min(100, p.energy || 95));
  });

  return {
    club,
    tactics: {
      ...club.tactics,
      attackFocus: club.tactics.attackFocus ?? 'BALANCED',
      setPieceMode: club.tactics.setPieceMode ?? 'NORMAL',
    },
    onPitchIds,
    benchIds,
    subsUsed: 0,
    liveEnergy,
    yellowCards: {},
    redCards: {},
    injuredIds: {},
    stats: {
      shots: 0,
      shotsOnTarget: 0,
      saves: 0,
      passesCompleted: 0,
      passesAttempted: 0,
      foulsCommitted: 0,
      offsides: 0,
      corners: 0,
      yellowCards: 0,
      redCards: 0,
      possessionTicks: 1,
    },
  };
}

export function createInitialMatchState(
  homeClub: Club,
  awayClub: Club,
  isKnockout: boolean
): TacticalMatchState {
  const home = createInitialTeamState(homeClub);
  const away = createInitialTeamState(awayClub);

  const kickoffCarrier =
    home.onPitchIds[home.onPitchIds.length - 1] ||
    home.onPitchIds[Math.floor(home.onPitchIds.length / 2)] ||
    home.onPitchIds[1] ||
    home.onPitchIds[0];

  const initial: TacticalMatchState = {
    minuteFloat: 0,
    phase: 'KICKOFF',
    possessionSide: 'HOME',
    carrierId: kickoffCarrier,
    lastAssisterId: null,
    triangleReturnId: null,
    controlSettleTicks: 0,
    lastDecisionKind: 'KICKOFF',
    throwInSideY: 'TOP',
    motionKind: 'KICKOFF',
    motionFromX: 500,
    motionFromY: 300,
    motionDurationSec: 0.95,
    duelDefenderId: null,
    dribbleChainCount: 0,
    postDribbleBoost: false,
    playerLivePos: {},
    ballX: 500,
    ballY: 300,
    targetBallX: 500,
    targetBallY: 300,
    ballArcHeight: 0,
    offsideLineHomeX: 255,
    offsideLineAwayX: 745,
    lastGoalSide: null,
    woodworkHitAt: null,
    homeGoals: 0,
    awayGoals: 0,
    home,
    away,
    events: [
      {
        minute: 1,
        type: 'KICKOFF',
        teamId: homeClub.id,
        description: `Apita o árbitro! ${homeClub.identity.shortName} e ${awayClub.identity.shortName} iniciam o confronto tático!`,
      },
    ],
    scorers: [],
    yellows: [],
    reds: [],
    injuries: [],
    isKnockout,
    shootout: {
      active: false,
      finished: false,
      turnSide: 'HOME',
      homeScore: 0,
      awayScore: 0,
      homeAttempts: [],
      awayAttempts: [],
      winnerSide: null,
    },
    lastActionLabel: 'Saída de bola no centro',
    aiLastCheckMinute: 0,
  };

  const pos = computeTargetPositions(initial);
  const livePos: Record<string, { x: number; y: number }> = {};
  pos.homePositions.forEach((p) => {
    if (p) livePos[p.player.id] = { x: p.x, y: p.y };
  });
  pos.awayPositions.forEach((p) => {
    if (p) livePos[p.player.id] = { x: p.x, y: p.y };
  });
  initial.playerLivePos = livePos;

  return initial;
}

export function getOnPitchPlayers(team: LiveTeamState): Player[] {
  return team.onPitchIds
    .map((id) => (id ? team.club.players.find((p) => p.id === id) : undefined))
    .filter((p): p is Player => Boolean(p));
}

function getGoalkeeper(team: LiveTeamState): Player {
  const gkId = team.onPitchIds[0];
  const gk = gkId ? team.club.players.find((p) => p.id === gkId) : undefined;
  return (
    gk ||
    getOnPitchPlayers(team).find((p) => p.position === 'GOL') ||
    team.club.players[0]
  );
}

function pickWeightedPlayer(
  players: Player[],
  weightFn: (p: Player) => number
): Player {
  const weights = players.map((p) => Math.max(0.1, weightFn(p)));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < players.length; i++) {
    r -= weights[i];
    if (r <= 0) return players[i];
  }
  return players[players.length - 1];
}

function getLiveCoord(
  state: TacticalMatchState,
  playerId: string,
  fallbackX: number,
  fallbackY: number
): { x: number; y: number } {
  return state.playerLivePos[playerId] || { x: fallbackX, y: fallbackY };
}

function findClosestFieldPlayer(
  state: TacticalMatchState,
  players: Player[],
  x: number,
  y: number
): { player: Player; dist: number; x: number; y: number } {
  const field = players.filter((p) => p.position !== 'GOL');
  const pool = field.length > 0 ? field : players;
  let best = pool[0];
  let bestDist = Infinity;
  let bestX = x;
  let bestY = y;

  for (const p of pool) {
    const pos = getLiveCoord(state, p.id, x, y);
    const d = Math.hypot(pos.x - x, pos.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
      bestX = pos.x;
      bestY = pos.y;
    }
  }
  return { player: best, dist: bestDist, x: bestX, y: bestY };
}

function findClosestToSegment(
  state: TacticalMatchState,
  players: Player[],
  ax: number,
  ay: number,
  bx: number,
  by: number
): { player: Player; dist: number; projX: number; projY: number } {
  const field = players.filter((p) => p.position !== 'GOL');
  const pool = field.length > 0 ? field : players;
  let best = pool[0];
  let bestDist = Infinity;
  let bestProjX = (ax + bx) / 2;
  let bestProjY = (ay + by) / 2;

  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = Math.max(1, dx * dx + dy * dy);

  for (const p of pool) {
    const pos = getLiveCoord(state, p.id, bestProjX, bestProjY);
    const t = Math.max(0.18, Math.min(0.85, ((pos.x - ax) * dx + (pos.y - ay) * dy) / lenSq));
    const px = ax + dx * t;
    const py = ay + dy * t;
    const d = Math.hypot(pos.x - px, pos.y - py);
    if (d < bestDist) {
      bestDist = d;
      best = p;
      bestProjX = px;
      bestProjY = py;
    }
  }
  return { player: best, dist: bestDist, projX: bestProjX, projY: bestProjY };
}

function aimPassAtReceiver(
  state: TacticalMatchState,
  receiver: Player,
  fromX: number,
  fromY: number,
  isHomeAtk: boolean,
  forwardLead = 16,
  tempoMult = 1.0
): { x: number; y: number; durationSec: number } {
  const dir = isHomeAtk ? 1 : -1;
  const fallbackX = Math.max(95, Math.min(905, fromX + dir * 70));
  const rPos = getLiveCoord(state, receiver.id, fallbackX, fromY);

  // Only lead forward if it doesn't push center-backs past midfield or out of bounds
  const safeLead =
    receiver.position === 'ZAG' || receiver.position === 'GOL'
      ? 0
      : forwardLead;
  let tx = Math.max(70, Math.min(930, rPos.x + dir * safeLead));
  const ty = Math.max(54, Math.min(546, rPos.y));

  if (receiver.position === 'ZAG') {
    tx = isHomeAtk ? Math.min(tx, 495) : Math.max(tx, 505);
  }

  const ballDist = Math.hypot(tx - fromX, ty - fromY);
  const receiverTravel = Math.hypot(tx - rPos.x, ty - rPos.y);
  const baseDur = Math.max(ballDist / 345, receiverTravel / 165);
  const durationSec = Math.max(
    0.3,
    Math.min(0.95, baseDur * tempoMult)
  );

  return { x: tx, y: ty, durationSec };
}

function getSlotCoordinates(
  team: LiveTeamState,
  player: Player,
  slotIndex: number,
  isHome: boolean,
  hasBall: boolean,
  ballX: number,
  ballY: number,
  phase: MatchPhase,
  minuteFloat: number,
  triangleReturnId: string | null,
  throwInSideY: 'TOP' | 'BOTTOM',
  duelDefenderId: string | null,
  motionKind: MotionKind,
  playerLivePos?: Record<string, { x: number; y: number }>
): { x: number; y: number } {
  const formationId = team.tactics.formation;
  const slots = FORMATIONS[formationId];
  const slot = slots[slotIndex] || slots[0];
  const role = slot.label;
  const isGk = slotIndex === 0;

  const styleP = getPlayStyleProfile(team.tactics.playStyle);
  const mentP = getMentalityProfile(team.tactics.mentality);
  const pressP = getPressureProfile(team.tactics.pressure);
  const lineP = getDefensiveLineProfile(team.tactics.defensiveLine);
  const focus = team.tactics.attackFocus || 'BALANCED';
  const oppPlan = team.tactics.opponentPlan;

  if (isGk) {
    const gkX = isHome ? 46 : 954;
    const stepOut =
      hasBall || team.tactics.defensiveLine === 'ADIANTADA'
        ? isHome
          ? 24
          : -24
        : 0;
    const gkY = Math.max(235, Math.min(365, 300 + (ballY - 300) * 0.36));
    return { x: gkX + stepOut, y: gkY };
  }

  // Closest challenging or intercepting defender steps physically onto the ball/clash
  if (!hasBall && duelDefenderId === player.id) {
    const defPers = getPlayerPersonality(player);
    if (motionKind === 'TACKLE_CLASH' || motionKind === 'INTERCEPT_CUT') {
      return {
        x: Math.max(45, Math.min(955, ballX + (isHome ? -10 : 10))),
        y: Math.max(38, Math.min(562, ballY)),
      };
    }
    const xerifeTighten = defPers.id === 'XERIFE' ? -7 : 0;
    const approachGap = Math.max(
      16,
      Math.min(
        64,
        pressP.approachGap -
          (team.tactics.playStyle === 'PRESSAO_ALTA' ? 8 : 0) +
          xerifeTighten
      )
    );
    return {
      x: Math.max(45, Math.min(955, ballX + (isHome ? -approachGap : approachGap))),
      y: Math.max(38, Math.min(562, ballY + Math.sin(minuteFloat * 3 + slotIndex) * 8)),
    };
  }

  const depth = (100 - slot.y) / 100;
  let baseX = isHome ? 90 + depth * 560 : 910 - depth * 560;
  let baseY = isHome
    ? (slot.x / 100) * 510 + 45
    : ((100 - slot.x) / 100) * 510 + 45;

  const dir = isHome ? 1 : -1;

  const possessionShift = hasBall
    ? 44 + styleP.onBallPush
    : -38 + styleP.offBallPush;
  const pressureShift = !hasBall ? pressP.pressShift : 0;
  const transitionSurge =
    hasBall &&
    phase === 'TRANSITION' &&
    (team.tactics.playStyle === 'CONTRA_ATAQUE_RAPIDO' ||
      team.tactics.playStyle === 'TRANSICAO_RAPIDA' ||
      focus === 'COUNTER')
      ? 42
      : 0;

  const ballPull = (ballX - 500) * 0.32;
  const offsideLinePush = !hasBall && oppPlan?.offsideTrap ? 14 : 0;
  baseX +=
    dir *
      (lineP.lineShift +
        offsideLinePush +
        mentP.shift +
        possessionShift +
        pressureShift +
        transitionSurge) +
    ballPull;

  // FORMATION + POSITIONAL ROLE CHOREOGRAPHY
  const isLeftSlot = slot.x < 45;
  const isRightSlot = slot.x > 55;

  if (role === 'PE' || role === 'PD') {
    const isLeftWing = role === 'PE';
    const wingY = isHome ? (isLeftWing ? 80 : 520) : isLeftWing ? 520 : 80;
    const isFlatMidFormation = formationId === '4-4-2 Clássico' || formationId === '4-1-4-1';
    const is433 = formationId === '4-3-3 Ofensivo';

    if (hasBall) {
      const ballOnMySide = Math.abs(ballY - wingY) < 190;
      const forwardPush =
        (is433 ? 82 : isFlatMidFormation ? 56 : 68) +
        (focus === 'COUNTER' ? 24 : 0) +
        (team.tactics.playStyle === 'ALAS_OFENSIVOS' ? 24 : 0);
      baseX += dir * (ballOnMySide ? forwardPush : forwardPush * 0.72);
      if (focus === 'CENTER') {
        baseY = wingY * 0.54 + 300 * 0.46;
      } else {
        baseY = ballOnMySide ? wingY : wingY * 0.72 + 300 * 0.28;
      }
    } else {
      if (isFlatMidFormation) baseX -= dir * 24;
      baseY = wingY * 0.74 + 300 * 0.26;
      if (focus === 'COUNTER') baseX += dir * 28;
    }
  } else if (role === 'LE' || role === 'LD') {
    const isLeftBack = role === 'LE';
    const fbY = isHome ? (isLeftBack ? 94 : 506) : isLeftBack ? 506 : 94;
    const is352Wingback = formationId === '3-5-2';
    const is532Cautious = formationId === '5-3-2';

    baseY = hasBall ? fbY : fbY * 0.8 + 300 * 0.2;

    if (is352Wingback) {
      // 3-5-2 wing-backs play high as true wing-mids when attacking
      baseX += dir * (hasBall ? 82 : -10);
      baseY = isHome ? (isLeftBack ? 68 : 532) : isLeftBack ? 532 : 68;
    } else if (is532Cautious) {
      // 5-3-2 wing-backs guard flanks cautiously & protect box
      baseX += dir * (hasBall ? 18 : -26);
    }

    if (
      hasBall &&
      (team.tactics.playStyle === 'ALAS_OFENSIVOS' ||
        (focus === 'LEFT' && isLeftBack) ||
        (focus === 'RIGHT' && !isLeftBack))
    ) {
      baseX += dir * (is532Cautious ? 42 : 76);
    }
  } else if (role === 'VOL' || role === 'MC' || role === 'MEI') {
    const ballShiftY = (ballY - 300) * 0.22;
    const isDoublePivot = formationId === '4-2-3-1' && (slotIndex === 5 || slotIndex === 6);
    const isSingleAnchor = formationId === '4-1-4-1' && role === 'VOL';
    const isLateRunnerMid = formationId === '4-1-4-1' && (role === 'MC' || role === 'MEI');

    if (role === 'VOL' || isDoublePivot) {
      const pivotSpread = isDoublePivot ? (isLeftSlot ? -52 : 52) : 0;
      baseY = Math.max(
        185,
        Math.min(415, 300 + pivotSpread + (baseY - 300) * 0.35 + ballShiftY * 0.55)
      );
      if (hasBall) baseX -= dir * (isSingleAnchor ? 32 : 22);
      else if (isSingleAnchor) baseX -= dir * 16;
    } else if (role === 'MC') {
      const centerPinch = focus === 'CENTER' ? 0.45 : 0.65;
      baseY = Math.max(175, Math.min(425, 300 + (baseY - 300) * centerPinch + ballShiftY));
      if (hasBall) {
        const supportWeight =
          team.tactics.playStyle === 'TIKI_TAKA'
            ? 0.34
            : team.tactics.playStyle === 'POSSE_DE_BOLA'
            ? 0.26
            : 0.18;
        baseX = baseX * (1 - supportWeight) + ballX * supportWeight;
        baseY = baseY * (1 - supportWeight) + ballY * supportWeight;
        if (isLateRunnerMid && atkHalf(isHome, ballX) > 55) {
          baseX += dir * 48;
        }
      }
    } else {
      const centerPinch = focus === 'CENTER' ? 0.36 : 0.55;
      baseY = Math.max(185, Math.min(415, 300 + (baseY - 300) * centerPinch + ballShiftY));
      const ballInWideFinalThird =
        hasBall &&
        (isHome ? ballX > 660 : ballX < 340) &&
        (ballY < 175 || ballY > 425);
      if (ballInWideFinalThird || (hasBall && isLateRunnerMid && atkHalf(isHome, ballX) > 60)) {
        baseX += dir * 64;
        baseY = 270 + ((slotIndex % 3) - 1) * 32;
      }
    }
  } else if (role === 'ATA') {
    const isTwinStriker =
      formationId === '4-4-2 Clássico' ||
      formationId === '3-5-2' ||
      formationId === '5-3-2' ||
      formationId === '2-2 (4+1)' ||
      formationId === '1-1-2 (4+1)';
    const twinOffset = isTwinStriker ? (isLeftSlot ? -56 : isRightSlot ? 56 : 0) : 0;
    baseY = Math.max(
      195,
      Math.min(405, 300 + twinOffset + (ballY - 300) * 0.2)
    );
    if (hasBall) {
      baseX += dir * (44 + (focus === 'COUNTER' ? 28 : 0));
    } else if (
      focus === 'COUNTER' ||
      team.tactics.playStyle === 'CONTRA_ATAQUE_RAPIDO'
    ) {
      baseX += dir * 36;
    }
  } else if (role === 'ZAG') {
    const spread = formationId === '3-5-2' || formationId === '5-3-2' ? 0.68 : 0.5;
    baseY = Math.max(185, Math.min(415, 300 + (baseY - 300) * spread + (ballY - 300) * 0.14));
  }

  // Strict positional discipline during open play: defenders stay behind attacking zone!
  if (phase !== 'SET_PIECE_CORNER') {
    if (role === 'ZAG') {
      const maxZagAdvance =
        (hasBall ? lineP.maxZagOnBall : lineP.maxZagOffBall) + styleP.zagPushBonus;
      baseX = isHome ? Math.min(maxZagAdvance, baseX) : Math.max(1000 - maxZagAdvance, baseX);
    } else if (role === 'VOL' || (formationId === '4-2-3-1' && slotIndex === 6)) {
      const maxVolAdvance =
        team.tactics.playStyle === 'TUDO_OU_NADA' ? 740 : 685;
      baseX = isHome ? Math.min(maxVolAdvance, baseX) : Math.max(1000 - maxVolAdvance, baseX);
    } else if (role === 'LE' || role === 'LD') {
      const cap =
        formationId === '5-3-2'
          ? 700
          : formationId === '3-5-2'
          ? 855
          : 805;
      baseX = isHome ? Math.min(cap, baseX) : Math.max(1000 - cap, baseX);
    }
  }

  // Give-and-go ("tabela") forward sprint run by passer (never by ZAG/GOL)
  if (hasBall && triangleReturnId === player.id && role !== 'ZAG' && role !== 'GOL') {
    baseX += dir * (team.tactics.playStyle === 'TIKI_TAKA' ? 86 : 74);
    baseY = baseY * 0.68 + 300 * 0.32;
  }

  if (hasBall && focus === 'LEFT') {
    baseY += isHome ? -28 : 28;
  } else if (hasBall && focus === 'RIGHT') {
    baseY += isHome ? 28 : -28;
  } else if (hasBall && focus === 'CENTER') {
    baseY = baseY * 0.8 + 300 * 0.2;
  }

  // Defending opponent plan: channel lock & persistent man-marking shadow
  const isOpenPlayPhase =
    phase !== 'SET_PIECE_CORNER' &&
    phase !== 'SET_PIECE_THROWIN' &&
    phase !== 'PENALTY_KICK' &&
    phase !== 'GOAL_SCORED' &&
    phase !== 'KICKOFF' &&
    phase !== 'OFFSIDE';

  if (!hasBall && isOpenPlayPhase && oppPlan) {
    if (oppPlan.lockChannel === 'LEFT') {
      baseY += isHome ? -22 : 22;
    } else if (oppPlan.lockChannel === 'RIGHT') {
      baseY += isHome ? 22 : -22;
    } else if (oppPlan.lockChannel === 'CENTER') {
      baseY = baseY * 0.78 + 300 * 0.22;
    }

    const markRule = oppPlan.manMarks?.find((m) => m.markerPlayerId === player.id);
    const targetLive = markRule ? playerLivePos?.[markRule.targetPlayerId] : undefined;
    if (markRule && targetLive) {
      const shadowX = targetLive.x + (isHome ? -18 : 18);
      const shadowY = targetLive.y + ((slotIndex % 2 === 0 ? -1 : 1) * 7);
      const blend = markRule.intensity === 'HARD_TACKLE' ? 0.8 : 0.68;
      baseX = baseX * (1 - blend) + shadowX * blend;
      baseY = baseY * (1 - blend) + shadowY * blend;
      if (role === 'ZAG') {
        const capX = lineP.maxZagOffBall + styleP.zagPushBonus + (oppPlan.offsideTrap ? 18 : 12);
        baseX = isHome ? Math.min(capX, baseX) : Math.max(1000 - capX, baseX);
      }
    }
  }

  // Organic living movement without grid stiffness
  const driftPhase = minuteFloat * 1.15 + slotIndex * 2.17 + (isHome ? 0 : 1.3);
  baseX += Math.sin(driftPhase) * 10;
  baseY += Math.cos(driftPhase * 0.85) * 8;

  // Set piece spatial choreography
  if (phase === 'SET_PIECE_CORNER') {
    const cornerAtRight = ballX > 500;
    const boxX = cornerAtRight ? 885 : 115;
    if (hasBall) {
      if (role === 'ZAG' || role === 'ATA') {
        baseX = boxX + (cornerAtRight ? -24 : 24) + Math.sin(slotIndex * 2.4) * 26;
        baseY = 255 + (slotIndex % 4) * 30;
      } else if (role === 'MEI' || role === 'MC') {
        baseX = cornerAtRight ? 765 : 235;
        baseY = 235 + (slotIndex % 3) * 65;
      } else if (role === 'PE' || role === 'PD') {
        baseX = cornerAtRight ? 920 : 80;
        baseY = team.tactics.setPieceMode === 'SHORT' ? (ballY < 300 ? 95 : 505) : 345;
      }
    } else {
      baseX = cornerAtRight ? 915 : 85;
      baseY = 230 + (slotIndex % 5) * 36;
    }
  } else if (phase === 'SET_PIECE_THROWIN') {
    const touchY = throwInSideY === 'TOP' ? 54 : 546;
    const distFromBall = Math.abs(baseX - ballX);
    if (distFromBall < 240 && role !== 'ZAG') {
      baseX = ballX + (slotIndex % 2 === 0 ? 48 : -44) * dir;
      baseY =
        touchY +
        (throwInSideY === 'TOP'
          ? 42 + (slotIndex % 3) * 26
          : -42 - (slotIndex % 3) * 26);
    }
  } else if (phase === 'CROSS_IN_BOX') {
    const crossAtRight = ballX > 500;
    if (hasBall && (role === 'ATA' || role === 'MEI' || role === 'PE' || role === 'PD')) {
      baseX = crossAtRight ? 892 : 108;
      baseY = 240 + (slotIndex % 4) * 40;
    }
  } else if (phase === 'PENALTY_KICK') {
    const penBoxEdgeX = ballX > 500 ? 775 : 225;
    baseX = penBoxEdgeX + (isHome ? -22 : 22);
    baseY = 190 + (slotIndex % 5) * 55;
  } else if (phase === 'OFFSIDE') {
    // Attacking team drops back onside; defending team shifts into build-up spacing around the free-kick
    if (!hasBall) {
      baseX = isHome ? Math.min(ballX - 18, baseX) : Math.max(ballX + 18, baseX);
    } else {
      baseX = isHome ? Math.min(ballX + 60, baseX) : Math.max(ballX - 60, baseX);
    }
    baseX = Math.max(85, Math.min(915, baseX));
  } else if (phase === 'GOAL_SCORED') {
    const scoringSideIsRightGoal = ballX > 500;
    const isScoringTeam =
      (scoringSideIsRightGoal && isHome) || (!scoringSideIsRightGoal && !isHome);
    if (isScoringTeam) {
      // Scoring team's forward/mids gather near attacking third to celebrate
      if (role === 'ATA' || role === 'PE' || role === 'PD' || role === 'MEI') {
        const celX = scoringSideIsRightGoal ? 852 : 148;
        const celY = 278 + ((slotIndex % 4) - 1.5) * 24;
        baseX = celX + Math.sin(slotIndex * 1.9) * 20;
        baseY = celY;
      } else {
        baseX = isHome ? Math.min(485, baseX) : Math.max(515, baseX);
      }
    } else {
      // Conceding team immediately returns to their own half ("cada um pro seu canto")
      baseX = isHome ? Math.min(462, baseX) : Math.max(538, baseX);
      const distCenter = Math.hypot(baseX - 500, baseY - 300);
      if (distCenter < 84) {
        baseX = isHome ? 412 : 588;
      }
    }
  } else if (phase === 'KICKOFF') {
    // Strict own-half kickoff formation
    baseX = isHome ? Math.min(468, baseX) : Math.max(532, baseX);
    // One supporting attacker/midfielder stands near the center circle ready for the kickoff tap
    const teamCount = team.onPitchIds.filter(Boolean).length;
    if (hasBall && slotIndex === Math.max(1, teamCount - 2)) {
      baseX = isHome ? 472 : 528;
      baseY = 336;
    } else if (!hasBall) {
      // Defending team must stay completely outside the center circle (r >= 84)
      const dx = baseX - 500;
      const dy = baseY - 300;
      const distCenter = Math.hypot(dx, dy);
      if (distCenter < 86) {
        const pushOut = 88 / Math.max(1, distCenter);
        baseX = 500 + (dx === 0 ? (isHome ? -88 : 88) : dx * pushOut);
        baseY = 300 + dy * pushOut;
        baseX = isHome ? Math.min(465, baseX) : Math.max(535, baseX);
      }
    }
  }

  return {
    x: Math.max(45, Math.min(955, baseX)),
    y: Math.max(38, Math.min(562, baseY)),
  };
}

function atkHalf(isHome: boolean, ballX: number): number {
  return isHome ? ballX / 10 : (1000 - ballX) / 10;
}

function isInsideDefendingPenaltyBox(isHomeAtk: boolean, x: number, y: number): boolean {
  const inBoxY = y >= 166 && y <= 434;
  if (!inBoxY) return false;
  return isHomeAtk ? x >= 822 : x <= 178;
}

function getPenaltySpot(isHomeAtk: boolean): { x: number; y: number } {
  return { x: isHomeAtk ? 864 : 136, y: 300 };
}

function checkOffsideOnPass(
  state: TacticalMatchState,
  defPlayers: Player[],
  passer: Player,
  receiver: Player,
  fromX: number,
  aimX: number,
  isHomeAtk: boolean,
  defTeam: LiveTeamState
): { offside: boolean; deepestDef: Player; spotX: number } {
  const outfieldDefs = defPlayers.filter((p) => p.position !== 'GOL');
  const pool = outfieldDefs.length > 0 ? outfieldDefs : defPlayers;

  let deepestDef = pool[0];
  let deepestDefX = isHomeAtk ? -Infinity : Infinity;
  for (const d of pool) {
    const dPos = getLiveCoord(state, d.id, isHomeAtk ? 760 : 240, 300);
    if (isHomeAtk ? dPos.x > deepestDefX : dPos.x < deepestDefX) {
      deepestDefX = dPos.x;
      deepestDef = d;
    }
  }

  // Must be forward pass into opponent's half (past midfield line 500) and not from ZAG/GOL
  const inOppHalf = isHomeAtk ? aimX > 515 : aimX < 485;
  const isForwardPass = isHomeAtk ? aimX > fromX + 16 : aimX < fromX - 16;
  if (!inOppHalf || !isForwardPass || receiver.position === 'ZAG' || receiver.position === 'GOL') {
    return { offside: false, deepestDef, spotX: aimX };
  }

  const rPos = getLiveCoord(state, receiver.id, aimX, 300);
  const clearlyPastLine = isHomeAtk ? rPos.x > deepestDefX + 4 : rPos.x < deepestDefX - 4;
  const nearLastLine = isHomeAtk
    ? aimX >= Math.max(620, deepestDefX - 18) && rPos.x > fromX
    : aimX <= Math.min(380, deepestDefX + 18) && rPos.x < fromX;

  const baseTrapChance =
    defTeam.tactics.defensiveLine === 'ADIANTADA'
      ? 0.085
      : defTeam.tactics.defensiveLine === 'EQUILIBRADA'
      ? 0.032
      : 0.012;
  const trapChance = baseTrapChance + (defTeam.tactics.opponentPlan?.offsideTrap ? 0.07 : 0);

  const offside =
    (clearlyPastLine && Math.random() < 0.72) ||
    (nearLastLine && Math.random() < trapChance);

  return {
    offside,
    deepestDef,
    spotX: Math.max(95, Math.min(905, isHomeAtk ? Math.max(rPos.x, aimX) : Math.min(rPos.x, aimX))),
  };
}

export function computeTargetPositions(
  state: TacticalMatchState
): {
  homePositions: ({ x: number; y: number; player: Player; slotIdx: number } | null)[];
  awayPositions: ({ x: number; y: number; player: Player; slotIdx: number } | null)[];
} {
  const buildFor = (team: LiveTeamState, isHome: boolean) => {
    const hasBall =
      (isHome && state.possessionSide === 'HOME') ||
      (!isHome && state.possessionSide === 'AWAY');

    return team.onPitchIds.map((pid, idx) => {
      if (!pid) return null;
      const player = team.club.players.find((p) => p.id === pid);
      if (!player) return null;

      if (state.carrierId === pid) {
        // On GOAL_SCORED, keep scorer celebrating near box instead of snapping inside goal net
        if (state.phase === 'GOAL_SCORED') {
          const celX = isHome ? 882 : 118;
          const celY = Math.max(190, Math.min(410, state.targetBallY + (idx % 2 === 0 ? -18 : 18)));
          return { x: celX, y: celY, player, slotIdx: idx };
        }
        // On OFFSIDE, taker visibly jogs straight to the ball spot to pick up and set it
        if (state.phase === 'OFFSIDE') {
          return {
            x: Math.max(48, Math.min(952, state.targetBallX + (isHome ? -10 : 10))),
            y: Math.max(42, Math.min(558, state.targetBallY)),
            player,
            slotIdx: idx,
          };
        }
        // On KICKOFF, taker stands right at the center spot (500, 300)
        if (state.phase === 'KICKOFF') {
          return {
            x: 500 + (isHome ? -14 : 14),
            y: 300,
            player,
            slotIdx: idx,
          };
        }
        const ctrlOffset = state.controlSettleTicks > 0 ? 6 : 12;
        return {
          x: Math.max(40, Math.min(960, state.targetBallX + (isHome ? -ctrlOffset : ctrlOffset))),
          y: Math.max(36, Math.min(564, state.targetBallY)),
          player,
          slotIdx: idx,
        };
      }

      const coords = getSlotCoordinates(
        team,
        player,
        idx,
        isHome,
        hasBall,
        state.targetBallX,
        state.targetBallY,
        state.phase,
        state.minuteFloat,
        state.triangleReturnId,
        state.throwInSideY,
        state.duelDefenderId,
        state.motionKind,
        state.playerLivePos
      );
      return { ...coords, player, slotIdx: idx };
    });
  };

  return {
    homePositions: buildFor(state.home, true),
    awayPositions: buildFor(state.away, false),
  };
}

export function performTacticalSubstitution(
  team: LiveTeamState,
  outIndex: number,
  inPlayerId: string,
  minute: number
): { team: LiveTeamState; event: MatchEvent | null } {
  if (team.subsUsed >= 5) return { team, event: null };
  const outId = team.onPitchIds[outIndex];
  if (!outId || !team.benchIds.includes(inPlayerId)) return { team, event: null };

  const outPlayer = team.club.players.find((p) => p.id === outId);
  const inPlayer = team.club.players.find((p) => p.id === inPlayerId);
  if (!outPlayer || !inPlayer) return { team, event: null };
  if (outIndex > 0 && inPlayer.position === 'GOL') return { team, event: null };

  const slots = FORMATIONS[team.tactics.formation];
  const slot = slots?.[outIndex];
  if (slot && !canPlayerPlaySlot(inPlayer, slot, outIndex)) {
    return { team, event: null };
  }

  const nextPitch = [...team.onPitchIds];
  nextPitch[outIndex] = inPlayerId;

  const nextBench = team.benchIds.filter((id) => id !== inPlayerId);

  return {
    team: {
      ...team,
      onPitchIds: nextPitch,
      benchIds: nextBench,
      subsUsed: team.subsUsed + 1,
    },
    event: {
      minute,
      type: 'SUBSTITUTION',
      teamId: team.club.id,
      playerName: inPlayer.shortName,
      description: `Substituição (${team.club.identity.sigla}): entra ${inPlayer.shortName} no lugar de ${outPlayer.shortName}.`,
    },
  };
}

function evaluateAiManager(
  team: LiveTeamState,
  isHome: boolean,
  ownGoals: number,
  oppGoals: number,
  minute: number,
  events: MatchEvent[]
): LiveTeamState {
  if (team.club.isUser) return team;

  let next = { ...team, tactics: { ...team.tactics } };
  const diff = ownGoals - oppGoals;
  let decision: string | undefined;

  const isSmallSided = next.onPitchIds.length === 5;

  if (diff < 0 && minute >= 58 && next.tactics.mentality !== 'ULTRAOFENSIVO') {
    next.tactics.mentality = minute >= 76 ? 'ULTRAOFENSIVO' : 'OFENSIVO';
    next.tactics.pressure = 'ALTA';
    next.tactics.defensiveLine = 'ADIANTADA';
    next.tactics.playStyle = minute >= 76 ? 'TUDO_OU_NADA' : 'PRESSAO_ALTA';
    next.tactics.passingStyle = minute >= 76 ? 'LONGO' : 'MISTO';
    const atkForm: FormationId = isSmallSided ? '1-1-2 (4+1)' : '4-3-3 Ofensivo';
    if (minute >= 76 && next.tactics.formation !== atkForm) {
      next.tactics.formation = atkForm;
    }
    decision = `Adversário adiantou tudo (${next.tactics.formation} · ${next.tactics.mentality}) buscando o empate!`;
  } else if (diff > 0 && minute >= 66 && (!isHome || diff === 1)) {
    if (next.tactics.mentality !== 'RETRANCA' && next.tactics.mentality !== 'DEFENSIVO') {
      next.tactics.mentality = minute >= 78 ? 'RETRANCA' : 'DEFENSIVO';
      next.tactics.pressure = 'BAIXA';
      next.tactics.defensiveLine = 'RECUADA';
      next.tactics.passingStyle = 'CURTO';
      next.tactics.playStyle = minute >= 78 ? 'LINHA_BAIXA' : 'CONTRA_ATAQUE_RAPIDO';
      next.tactics.attackFocus = 'COUNTER';
      const defForm: FormationId = isSmallSided ? '3-1 (4+1)' : '5-3-2';
      if (minute >= 78 && next.tactics.formation !== defForm) {
        next.tactics.formation = defForm;
      }
      decision = `Adversário fechou a casinha (${next.tactics.formation} · ${next.tactics.mentality}) para segurar o resultado!`;
    }
  } else if (diff === 0 && minute >= 70 && isHome && next.tactics.mentality === 'EQUILIBRADO') {
    next.tactics.mentality = 'OFENSIVO';
    next.tactics.attackFocus = Math.random() < 0.5 ? 'LEFT' : 'RIGHT';
    next.tactics.playStyle = 'ALAS_OFENSIVOS';
    decision = `Mandante passou a explorar os lados (${next.tactics.attackFocus === 'LEFT' ? 'Ponta Esquerda' : 'Ponta Direita'}).`;
  }

  if (next.subsUsed < 5 && next.benchIds.length > 0 && minute >= 50) {
    let subSlotIdx = -1;
    let lowestScore = 999;

    next.onPitchIds.forEach((pid, idx) => {
      if (!pid || idx === 0) return;
      const energy = next.liveEnergy[pid] ?? 80;
      const hasYellow = (next.yellowCards[pid] ?? 0) > 0;
      const score = energy - (hasYellow ? 22 : 0);
      if (score < 58 && score < lowestScore) {
        lowestScore = score;
        subSlotIdx = idx;
      }
    });

    if (subSlotIdx !== -1) {
      const targetSlot = FORMATIONS[next.tactics.formation]?.[subSlotIdx];
      const benchPlayers = next.benchIds
        .map((id) => next.club.players.find((p) => p.id === id))
        .filter((p): p is Player => Boolean(p))
        .filter((p) =>
          targetSlot ? canPlayerPlaySlot(p, targetSlot, subSlotIdx) : p.position !== 'GOL'
        )
        .sort((a, b) => b.ovr - a.ovr);
      const pick = benchPlayers[0];
      if (pick) {
        const subResult = performTacticalSubstitution(next, subSlotIdx, pick.id, minute);
        next = subResult.team;
        if (subResult.event) {
          events.unshift(subResult.event);
        }
      }
    }
  }

  if (decision) {
    next.lastAiDecision = decision;
  }
  return next;
}

export function stepTacticalMatchTick(
  prev: TacticalMatchState,
  minutesDelta: number,
  syncLivePos = true
): TacticalMatchState {
  if (prev.phase === 'FULLTIME' || prev.phase === 'PENALTY_SHOOTOUT') {
    return prev;
  }

  const nextMinuteFloat = Math.min(90, prev.minuteFloat + minutesDelta);
  const minute = Math.max(1, Math.floor(nextMinuteFloat));

  const newEvents = [...prev.events];
  const newScorers = [...prev.scorers];
  const newYellows = [...prev.yellows];
  const newReds = [...prev.reds];
  const newInjuries = [...prev.injuries];

  let home = {
    ...prev.home,
    liveEnergy: { ...prev.home.liveEnergy },
    yellowCards: { ...prev.home.yellowCards },
    redCards: { ...prev.home.redCards },
    injuredIds: { ...prev.home.injuredIds },
    stats: { ...prev.home.stats },
  };
  let away = {
    ...prev.away,
    liveEnergy: { ...prev.away.liveEnergy },
    yellowCards: { ...prev.away.yellowCards },
    redCards: { ...prev.away.redCards },
    injuredIds: { ...prev.away.injuredIds },
    stats: { ...prev.away.stats },
  };

  // Proportional fatigue drain scaled cleanly by minutesDelta + full tactical loadout
  const drainScale = Math.max(0.25, minutesDelta / 0.45);
  const drainTeamEnergy = (team: LiveTeamState, isDefending: boolean) => {
    const styleP = getPlayStyleProfile(team.tactics.playStyle);
    const formP = FORMATION_PROFILES[team.tactics.formation];
    const pressP = getPressureProfile(team.tactics.pressure);
    const mentP = getMentalityProfile(team.tactics.mentality);

    const styleDrain = styleP.staminaCost;
    const formDrain = formP?.staminaMult ?? 1.0;
    const pressureDrain = isDefending ? pressP.staminaMult : 1 + (pressP.staminaMult - 1) * 0.45;
    const mentDrain = mentP.staminaMult;

    const missingPlayers = team.onPitchIds.filter((id) => id === null).length;
    const redCardDrain = 1 + missingPlayers * 0.14;

    const oppPlan = team.tactics.opponentPlan;
    const tackleDrain =
      oppPlan?.tackleIntensity === 'HARD'
        ? 1.07
        : oppPlan?.tackleIntensity === 'CAUTIOUS'
        ? 0.94
        : 1.0;

    team.onPitchIds.forEach((pid, idx) => {
      if (!pid || idx === 0) return;
      const player = team.club.players.find((p) => p.id === pid);
      if (!player) return;
      const isManMarker = oppPlan?.manMarks?.some((m) => m.markerPlayerId === pid);
      const markerDrain = isManMarker ? 1.09 : 1.0;
      const fisResistance = 0.65 + (100 - player.stats.fis) * 0.008;
      const drop =
        0.35 *
        drainScale *
        styleDrain *
        formDrain *
        pressureDrain *
        mentDrain *
        tackleDrain *
        markerDrain *
        redCardDrain *
        fisResistance;
      team.liveEnergy[pid] = Math.max(20, (team.liveEnergy[pid] ?? 95) - drop);
    });
  };

  drainTeamEnergy(home, prev.possessionSide === 'AWAY');
  drainTeamEnergy(away, prev.possessionSide === 'HOME');

  if (nextMinuteFloat >= 90) {
    newEvents.unshift({
      minute: 90,
      type: 'FULLTIME',
      teamId: home.club.id,
      description: `Fim dos 90 minutos! ${home.club.identity.shortName} ${prev.homeGoals} x ${prev.awayGoals} ${away.club.identity.shortName}.`,
    });

    if (prev.isKnockout && prev.homeGoals === prev.awayGoals) {
      newEvents.unshift({
        minute: 90,
        type: 'SHOOTOUT',
        teamId: home.club.id,
        description: 'Empate no mata-mata! A vaga será decidida na Disputa de Pênaltis!',
      });
      return {
        ...prev,
        minuteFloat: 90,
        phase: 'PENALTY_SHOOTOUT',
        motionKind: 'SET_PIECE',
        motionDurationSec: 0.9,
        home,
        away,
        events: newEvents,
        lastActionLabel: 'Disputa de Pênaltis',
        shootout: {
          ...prev.shootout,
          active: true,
          turnSide: 'HOME',
        },
      };
    }

    return {
      ...prev,
      minuteFloat: 90,
      phase: 'FULLTIME',
      motionKind: 'SET_PIECE',
      motionDurationSec: 0.5,
      home,
      away,
      events: newEvents,
      lastActionLabel: 'Partida Encerrada',
    };
  }

  let aiLastCheckMinute = prev.aiLastCheckMinute;
  if (minute - aiLastCheckMinute >= 10) {
    aiLastCheckMinute = minute;
    home = evaluateAiManager(home, true, prev.homeGoals, prev.awayGoals, minute, newEvents);
    away = evaluateAiManager(away, false, prev.awayGoals, prev.homeGoals, minute, newEvents);
  }

  let possessionSide = prev.possessionSide;
  const atkTeam = possessionSide === 'HOME' ? home : away;
  const defTeam = possessionSide === 'HOME' ? away : home;
  const isHomeAtk = possessionSide === 'HOME';

  if (isHomeAtk) home.stats.possessionTicks += 1;
  else away.stats.possessionTicks += 1;

  const atkPlayers = getOnPitchPlayers(atkTeam);
  const defPlayers = getOnPitchPlayers(defTeam);
  const defGk = getGoalkeeper(defTeam);

  const carrier =
    atkPlayers.find((p) => p.id === prev.carrierId) ||
    atkPlayers[Math.min(atkPlayers.length - 1, 6)] ||
    atkPlayers[0];

  const fromX = prev.targetBallX;
  const fromY = prev.targetBallY;

  let nextPhase: MatchPhase = prev.phase;
  let nextCarrierId: string | null = carrier?.id ?? null;
  let lastAssisterId = prev.lastAssisterId;
  let triangleReturnId = prev.triangleReturnId;
  let controlSettleTicks = prev.controlSettleTicks;
  let lastDecisionKind = prev.lastDecisionKind;
  let throwInSideY = prev.throwInSideY;
  let motionKind: MotionKind = 'PASS_FLIGHT';
  let motionDurationSec = 0.52;
  let duelDefenderId: string | null = prev.duelDefenderId;
  let dribbleChainCount = prev.dribbleChainCount;
  let postDribbleBoost = prev.postDribbleBoost;
  let targetBallX = prev.targetBallX;
  let targetBallY = prev.targetBallY;
  let ballArcHeight = 0;
  let homeGoals = prev.homeGoals;
  let awayGoals = prev.awayGoals;
  let lastActionLabel = prev.lastActionLabel;
  let lastGoalSide: 'HOME' | 'AWAY' | null =
    prev.phase === 'GOAL_SCORED' ? prev.lastGoalSide ?? null : null;
  let woodworkHitAt: TacticalMatchState['woodworkHitAt'] = null;

  const atkZone = isHomeAtk ? fromX / 10 : (1000 - fromX) / 10;
  const atkStyle = PLAY_STYLES.find((s) => s.id === atkTeam.tactics.playStyle);
  const defStyle = PLAY_STYLES.find((s) => s.id === defTeam.tactics.playStyle);

  const atkStyleP = getPlayStyleProfile(atkTeam.tactics.playStyle);
  const defStyleP = getPlayStyleProfile(defTeam.tactics.playStyle);
  const atkFormP = FORMATION_PROFILES[atkTeam.tactics.formation];
  const defFormP = FORMATION_PROFILES[defTeam.tactics.formation];
  const atkMentP = getMentalityProfile(atkTeam.tactics.mentality);
  const defMentP = getMentalityProfile(defTeam.tactics.mentality);
  const defPressP = getPressureProfile(defTeam.tactics.pressure);
  const defLineP = getDefensiveLineProfile(defTeam.tactics.defensiveLine);
  const atkPassP = getPassingProfile(atkTeam.tactics.passingStyle);
  const atkFocusP = getAttackFocusProfile(atkTeam.tactics.attackFocus);

  const liveMatchup = evaluateTacticalMatchup(
    atkTeam.tactics,
    defTeam.tactics,
    atkTeam.onPitchIds.length === 5 ? 5 : 11,
    atkTeam.club,
    defTeam.club
  );
  const atkChem = evaluateSquadChemistry(atkTeam.club);
  const defChem = evaluateSquadChemistry(defTeam.club);

  const defPlan = defTeam.tactics.opponentPlan;
  const atkPlan = atkTeam.tactics.opponentPlan;
  const carrierPlanRule =
    carrier && defPlan?.manMarks
      ? defPlan.manMarks.find(
          (m) => m.targetPlayerId === carrier.id && defTeam.onPitchIds.includes(m.markerPlayerId)
        )
      : undefined;
  const assignedMarkerPlayer = carrierPlanRule
    ? defPlayers.find((p) => p.id === carrierPlanRule.markerPlayerId)
    : undefined;
  const assignedMarkerDist = assignedMarkerPlayer
    ? Math.hypot(
        getLiveCoord(prev, assignedMarkerPlayer.id, fromX, fromY).x - fromX,
        getLiveCoord(prev, assignedMarkerPlayer.id, fromX, fromY).y - fromY
      )
    : Infinity;

  // Closest defender physically near the ball right now (man-marker steps in whenever close enough!)
  const closestDefInfo = findClosestFieldPlayer(prev, defPlayers, fromX, fromY);
  const useAssignedMarker = Boolean(assignedMarkerPlayer && assignedMarkerDist < 235);
  const closestDef = useAssignedMarker && assignedMarkerPlayer ? assignedMarkerPlayer : closestDefInfo.player;
  const effectiveDefDist = useAssignedMarker ? Math.min(closestDefInfo.dist, assignedMarkerDist * 0.85) : closestDefInfo.dist;
  duelDefenderId = closestDef.id;

  const isManMarked = Boolean(carrierPlanRule);
  const isTargetedHard = Boolean(
    carrier &&
      (carrierPlanRule?.intensity === 'HARD_TACKLE' ||
        defPlan?.hardTacklePlayerIds?.includes(carrier.id))
  );
  const defTackleMode = defPlan?.tackleIntensity || 'NORMAL';
  const defChannelLock = defPlan?.lockChannel || 'NONE';
  const isAtkLeftChannel = isHomeAtk ? fromY < 215 : fromY > 385;
  const isAtkRightChannel = isHomeAtk ? fromY > 385 : fromY < 215;
  const isAtkCenterChannel = fromY >= 200 && fromY <= 400;
  const inLockedChannel =
    (defChannelLock === 'LEFT' && isAtkLeftChannel) ||
    (defChannelLock === 'RIGHT' && isAtkRightChannel) ||
    (defChannelLock === 'CENTER' && isAtkCenterChannel);

  const pickTaker = (team: LiveTeamState, list: Player[]) => {
    const chosenId = team.tactics.setPieceTakerId;
    const chosen = chosenId ? list.find((p) => p.id === chosenId) : undefined;
    if (chosen) return chosen;
    return [...list].sort(
      (a, b) =>
        effStat(b, 'fin', team.liveEnergy[b.id] ?? 85, team.club.morale) +
        effStat(b, 'pas', team.liveEnergy[b.id] ?? 85, team.club.morale) -
        (effStat(a, 'fin', team.liveEnergy[a.id] ?? 85, team.club.morale) +
          effStat(a, 'pas', team.liveEnergy[a.id] ?? 85, team.club.morale))
    )[0];
  };

  // --- HANDLE SET PIECES & SPECIAL PHASES ---
  if (prev.phase === 'GOAL_SCORED') {
    possessionSide = prev.possessionSide === 'HOME' ? 'AWAY' : 'HOME';
    const restartTeam = possessionSide === 'HOME' ? home : away;
    const kickoffPlayer =
      restartTeam.onPitchIds[restartTeam.onPitchIds.length - 1] ||
      restartTeam.onPitchIds[Math.floor(restartTeam.onPitchIds.length / 2)] ||
      restartTeam.onPitchIds[1] ||
      restartTeam.onPitchIds[0];
    nextPhase = 'KICKOFF';
    nextCarrierId = kickoffPlayer;
    duelDefenderId = null;
    lastAssisterId = null;
    triangleReturnId = null;
    controlSettleTicks = 0;
    dribbleChainCount = 0;
    postDribbleBoost = false;
    targetBallX = 500;
    targetBallY = 300;
    ballArcHeight = 0;
    motionKind = 'KICKOFF';
    motionDurationSec = 1.45;
    lastGoalSide = null;
    lastActionLabel = `Times nos seus campos · Saída no meio para ${restartTeam.club.identity.shortName}`;
  } else if (prev.phase === 'KICKOFF' && carrier) {
    // Realistic center-circle kickoff tap to a supporting teammate in own half
    const ownHalfTargets = atkPlayers.filter(
      (p) => p.id !== carrier.id && p.position !== 'GOL'
    );
    const receiver = pickWeightedPlayer(
      ownHalfTargets.length > 0 ? ownHalfTargets : atkPlayers.filter((p) => p.id !== carrier.id),
      (p) => {
        if (['MC', 'MEI', 'VOL'].includes(p.position)) return p.stats.pas * 2.2;
        if (['LE', 'LD', 'ZAG'].includes(p.position)) return p.stats.pas * 1.1;
        return p.stats.pas * 0.9;
      }
    );
    const aim = aimPassAtReceiver(prev, receiver, 500, 300, isHomeAtk, -14, 0.95);
    atkTeam.stats.passesAttempted += 1;
    atkTeam.stats.passesCompleted += 1;
    nextPhase = 'BUILD_UP';
    nextCarrierId = receiver.id;
    lastAssisterId = carrier.id;
    triangleReturnId = carrier.position !== 'ZAG' ? carrier.id : null;
    controlSettleTicks = 1;
    duelDefenderId = null;
    targetBallX = Math.max(95, Math.min(905, isHomeAtk ? Math.min(478, aim.x) : Math.max(522, aim.x)));
    targetBallY = aim.y;
    ballArcHeight = 2;
    motionKind = 'PASS_FLIGHT';
    motionDurationSec = Math.max(0.36, aim.durationSec);
    lastActionLabel = `Saída de bola: ${carrier.shortName} toca para ${receiver.shortName} iniciar o jogo`;
  } else if (prev.phase === 'OFFSIDE') {
    const restartDef = atkTeam;
    const starter =
      restartDef.club.players.find((p) => p.id === prev.carrierId) ||
      atkPlayers.find((p) => p.position === 'ZAG') ||
      getGoalkeeper(restartDef);
    const passTargets = atkPlayers.filter((p) => p.id !== starter.id && p.position !== 'GOL');
    const receiver =
      passTargets.length > 0
        ? pickWeightedPlayer(passTargets, (p) =>
            ['VOL', 'MC', 'LE', 'LD', 'MEI'].includes(p.position)
              ? p.stats.pas * 2
              : p.stats.pas
          )
        : starter;
    const aim = aimPassAtReceiver(prev, receiver, fromX, fromY, isHomeAtk, 10, 0.95);
    atkTeam.stats.passesAttempted += 1;
    atkTeam.stats.passesCompleted += 1;
    nextPhase = 'BUILD_UP';
    nextCarrierId = receiver.id;
    lastAssisterId = starter.id;
    triangleReturnId = null;
    controlSettleTicks = 1;
    targetBallX = aim.x;
    targetBallY = aim.y;
    ballArcHeight = 6;
    motionKind = 'PASS_FLIGHT';
    motionDurationSec = aim.durationSec;
    lastActionLabel = `${starter.shortName} ajeita a bola e cobra o impedimento para ${receiver.shortName}`;
  } else if (prev.phase === 'PENALTY_KICK') {
    const taker = pickTaker(atkTeam, atkPlayers);
    const takerEnergy = atkTeam.liveEnergy[taker.id] ?? 80;
    const gkEnergy = defTeam.liveEnergy[defGk.id] ?? 90;

    const takerFin = effStat(taker, 'fin', takerEnergy, atkTeam.club.morale);
    const gkAbility =
      effStat(defGk, 'def', gkEnergy, defTeam.club.morale) * 0.55 + defGk.ovr * 0.45;

    atkTeam.stats.shots += 1;
    const convProb = Math.max(0.55, Math.min(0.91, 0.74 + (takerFin - gkAbility) * 0.008));

    targetBallX = isHomeAtk ? 986 : 14;
    targetBallY = 262 + Math.random() * 76;
    ballArcHeight = 11;
    motionKind = 'SHOT_FLIGHT';
    motionDurationSec = 0.52;
    postDribbleBoost = false;
    dribbleChainCount = 0;

    if (Math.random() < convProb) {
      atkTeam.stats.shotsOnTarget += 1;
      if (isHomeAtk) homeGoals += 1;
      else awayGoals += 1;
      newScorers.push({ clubId: atkTeam.club.id, playerId: taker.id });
      newEvents.unshift({
        minute,
        type: 'GOAL',
        teamId: atkTeam.club.id,
        playerName: taker.shortName,
        description: `GOOOOL de PÊNALTI! ${taker.name} desloca ${defGk.shortName} e marca para o ${atkTeam.club.identity.shortName}!`,
      });
      lastActionLabel = `Gol de Pênalti · ${taker.shortName}`;
      nextPhase = 'GOAL_SCORED';
      motionDurationSec = 1.05;
    } else {
      atkTeam.stats.shotsOnTarget += 1;
      defTeam.stats.saves += 1;
      newEvents.unshift({
        minute,
        type: 'SAVE',
        teamId: defTeam.club.id,
        playerName: defGk.shortName,
        description: `DEFENDEU ${defGk.shortName}! O goleiro pega o pênalti batido por ${taker.shortName}!`,
      });
      lastActionLabel = `Pênalti defendido por ${defGk.shortName}!`;
      possessionSide = isHomeAtk ? 'AWAY' : 'HOME';
      nextPhase = 'BUILD_UP';
      nextCarrierId = defGk.id;
      controlSettleTicks = 1;
      targetBallX = isHomeAtk ? 940 : 60;
      targetBallY = 300;
    }
  } else if (prev.phase === 'SET_PIECE_FREEKICK') {
    const taker = pickTaker(atkTeam, atkPlayers);
    const takerEnergy = atkTeam.liveEnergy[taker.id] ?? 80;
    const takerFin = effStat(taker, 'fin', takerEnergy, atkTeam.club.morale);
    const takerPas = effStat(taker, 'pas', takerEnergy, atkTeam.club.morale);
    const gkAbility = defGk.ovr * 0.95;

    postDribbleBoost = false;
    dribbleChainCount = 0;

    if (atkZone >= 70 && Math.random() < 0.72) {
      atkTeam.stats.shots += 1;
      const goalProb = Math.max(0.05, Math.min(0.28, 0.1 + (takerFin - gkAbility) * 0.008));
      targetBallX = isHomeAtk ? 975 : 25;
      targetBallY = 250 + Math.random() * 100;
      ballArcHeight = 18;
      motionKind = 'SHOT_FLIGHT';
      motionDurationSec = 0.56;

      if (Math.random() < goalProb) {
        atkTeam.stats.shotsOnTarget += 1;
        if (isHomeAtk) homeGoals += 1;
        else awayGoals += 1;
        newScorers.push({ clubId: atkTeam.club.id, playerId: taker.id });
        newEvents.unshift({
          minute,
          type: 'GOAL',
          teamId: atkTeam.club.id,
          playerName: taker.shortName,
          description: `GOLAÇO DE FALTA! ${taker.name} acerta o ângulo de ${defGk.shortName}!`,
        });
        lastActionLabel = `Golaço de falta · ${taker.shortName}`;
        nextPhase = 'GOAL_SCORED';
        targetBallX = isHomeAtk ? 986 : 14;
        targetBallY = 262 + Math.random() * 76;
        motionKind = 'SHOT_FLIGHT';
        motionDurationSec = 1.05;
      } else {
        defTeam.stats.saves += 1;
        newEvents.unshift({
          minute,
          type: 'SAVE',
          teamId: defTeam.club.id,
          playerName: defGk.shortName,
          description: `Cobrança perigosa de ${taker.shortName}, mas ${defGk.shortName} espalma!`,
        });
        lastActionLabel = `Falta defendida por ${defGk.shortName}`;
        possessionSide = isHomeAtk ? 'AWAY' : 'HOME';
        nextPhase = 'BUILD_UP';
        nextCarrierId = defGk.id;
        controlSettleTicks = 1;
        targetBallX = isHomeAtk ? 945 : 55;
        targetBallY = 300;
        motionKind = 'PASS_FLIGHT';
        motionDurationSec = 0.55;
      }
    } else {
      const receiver = pickWeightedPlayer(
        atkPlayers.filter((p) => p.id !== taker.id && p.position !== 'GOL'),
        (p) => {
          if (p.position === 'ZAG' && atkZone >= 45) return 0.01;
          return ['ATA', 'PE', 'PD', 'MEI', 'MC'].includes(p.position)
            ? p.stats.pas + p.stats.fis
            : p.stats.pas * 0.5;
        }
      );
      const aim = aimPassAtReceiver(prev, receiver, fromX, fromY, isHomeAtk, 14);
      const passOk = Math.random() < Math.min(0.93, 0.76 + (takerPas - 70) * 0.01);
      atkTeam.stats.passesAttempted += 1;
      motionKind = 'PASS_FLIGHT';
      motionDurationSec = aim.durationSec;

      if (passOk) {
        atkTeam.stats.passesCompleted += 1;
        nextCarrierId = receiver.id;
        lastAssisterId = taker.id;
        controlSettleTicks = 1;
        targetBallX = aim.x;
        targetBallY = aim.y;
        ballArcHeight = 10;
        const nextZone = isHomeAtk ? targetBallX / 10 : (1000 - targetBallX) / 10;
        nextPhase = nextZone >= 70 ? 'ATTACK_BOX' : 'BUILD_UP';
        lastActionLabel = `Falta cobrada por ${taker.shortName} para ${receiver.shortName}`;
      } else {
        const interceptor = findClosestToSegment(prev, defPlayers, fromX, fromY, aim.x, aim.y);
        possessionSide = isHomeAtk ? 'AWAY' : 'HOME';
        nextCarrierId = interceptor.player.id;
        duelDefenderId = interceptor.player.id;
        controlSettleTicks = 1;
        targetBallX = interceptor.projX;
        targetBallY = interceptor.projY;
        motionKind = 'INTERCEPT_CUT';
        nextPhase = 'TRANSITION';
        lastActionLabel = `${interceptor.player.shortName} intercepta a cobrança de ${taker.shortName}`;
      }
    }
  } else if (prev.phase === 'SET_PIECE_CORNER') {
    const taker = pickTaker(atkTeam, atkPlayers);
    const takerPas = effStat(taker, 'pas', atkTeam.liveEnergy[taker.id] ?? 80, atkTeam.club.morale);
    const header = pickWeightedPlayer(
      atkPlayers.filter((p) => p.id !== taker.id && p.position !== 'GOL'),
      (p) => p.stats.fis * 0.5 + p.stats.fin * 0.5
    );
    const topDefender = pickWeightedPlayer(
      defPlayers.filter((p) => p.position !== 'GOL'),
      (p) => p.stats.def + p.stats.fis
    );

    const headerScore =
      effStat(header, 'fis', atkTeam.liveEnergy[header.id] ?? 80, atkTeam.club.morale) * 0.45 +
      effStat(header, 'fin', atkTeam.liveEnergy[header.id] ?? 80, atkTeam.club.morale) * 0.4 +
      takerPas * 0.15 +
      (atkTeam.tactics.setPieceMode === 'AERIAL' ? 6.5 : 0) +
      atkFormP.twinStrikerSynergy * 22;

    const defScore =
      effStat(topDefender, 'def', defTeam.liveEnergy[topDefender.id] ?? 80, defTeam.club.morale) * 0.55 +
      effStat(topDefender, 'fis', defTeam.liveEnergy[topDefender.id] ?? 80, defTeam.club.morale) * 0.45 +
      defFormP.boxAerialDef * 24 +
      defStyleP.boxDefBonus * 20;

    ballArcHeight = 20;
    targetBallX = isHomeAtk ? 895 : 105;
    targetBallY = 250 + Math.random() * 100;
    motionKind = 'CROSS_FLIGHT';
    motionDurationSec = 0.65;
    postDribbleBoost = false;
    dribbleChainCount = 0;

    if (headerScore + (Math.random() * 24 - 12) > defScore) {
      atkTeam.stats.shots += 1;
      const gkAbility = effStat(defGk, 'def', defTeam.liveEnergy[defGk.id] ?? 85, defTeam.club.morale);
      const goalProb = Math.max(0.14, Math.min(0.45, 0.24 + (headerScore - gkAbility) * 0.008));

      if (Math.random() < goalProb) {
        atkTeam.stats.shotsOnTarget += 1;
        if (isHomeAtk) homeGoals += 1;
        else awayGoals += 1;
        newScorers.push({
          clubId: atkTeam.club.id,
          playerId: header.id,
          assistId: taker.id,
        });
        newEvents.unshift({
          minute,
          type: 'GOAL',
          teamId: atkTeam.club.id,
          playerName: header.shortName,
          assistName: taker.shortName,
          description: `GOOOOL DE CABEÇA! Escanteio perfeito de ${taker.shortName} e ${header.name} testa para o fundo da rede!`,
        });
        lastActionLabel = `Gol de escanteio · ${header.shortName}`;
        nextPhase = 'GOAL_SCORED';
        targetBallX = isHomeAtk ? 986 : 14;
        targetBallY = 264 + Math.random() * 72;
        ballArcHeight = 14;
        motionKind = 'SHOT_FLIGHT';
        motionDurationSec = 1.05;
      } else {
        atkTeam.stats.shotsOnTarget += 1;
        defTeam.stats.saves += 1;
        newEvents.unshift({
          minute,
          type: 'SAVE',
          teamId: defTeam.club.id,
          playerName: defGk.shortName,
          description: `${defGk.shortName} salva à queima-roupa a cabeçada de ${header.shortName}!`,
        });
        lastActionLabel = `Cabeçada defendida por ${defGk.shortName}`;
        possessionSide = isHomeAtk ? 'AWAY' : 'HOME';
        nextPhase = 'BUILD_UP';
        nextCarrierId = defGk.id;
        controlSettleTicks = 1;
        targetBallX = isHomeAtk ? 945 : 55;
        targetBallY = 300;
        motionKind = 'PASS_FLIGHT';
        motionDurationSec = 0.55;
      }
    } else {
      const defPos = getLiveCoord(prev, topDefender.id, isHomeAtk ? 820 : 180, 300);
      possessionSide = isHomeAtk ? 'AWAY' : 'HOME';
      nextPhase = 'TRANSITION';
      nextCarrierId = topDefender.id;
      controlSettleTicks = 1;
      targetBallX = Math.max(95, Math.min(905, defPos.x));
      targetBallY = Math.max(90, Math.min(510, defPos.y));
      motionKind = 'PASS_FLIGHT';
      motionDurationSec = 0.5;
      lastActionLabel = `${topDefender.shortName} afasta o escanteio de cabeça`;
    }
  } else if (prev.phase === 'SET_PIECE_THROWIN') {
    const thrower = pickWeightedPlayer(
      atkPlayers.filter((p) => p.position !== 'GOL'),
      (p) => (['LD', 'LE', 'PE', 'PD'].includes(p.position) ? 3.5 : 1)
    );
    const supportList = atkPlayers.filter((p) => p.id !== thrower.id && p.position !== 'GOL');
    const receiver = pickWeightedPlayer(supportList, (p) => {
      const rPos = getLiveCoord(prev, p.id, fromX, fromY);
      const proximity = Math.max(0.3, 2.2 - Math.hypot(rPos.x - fromX, rPos.y - fromY) / 180);
      return (p.stats.pas + p.stats.dri) * proximity;
    });
    const aim = aimPassAtReceiver(prev, receiver, fromX, fromY, isHomeAtk, 8);

    const throwPas = effStat(thrower, 'pas', atkTeam.liveEnergy[thrower.id] ?? 85, atkTeam.club.morale);
    const keepProb = Math.max(0.8, Math.min(0.96, 0.88 + (throwPas - closestDef.stats.def) * 0.006));

    atkTeam.stats.passesAttempted += 1;
    motionKind = 'PASS_FLIGHT';
    motionDurationSec = aim.durationSec;
    postDribbleBoost = false;
    dribbleChainCount = 0;

    if (Math.random() < keepProb) {
      atkTeam.stats.passesCompleted += 1;
      nextCarrierId = receiver.id;
      lastAssisterId = thrower.id;
      triangleReturnId = null;
      controlSettleTicks = 1;
      targetBallX = aim.x;
      targetBallY = aim.y;
      ballArcHeight = 10;
      nextPhase = 'BUILD_UP';
      lastDecisionKind = 'THROWIN';
      lastActionLabel = `Lateral cobrado por ${thrower.shortName} para apoio de ${receiver.shortName}`;
    } else {
      const interceptor = findClosestToSegment(prev, defPlayers, fromX, fromY, aim.x, aim.y);
      possessionSide = isHomeAtk ? 'AWAY' : 'HOME';
      nextCarrierId = interceptor.player.id;
      duelDefenderId = interceptor.player.id;
      lastAssisterId = null;
      triangleReturnId = null;
      controlSettleTicks = 1;
      targetBallX = interceptor.projX;
      targetBallY = interceptor.projY;
      motionKind = 'INTERCEPT_CUT';
      nextPhase = 'TRANSITION';
      lastActionLabel = `${interceptor.player.shortName} intercepta a cobrança de lateral!`;
    }
  } else if (prev.phase === 'CROSS_IN_BOX') {
    const crosser = carrier;
    const targets = atkPlayers.filter((p) => p.id !== crosser.id && p.position !== 'GOL');
    const attacker = pickWeightedPlayer(targets, (p) => {
      if (p.position === 'ZAG') return 0.01;
      let w = p.stats.fin * 0.55 + p.stats.fis * 0.45;
      if (['ATA', 'MEI'].includes(p.position)) w *= 1.95;
      if (['PE', 'PD'].includes(p.position)) w *= 1.3;
      return w;
    });
    const defender = pickWeightedPlayer(
      defPlayers.filter((p) => p.position !== 'GOL'),
      (p) => (p.position === 'ZAG' ? (p.stats.def + p.stats.fis) * 1.6 : p.stats.def + p.stats.fis)
    );

    const atkEnergy = atkTeam.liveEnergy[attacker.id] ?? 85;
    const defEnergy = defTeam.liveEnergy[defender.id] ?? 85;
    const gkEnergy = defTeam.liveEnergy[defGk.id] ?? 90;

    const atkAerial =
      effStat(attacker, 'fin', atkEnergy, atkTeam.club.morale) * 0.52 +
      effStat(attacker, 'fis', atkEnergy, atkTeam.club.morale) * 0.48 +
      (prev.postDribbleBoost ? 4 : 0) +
      atkFormP.twinStrikerSynergy * 18 +
      atkFormP.lateMidRunBonus * 16 +
      atkStyleP.crossBonus * 14;
    const defAerial =
      effStat(defender, 'def', defEnergy, defTeam.club.morale) * 0.54 +
      effStat(defender, 'fis', defEnergy, defTeam.club.morale) * 0.46 +
      defFormP.boxAerialDef * 28 +
      defStyleP.boxDefBonus * 24 +
      defMentP.boxDefBonus * 18;

    ballArcHeight = 18;
    targetBallX = isHomeAtk ? 905 : 95;
    targetBallY = 250 + Math.random() * 100;
    motionKind = 'CROSS_FLIGHT';
    motionDurationSec = 0.62;
    postDribbleBoost = false;
    dribbleChainCount = 0;

    if (atkAerial + (Math.random() * 24 - 11) > defAerial) {
      atkTeam.stats.shots += 1;
      const gkAbility =
        effStat(defGk, 'def', gkEnergy, defTeam.club.morale) * 0.55 + defGk.ovr * 0.45;
      const goalProb = Math.max(0.14, Math.min(0.48, 0.23 + (atkAerial - gkAbility) * 0.009));

      if (Math.random() < goalProb) {
        atkTeam.stats.shotsOnTarget += 1;
        if (isHomeAtk) homeGoals += 1;
        else awayGoals += 1;
        newScorers.push({
          clubId: atkTeam.club.id,
          playerId: attacker.id,
          assistId: crosser.id,
        });
        newEvents.unshift({
          minute,
          type: 'GOAL',
          teamId: atkTeam.club.id,
          playerName: attacker.shortName,
          assistName: crosser.shortName,
          description: `GOOOOL! Cruzamento preciso de ${crosser.shortName} e ${attacker.name} completa para a rede!`,
        });
        lastActionLabel = `Gol de cruzamento · ${attacker.shortName}`;
        nextPhase = 'GOAL_SCORED';
        targetBallX = isHomeAtk ? 986 : 14;
        targetBallY = 264 + Math.random() * 72;
        ballArcHeight = 14;
        motionKind = 'SHOT_FLIGHT';
        motionDurationSec = 1.05;
        lastAssisterId = null;
        triangleReturnId = null;
      } else if (Math.random() < 0.65) {
        atkTeam.stats.shotsOnTarget += 1;
        defTeam.stats.saves += 1;
        const cornerWon = Math.random() < 0.5;
        if (cornerWon) {
          atkTeam.stats.corners += 1;
          nextPhase = 'SET_PIECE_CORNER';
          targetBallX = isHomeAtk ? 975 : 25;
          targetBallY = Math.random() < 0.5 ? 30 : 570;
          lastActionLabel = `${defGk.shortName} espalma o desvio de ${attacker.shortName}! Escanteio`;
        } else {
          possessionSide = isHomeAtk ? 'AWAY' : 'HOME';
          nextPhase = 'BUILD_UP';
          nextCarrierId = defGk.id;
          controlSettleTicks = 1;
          targetBallX = isHomeAtk ? 945 : 55;
          targetBallY = 300;
          motionKind = 'PASS_FLIGHT';
          motionDurationSec = 0.5;
          lastActionLabel = `${defGk.shortName} segura a finalização após cruzamento`;
        }
      } else {
        possessionSide = isHomeAtk ? 'AWAY' : 'HOME';
        nextPhase = 'BUILD_UP';
        nextCarrierId = defGk.id;
        controlSettleTicks = 1;
        targetBallX = isHomeAtk ? 945 : 55;
        targetBallY = 300;
        motionKind = 'PASS_FLIGHT';
        motionDurationSec = 0.5;
        lastActionLabel = `${attacker.shortName} desvia de primeira, mas sai por cima do travessão`;
      }
    } else {
      const midRebound = atkPlayers.find((p) => p.position === 'MEI' || p.position === 'MC');
      if (midRebound && Math.random() < 0.42) {
        const rebPos = getLiveCoord(prev, midRebound.id, isHomeAtk ? 765 : 235, 300);
        nextCarrierId = midRebound.id;
        controlSettleTicks = 1;
        targetBallX = Math.max(95, Math.min(905, rebPos.x));
        targetBallY = Math.max(70, Math.min(530, rebPos.y));
        motionKind = 'PASS_FLIGHT';
        motionDurationSec = 0.5;
        nextPhase = 'ATTACK_BOX';
        lastActionLabel = `${defender.shortName} corta de cabeça, e ${midRebound.shortName} fica com a sobra!`;
      } else {
        const clrPos = getLiveCoord(prev, defender.id, isHomeAtk ? 840 : 160, 300);
        possessionSide = isHomeAtk ? 'AWAY' : 'HOME';
        nextPhase = 'TRANSITION';
        nextCarrierId = defender.id;
        controlSettleTicks = 1;
        targetBallX = Math.max(95, Math.min(905, clrPos.x));
        targetBallY = Math.max(70, Math.min(530, clrPos.y));
        motionKind = 'PASS_FLIGHT';
        motionDurationSec = 0.5;
        lastActionLabel = `${defender.shortName} afasta o cruzamento de ${crosser.shortName}`;
      }
    }
  } else if (prev.controlSettleTicks > 0 && carrier) {
    // --- DOMÍNIO / CONTROLE DA BOLA: pressão alta vs qualidade técnica de domínio ---
    const carrierEnergy = atkTeam.liveEnergy[carrier.id] ?? 85;
    const ctrlSkill =
      effStat(carrier, 'dri', carrierEnergy, atkTeam.club.morale) * 0.58 +
      effStat(carrier, 'pas', carrierEnergy, atkTeam.club.morale) * 0.42 +
      atkStyleP.controlBonus +
      atkFormP.midfieldCtrl * 12;

    const defenderIsClose =
      effectiveDefDist < (defTeam.tactics.pressure === 'ALTA' ? 120 : 92) ||
      defTeam.tactics.playStyle === 'PRESSAO_ALTA' ||
      (isManMarked && effectiveDefDist < 145);
    const pressPressure =
      defPressP.pressMod +
      defStyleP.pressBonus +
      defLineP.compactPressMod +
      (isManMarked ? 5.5 : 0) +
      (isTargetedHard ? 4.5 : 0) +
      (inLockedChannel ? 3.5 : 0) +
      (effStat(closestDef, 'def', defTeam.liveEnergy[closestDef.id] ?? 85, defTeam.club.morale) - ctrlSkill) * 0.24;

    // Low turnover rate on normal first touches; pressed weak ball-handlers lose it more under Pressão Alta & targeted marking
    const badTouchChance = defenderIsClose
      ? Math.max(
          0.012,
          Math.min(
            0.22,
            0.042 +
              pressPressure * 0.0045 +
              (isManMarked ? 0.025 : 0) +
              (isTargetedHard ? 0.018 : 0) -
              liveMatchup.possessionEdge * 0.12
          )
        )
      : 0;

    if (Math.random() < badTouchChance) {
      possessionSide = isHomeAtk ? 'AWAY' : 'HOME';
      nextCarrierId = closestDef.id;
      duelDefenderId = closestDef.id;
      controlSettleTicks = 0;
      triangleReturnId = null;
      lastAssisterId = null;
      dribbleChainCount = 0;
      postDribbleBoost = false;
      targetBallX = Math.max(60, Math.min(940, fromX + (isHomeAtk ? 18 : -18)));
      targetBallY = Math.max(50, Math.min(550, fromY + (Math.random() * 24 - 12)));
      motionKind = 'TACKLE_CLASH';
      motionDurationSec = 0.42 * defStyleP.tempoMult;
      nextPhase = 'TRANSITION';
      lastActionLabel = `Pressão força erro de domínio! ${closestDef.shortName} toma a bola de ${carrier.shortName}`;
    } else {
      const dir = isHomeAtk ? 1 : -1;
      controlSettleTicks = 0;
      motionKind = 'SETTLE_TOUCH';
      motionDurationSec = Math.max(0.24, Math.min(0.46, 0.34 * atkStyleP.tempoMult));
      targetBallX = Math.max(85, Math.min(915, fromX + dir * (12 + Math.random() * 14)));
      targetBallY = Math.max(55, Math.min(545, fromY + (Math.random() * 24 - 12)));
      lastActionLabel = `${carrier.shortName} domina com firmeza e observa as opções`;
    }
  } else if (atkZone >= 70 && carrier) {
    // --- FINAL THIRD: ZAG never acts as attacking dribbler/striker; lays off immediately ---
    if (carrier.position === 'ZAG' || carrier.position === 'GOL') {
      const fwdTarget = pickWeightedPlayer(
        atkPlayers.filter((p) => p.id !== carrier.id && p.position !== 'GOL' && p.position !== 'ZAG'),
        (p) => (['ATA', 'MEI', 'PE', 'PD'].includes(p.position) ? p.stats.fin + p.stats.pas : p.stats.pas * 0.5)
      );
      const aim = aimPassAtReceiver(prev, fwdTarget, fromX, fromY, isHomeAtk, 12);
      atkTeam.stats.passesAttempted += 1;
      atkTeam.stats.passesCompleted += 1;
      nextCarrierId = fwdTarget.id;
      lastAssisterId = carrier.id;
      triangleReturnId = null;
      controlSettleTicks = 1;
      targetBallX = aim.x;
      targetBallY = aim.y;
      motionKind = 'PASS_FLIGHT';
      motionDurationSec = aim.durationSec;
      nextPhase = 'ATTACK_BOX';
      lastActionLabel = `${carrier.shortName} aciona ${fwdTarget.shortName} no ataque e recompõe a defesa`;
    } else {
    const shooter = carrier;
    const shooterPers = getPlayerPersonality(shooter);

    const shooterEnergy = atkTeam.liveEnergy[shooter.id] ?? 85;
    const shooterDri = effStat(shooter, 'dri', shooterEnergy, atkTeam.club.morale);
    const shooterVel = effStat(shooter, 'vel', shooterEnergy, atkTeam.club.morale);
    const blocker = closestDef;
    const blockerPers = getPlayerPersonality(blocker);
    const blockerEnergy = defTeam.liveEnergy[blocker.id] ?? 85;
    const blockerDef = effStat(blocker, 'def', blockerEnergy, defTeam.club.morale);
    const blockerFis = effStat(blocker, 'fis', blockerEnergy, defTeam.club.morale);

    const isWideBall = fromY < 168 || fromY > 432;
    const isWingerOrBack = ['PE', 'PD', 'LE', 'LD'].includes(shooter.position);

    const maxBoxDribbles = shooterPers.id === 'DRIBLADOR' ? 3 : 2;
    const baseBoxDriChance =
      shooterDri >= 84 && prev.dribbleChainCount < maxBoxDribbles
        ? 0.38
        : shooterDri >= 76 && prev.dribbleChainCount === 0
        ? 0.16
        : shooterPers.id === 'DRIBLADOR' && prev.dribbleChainCount < 2
        ? 0.24
        : 0;
    const boxDribbleAttemptChance =
      baseBoxDriChance *
      atkStyleP.dribbleAttemptMult *
      shooterPers.dribbleBias *
      (isTargetedHard ? 0.78 : isManMarked ? 0.86 : 1) *
      (inLockedChannel ? 0.84 : 1);

    if (Math.random() < boxDribbleAttemptChance) {
      const dir = isHomeAtk ? 1 : -1;
      const flankOpenBonus = isWideBall ? defFormP.flankVulnerability * 18 : 0;
      const personalityDuelEdge =
        (shooterPers.id === 'DRIBLADOR' ? 4 : 0) -
        (blockerPers.id === 'XERIFE' ? 3.5 : 0) -
        (isManMarked ? 3.2 : 0) -
        (isTargetedHard ? 3.0 : 0) -
        (inLockedChannel ? 2.5 : 0);
      const duelProb = Math.max(
        0.34,
        Math.min(
          0.92,
          0.56 +
            (shooterDri * 0.72 +
              shooterVel * 0.28 +
              flankOpenBonus +
              personalityDuelEdge -
              (blockerDef * 0.58 + blockerFis * 0.42)) *
              0.014
        )
      );

      if (Math.random() < duelProb) {
        const cutY =
          fromY < 260
            ? 28 + Math.random() * 25
            : fromY > 340
            ? -(28 + Math.random() * 25)
            : Math.random() * 44 - 22;
        targetBallX = Math.max(85, Math.min(915, fromX + dir * (34 + Math.random() * 24)));
        targetBallY = Math.max(60, Math.min(540, fromY + cutY));
        motionKind = 'DRIBBLE_RUN';
        motionDurationSec = 0.52 * atkStyleP.tempoMult;
        dribbleChainCount = prev.dribbleChainCount + 1;
        postDribbleBoost = true;
        lastDecisionKind = 'CARRY';
        lastActionLabel =
          shooterPers.id === 'DRIBLADOR'
            ? `${shooter.shortName} ginga no 1x1, entorta ${blocker.shortName} e abre o chute!`
            : `${shooter.shortName} entorta ${blocker.shortName} no drible e abre espaço!`;
      } else {
        const tackleMult =
          (isTargetedHard ? 1.65 : 1) *
          (defTackleMode === 'HARD' ? 1.32 : defTackleMode === 'CAUTIOUS' ? 0.62 : 1);
        const foulOnBeat =
          Math.random() <
          Math.max(
            0.1,
            Math.min(
              0.68,
              (0.24 +
                (blockerFis > 79 ? 0.08 : 0) +
                defPressP.foulMod * 3.0 +
                defStyleP.foulRiskBonus * 2.3) *
                (0.72 + blockerPers.foulBias * 0.35) *
                tackleMult
            )
          );
        if (foulOnBeat) {
          defTeam.stats.foulsCommitted += 1;
          const inBox = isInsideDefendingPenaltyBox(isHomeAtk, fromX, fromY);
          const cardProb = Math.max(
            0.16,
            Math.min(
              0.82,
              0.38 +
                (blockerFis >= 80 || blockerPers.id === 'XERIFE' ? 0.16 : 0) +
                (isTargetedHard ? 0.14 : 0) +
                (defTackleMode === 'HARD' ? 0.1 : defTackleMode === 'CAUTIOUS' ? -0.1 : 0) +
                defPressP.yellowMod +
                defStyleP.yellowBias
            )
          );
          if (Math.random() < cardProb) {
            defTeam.yellowCards[blocker.id] = (defTeam.yellowCards[blocker.id] ?? 0) + 1;
            defTeam.stats.yellowCards += 1;
            newYellows.push({ clubId: defTeam.club.id, playerId: blocker.id });
            if (defTeam.yellowCards[blocker.id] >= 2) {
              defTeam.redCards[blocker.id] = true;
              defTeam.stats.redCards += 1;
              newReds.push({ clubId: defTeam.club.id, playerId: blocker.id });
              const idx = defTeam.onPitchIds.indexOf(blocker.id);
              if (idx !== -1) defTeam.onPitchIds[idx] = null;
              newEvents.unshift({
                minute,
                type: 'RED',
                teamId: defTeam.club.id,
                playerName: blocker.shortName,
                description: `EXPULSO! ${blocker.shortName} leva o 2º amarelo ao parar o drible de ${shooter.shortName}!`,
              });
            } else {
              newEvents.unshift({
                minute,
                type: 'YELLOW',
                teamId: defTeam.club.id,
                playerName: blocker.shortName,
                description:
                  blockerPers.id === 'XERIFE'
                    ? `Amarelo para o xerife ${blocker.shortName} por chegada dura no drible de ${shooter.shortName}.`
                    : `Amarelo para ${blocker.shortName} por falta no drible de ${shooter.shortName}.`,
              });
            }
          }
          motionKind = 'TACKLE_CLASH';
          motionDurationSec = 0.48;
          dribbleChainCount = 0;
          postDribbleBoost = false;
          if (inBox) {
            const spot = getPenaltySpot(isHomeAtk);
            nextPhase = 'PENALTY_KICK';
            targetBallX = spot.x;
            targetBallY = spot.y;
            newEvents.unshift({
              minute,
              type: 'PENALTY',
              teamId: atkTeam.club.id,
              playerName: shooter.shortName,
              description: `PÊNALTI! ${shooter.shortName} dribla dentro da área e é derrubado por ${blocker.shortName}!`,
            });
            lastActionLabel = `Pênalti sofrido por ${shooter.shortName}!`;
          } else {
            nextPhase = 'SET_PIECE_FREEKICK';
            lastActionLabel = `Falta sofrida por ${shooter.shortName} perto da área`;
          }
        } else {
          possessionSide = isHomeAtk ? 'AWAY' : 'HOME';
          nextCarrierId = blocker.id;
          duelDefenderId = blocker.id;
          controlSettleTicks = 1;
          dribbleChainCount = 0;
          postDribbleBoost = false;
          triangleReturnId = null;
          motionKind = 'TACKLE_CLASH';
          motionDurationSec = 0.45;
          nextPhase = 'TRANSITION';
          lastActionLabel = `Bote limpo de ${blocker.shortName}, que desarma ${shooter.shortName} na dividida!`;
        }
      }
    } else if (
      isWideBall &&
      isWingerOrBack &&
      Math.random() <
        Math.max(
          0.18,
          Math.min(0.84, (0.48 + atkStyleP.crossBonus) * atkFocusP.crossMult)
        )
    ) {
      if (Math.random() < (atkTeam.tactics.playStyle === 'TIKI_TAKA' ? 0.35 : 0.65)) {
        nextPhase = 'CROSS_IN_BOX';
        ballArcHeight = 14;
        motionKind = 'CROSS_FLIGHT';
        motionDurationSec = 0.58 * atkStyleP.tempoMult;
        lastDecisionKind = 'CROSS';
        newEvents.unshift({
          minute,
          type: 'CROSS',
          teamId: atkTeam.club.id,
          playerName: shooter.shortName,
          description: `${shooter.shortName} vai à linha de fundo e cruza na área!`,
        });
        lastActionLabel = `${shooter.shortName} levanta a bola na área!`;
      } else {
        const target = pickWeightedPlayer(
          atkPlayers.filter((p) => p.id !== shooter.id && p.position !== 'GOL'),
          (p) => (['MEI', 'ATA', 'MC'].includes(p.position) ? p.stats.pas + p.stats.fin : 20)
        );
        const aim = aimPassAtReceiver(prev, target, fromX, fromY, isHomeAtk, 10, atkStyleP.tempoMult);
        atkTeam.stats.passesAttempted += 1;
        atkTeam.stats.passesCompleted += 1;
        nextCarrierId = target.id;
        lastAssisterId = shooter.id;
        controlSettleTicks = 1;
        targetBallX = aim.x;
        targetBallY = aim.y;
        motionKind = 'PASS_FLIGHT';
        motionDurationSec = aim.durationSec;
        nextPhase = 'ATTACK_BOX';
        lastDecisionKind = 'CUTBACK';
        lastActionLabel = `${shooter.shortName} rola atrás para ${target.shortName} na entrada da área`;
      }
    } else {
      const isClearGoalChance =
        prev.postDribbleBoost ||
        prev.phase === 'TRANSITION' ||
        atkZone >= 82 ||
        shooter.stats.fin >= 82;

      const isAggressiveStrongDefender =
        blockerPers.id === 'XERIFE' ||
        blockerFis >= 80 ||
        (blockerFis >= 76 &&
          (defTeam.tactics.pressure === 'ALTA' ||
            defTeam.tactics.playStyle === 'PRESSAO_ALTA' ||
            blockerDef >= 82));

      // Rare tactical foul to stop a clear goal chance ONLY by aggressive/strong defenders (or targeted hard-tackle orders)
      const clearGoalTacticalFoulProb =
        isClearGoalChance && (isAggressiveStrongDefender || isTargetedHard) && effectiveDefDist < 155
          ? Math.min(
              0.21,
              (0.045 +
                (blockerFis >= 85 ? 0.03 : 0.012) +
                (defTeam.tactics.pressure === 'ALTA' ? 0.028 : 0) +
                (defTeam.tactics.playStyle === 'PRESSAO_ALTA' ? 0.015 : 0) +
                (isTargetedHard ? 0.05 : 0)) *
                (blockerPers.id === 'XERIFE' ? 1.35 : 1.0) *
                (defTackleMode === 'CAUTIOUS' ? 0.55 : defTackleMode === 'HARD' ? 1.25 : 1)
            )
          : 0;

      const ordinaryFoulRisk = Math.max(
        0.005,
        (0.015 +
          (blockerFis >= 81 ? 0.01 : 0) +
          defPressP.foulMod * 0.55 +
          defStyleP.foulRiskBonus * 0.55 +
          (blockerEnergy < 50 ? 0.014 : 0)) *
          blockerPers.foulBias *
          (isTargetedHard ? 1.85 : 1) *
          (defTackleMode === 'HARD' ? 1.35 : defTackleMode === 'CAUTIOUS' ? 0.6 : 1)
      );

      const isTacticalDogsoFoul = Math.random() < clearGoalTacticalFoulProb;
      const isOrdinaryFoul = !isTacticalDogsoFoul && Math.random() < ordinaryFoulRisk;

      if (isTacticalDogsoFoul || isOrdinaryFoul) {
        defTeam.stats.foulsCommitted += 1;
        const inBox = isInsideDefendingPenaltyBox(isHomeAtk, fromX, fromY);
        const cardRoll = Math.random();
        const yellowChance = isTacticalDogsoFoul
          ? 0.92
          : Math.max(
              0.12,
              Math.min(
                0.78,
                0.32 +
                  (isTargetedHard ? 0.14 : 0) +
                  (defTackleMode === 'HARD' ? 0.1 : defTackleMode === 'CAUTIOUS' ? -0.1 : 0) +
                  defPressP.yellowMod +
                  defStyleP.yellowBias
              )
            );

        // Straight red only rarely on desperate last-man tactical foul outside the box
        const straightRed =
          isTacticalDogsoFoul && !inBox && blockerFis >= 82 && Math.random() < 0.18;

        if (straightRed) {
          defTeam.redCards[blocker.id] = true;
          defTeam.stats.redCards += 1;
          newReds.push({ clubId: defTeam.club.id, playerId: blocker.id });
          const idx = defTeam.onPitchIds.indexOf(blocker.id);
          if (idx !== -1) defTeam.onPitchIds[idx] = null;
          newEvents.unshift({
            minute,
            type: 'RED',
            teamId: defTeam.club.id,
            playerName: blocker.shortName,
            description: `VERMELHO DIRETO! ${shooter.shortName} ia sair na cara do gol e ${blocker.shortName} comete falta tática por trás!`,
          });
        } else if (cardRoll < yellowChance) {
          defTeam.yellowCards[blocker.id] = (defTeam.yellowCards[blocker.id] ?? 0) + 1;
          defTeam.stats.yellowCards += 1;
          newYellows.push({ clubId: defTeam.club.id, playerId: blocker.id });
          if (defTeam.yellowCards[blocker.id] >= 2) {
            defTeam.redCards[blocker.id] = true;
            defTeam.stats.redCards += 1;
            newReds.push({ clubId: defTeam.club.id, playerId: blocker.id });
            const idx = defTeam.onPitchIds.indexOf(blocker.id);
            if (idx !== -1) defTeam.onPitchIds[idx] = null;
            newEvents.unshift({
              minute,
              type: 'RED',
              teamId: defTeam.club.id,
              playerName: blocker.shortName,
              description: `EXPULSO! 2º amarelo para ${blocker.shortName} (${defTeam.club.identity.sigla}) após falta ${isTacticalDogsoFoul ? 'tática impedindo gol claro de ' : 'em '}${shooter.shortName}!`,
            });
          } else {
            newEvents.unshift({
              minute,
              type: 'YELLOW',
              teamId: defTeam.club.id,
              playerName: blocker.shortName,
              description: isTacticalDogsoFoul
                ? `Amarelo para ${blocker.shortName} por falta tática travando chance clara de gol de ${shooter.shortName}!`
                : `Cartão amarelo para ${blocker.shortName} por falta em ${shooter.shortName}.`,
            });
          }
        } else {
          newEvents.unshift({
            minute,
            type: 'FOUL',
            teamId: defTeam.club.id,
            playerName: blocker.shortName,
            description: `Falta de ${blocker.shortName} em ${shooter.shortName}${inBox ? ' DENTRO DA ÁREA!' : ' na entrada da área!'}`,
          });
        }

        motionKind = 'TACKLE_CLASH';
        motionDurationSec = 0.48;
        dribbleChainCount = 0;
        postDribbleBoost = false;

        if (inBox) {
          const spot = getPenaltySpot(isHomeAtk);
          nextPhase = 'PENALTY_KICK';
          targetBallX = spot.x;
          targetBallY = spot.y;
          newEvents.unshift({
            minute,
            type: 'PENALTY',
            teamId: atkTeam.club.id,
            playerName: shooter.shortName,
            description: isTacticalDogsoFoul
              ? `PÊNALTI! Ia sair gol claro de ${shooter.shortName}, mas ${blocker.shortName} faz a falta dentro da área!`
              : `PÊNALTI para o ${atkTeam.club.identity.shortName}! ${shooter.shortName} sofreu a falta dentro da área!`,
          });
          lastActionLabel = `Pênalti marcado para ${atkTeam.club.identity.shortName}!`;
        } else {
          nextPhase = 'SET_PIECE_FREEKICK';
          targetBallX = Math.max(95, Math.min(905, fromX));
          targetBallY = Math.max(70, Math.min(530, fromY));
          lastActionLabel = isTacticalDogsoFoul
            ? `Falta tática! ${blocker.shortName} para chance clara de ${shooter.shortName}`
            : `Falta perigosa para ${atkTeam.club.identity.shortName}`;
        }
      } else {
        const fin = effStat(shooter, 'fin', shooterEnergy, atkTeam.club.morale);
        const pow = effStat(shooter, 'fis', shooterEnergy, atkTeam.club.morale);
        const postDribbleBonus = prev.postDribbleBoost ? 7.5 : 0;

        // Tactical Matchups in Final Third!
        const defSpaceBehind =
          defStyleP.spaceBehindVulnerability +
          defMentP.spaceBehindRisk +
          defPressP.spaceBehindRisk +
          (defTeam.tactics.defensiveLine === 'ADIANTADA' ? 0.16 : 0) +
          (isWideBall ? defFormP.flankVulnerability : 0);
        const speedCounterMatchup =
          prev.phase === 'TRANSITION' || atkFocusP.id === 'COUNTER' || atkTeam.tactics.playStyle === 'CONTRA_ATAQUE_RAPIDO'
            ? Math.max(0, (shooterVel - 72) * 0.28) * (1 + defSpaceBehind * 2.2)
            : Math.max(0, defSpaceBehind * 14);
        const centralShieldPenalty =
          !isWideBall && atkFocusP.id === 'CENTER' ? defFormP.centralShield * 20 : 0;

        const shotInstructionEdge =
          atkPlan?.shotInstruction === 'INSIDE_BOX'
            ? 3.8
            : atkPlan?.shotInstruction === 'LONG_SHOTS'
            ? -1.4
            : 0;
        const markedShotPressure = (isManMarked ? 2.8 : 0) + (isTargetedHard ? 2.2 : 0) + (inLockedChannel ? 2.0 : 0);

        const shotQuality =
          fin * 0.72 +
          pow * 0.16 +
          shooterDri * 0.12 +
          postDribbleBonus +
          shotInstructionEdge +
          (shooterPers.finishingBias - 1) * 16 +
          ((atkStyle?.attackMod ?? 1) - 1) * 34 +
          atkStyleP.shotQualityBonus +
          atkMentP.shotBonus +
          atkFormP.positionalAttack * 18 +
          atkFormP.twinStrikerSynergy * 14 +
          atkFormP.lateMidRunBonus * 14 +
          speedCounterMatchup +
          liveMatchup.attackEdge * 38 +
          atkChem.attackBonus * 26 -
          centralShieldPenalty;

        const gkEnergy = defTeam.liveEnergy[defGk.id] ?? 90;
        const defResist =
          effStat(defGk, 'def', gkEnergy, defTeam.club.morale) * 0.54 +
          defGk.ovr * 0.3 +
          blockerDef * 0.16 +
          markedShotPressure +
          (blockerPers.tackleAggression - 1) * 9 +
          ((defStyle?.defenseMod ?? 1) - 1) * 28 +
          defStyleP.boxDefBonus * 26 +
          defMentP.boxDefBonus * 20 +
          defFormP.boxAerialDef * 16 +
          defLineP.throughBallBlock * 14 -
          liveMatchup.defenseEdge * 22 +
          defChem.defenseBonus * 24;

        const missingDefenders = defTeam.onPitchIds.filter((id) => id === null).length;
        const manAdvantageBonus = missingDefenders * 4.5;

        atkTeam.stats.shots += 1;
        targetBallX = isHomeAtk ? 975 : 25;
        targetBallY = 235 + Math.random() * 130;
        ballArcHeight = shooterPers.id === 'BOMBARDEIRO' ? 8 : 11;
        motionKind = 'SHOT_FLIGHT';
        motionDurationSec = shooterPers.id === 'BOMBARDEIRO' ? 0.41 : 0.46;
        dribbleChainCount = 0;
        postDribbleBoost = false;

        const delta = shotQuality + manAdvantageBonus - defResist;
        const goalProb = Math.max(0.06, Math.min(0.48, 0.17 + delta * 0.011));
        const saveProb = Math.max(0.24, Math.min(0.55, 0.38 - delta * 0.005));

        const roll = Math.random();
        if (roll < goalProb) {
          atkTeam.stats.shotsOnTarget += 1;
          if (isHomeAtk) homeGoals += 1;
          else awayGoals += 1;
          const assister = atkPlayers.find((p) => p.id === lastAssisterId && p.id !== shooter.id);
          newScorers.push({
            clubId: atkTeam.club.id,
            playerId: shooter.id,
            assistId: assister?.id,
          });
          newEvents.unshift({
            minute,
            type: 'GOAL',
            teamId: atkTeam.club.id,
            playerName: shooter.shortName,
            assistName: assister?.shortName,
            description: `GOOOOL do ${atkTeam.club.identity.shortName}! ${shooter.name} finaliza com categoria (${Math.round(fin)} FIN)${prev.postDribbleBoost ? ' após belo drible' : ''}${assister ? ` · passe de ${assister.shortName}` : ''}!`,
          });
          lastActionLabel = `GOOOOL de ${shooter.shortName}!`;
          nextPhase = 'GOAL_SCORED';
          lastGoalSide = isHomeAtk ? 'HOME' : 'AWAY';
          targetBallX = isHomeAtk ? 986 : 14;
          targetBallY = 264 + Math.random() * 72;
          ballArcHeight = 13;
          motionKind = 'SHOT_FLIGHT';
          motionDurationSec = 1.4;
          lastAssisterId = null;
          triangleReturnId = null;
        } else if (roll < goalProb + saveProb) {
          atkTeam.stats.shotsOnTarget += 1;
          defTeam.stats.saves += 1;
          const cornerWon = Math.random() < 0.52;
          if (cornerWon) {
            atkTeam.stats.corners += 1;
            nextPhase = 'SET_PIECE_CORNER';
            targetBallX = isHomeAtk ? 975 : 25;
            targetBallY = Math.random() < 0.5 ? 30 : 570;
            newEvents.unshift({
              minute,
              type: 'CORNER',
              teamId: atkTeam.club.id,
              playerName: defGk.shortName,
              description: `Grande defesa de ${defGk.shortName} no chute de ${shooter.shortName}! Escanteio para ${atkTeam.club.identity.shortName}.`,
            });
            lastActionLabel = `Defesaça de ${defGk.shortName} · Escanteio`;
          } else {
            newEvents.unshift({
              minute,
              type: 'SAVE',
              teamId: defTeam.club.id,
              playerName: defGk.shortName,
              description: `${defGk.shortName} encaixa firme a finalização de ${shooter.shortName}!`,
            });
            lastActionLabel = `${defGk.shortName} segura o chute de ${shooter.shortName}`;
            possessionSide = isHomeAtk ? 'AWAY' : 'HOME';
            nextPhase = 'BUILD_UP';
            nextCarrierId = defGk.id;
            controlSettleTicks = 1;
            targetBallX = isHomeAtk ? 945 : 55;
            targetBallY = 300;
          }
        } else if (Math.random() < (shooterPers.id === 'BOMBARDEIRO' ? 0.28 : 0.16)) {
          // NA TRAVE!
          const postY = Math.random() < 0.5 ? 252 : 348;
          const postX = isHomeAtk ? 958 : 42;
          woodworkHitAt = { x: postX, y: postY, side: isHomeAtk ? 'RIGHT' : 'LEFT' };
          newEvents.unshift({
            minute,
            type: 'SAVE',
            teamId: atkTeam.club.id,
            playerName: shooter.shortName,
            description: `NA TRAVE! ${shooter.shortName} solta a finalização e carimba o poste de ${defGk.shortName}!`,
          });
          lastActionLabel = `NA TRAVE! Quase golaço de ${shooter.shortName}!`;
          possessionSide = isHomeAtk ? 'AWAY' : 'HOME';
          nextPhase = 'BUILD_UP';
          nextCarrierId = defGk.id;
          controlSettleTicks = 1;
          targetBallX = isHomeAtk ? 945 : 55;
          targetBallY = 300;
        } else {
          lastActionLabel = `${shooter.shortName} arrisca o chute, mas a bola sai pela linha de fundo`;
          possessionSide = isHomeAtk ? 'AWAY' : 'HOME';
          nextPhase = 'BUILD_UP';
          nextCarrierId = defGk.id;
          controlSettleTicks = 1;
          targetBallX = isHomeAtk ? 945 : 55;
          targetBallY = 300;
        }
      }
    }
    }
  } else if (carrier) {
    // --- ORGANIC MIDFIELD / BUILD-UP CIRCULATION & PERSONALITY-DRIVEN PLAY ---
    const passer = carrier;
    const passerPers = getPlayerPersonality(passer);
    const passerEnergy = atkTeam.liveEnergy[passer.id] ?? 85;
    const pasStat = effStat(passer, 'pas', passerEnergy, atkTeam.club.morale);
    const driStat = effStat(passer, 'dri', passerEnergy, atkTeam.club.morale);
    const velStat = effStat(passer, 'vel', passerEnergy, atkTeam.club.morale);

    const marker = closestDef;
    const markerPers = getPlayerPersonality(marker);
    const markerEnergy = defTeam.liveEnergy[marker.id] ?? 85;
    const markerDef = effStat(marker, 'def', markerEnergy, defTeam.club.morale);
    const markerFis = effStat(marker, 'fis', markerEnergy, defTeam.club.morale);

    const foulChance =
      effectiveDefDist < 128
        ? Math.max(
            0.004,
            Math.min(
              0.24,
              (0.012 +
                (markerFis >= 81 ? 0.011 : 0) +
                defPressP.foulMod * 0.5 +
                defStyleP.foulRiskBonus * 0.5 +
                (markerEnergy < 50 ? 0.012 : 0)) *
                markerPers.foulBias *
                (isTargetedHard ? 2.1 : 1) *
                (defTackleMode === 'HARD' ? 1.4 : defTackleMode === 'CAUTIOUS' ? 0.58 : 1)
            )
          )
        : 0.004;

    if (Math.random() < foulChance) {
      defTeam.stats.foulsCommitted += 1;
      const cardChance = Math.max(
        0.1,
        Math.min(
          0.76,
          0.25 +
            (markerPers.id === 'XERIFE' ? 0.14 : 0) +
            (isTargetedHard ? 0.15 : 0) +
            (defTackleMode === 'HARD' ? 0.1 : defTackleMode === 'CAUTIOUS' ? -0.1 : 0) +
            defPressP.yellowMod +
            defStyleP.yellowBias
        )
      );

      if (Math.random() < cardChance) {
        defTeam.yellowCards[marker.id] = (defTeam.yellowCards[marker.id] ?? 0) + 1;
        defTeam.stats.yellowCards += 1;
        newYellows.push({ clubId: defTeam.club.id, playerId: marker.id });

        if (defTeam.yellowCards[marker.id] >= 2) {
          defTeam.redCards[marker.id] = true;
          defTeam.stats.redCards += 1;
          newReds.push({ clubId: defTeam.club.id, playerId: marker.id });
          const idx = defTeam.onPitchIds.indexOf(marker.id);
          if (idx !== -1) defTeam.onPitchIds[idx] = null;
          newEvents.unshift({
            minute,
            type: 'RED',
            teamId: defTeam.club.id,
            playerName: marker.shortName,
            description: `CARTÃO VERMELHO! ${marker.shortName} recebe o 2º amarelo e deixa o ${defTeam.club.identity.shortName} com um a menos!`,
          });
        } else {
          newEvents.unshift({
            minute,
            type: 'YELLOW',
            teamId: defTeam.club.id,
            playerName: marker.shortName,
            description: isTargetedHard
              ? `Amarelo para ${marker.shortName} (${defTeam.club.identity.sigla}) após cumprir ordem de entrada mais forte em ${passer.shortName}!`
              : markerPers.id === 'XERIFE'
              ? `Amarelo para o xerife ${marker.shortName} (${defTeam.club.identity.sigla}) por entrada firme em ${passer.shortName}!`
              : `Amarelo para ${marker.shortName} (${defTeam.club.identity.sigla}) por entrada dura em ${passer.shortName}.`,
          });
        }
      } else {
        newEvents.unshift({
          minute,
          type: 'FOUL',
          teamId: defTeam.club.id,
          playerName: marker.shortName,
          description: isTargetedHard
            ? `${marker.shortName} entra mais forte para intimidar ${passer.shortName} e o árbitro marca falta!`
            : markerPers.id === 'XERIFE'
            ? `Falta tática de ${marker.shortName} travando a saída de ${passer.shortName}.`
            : `Falta de ${marker.shortName} em ${passer.shortName} no meio-campo.`,
        });
      }

      if (Math.random() < (passerEnergy < 45 ? 0.16 : 0.04) && !atkTeam.injuredIds[passer.id]) {
        atkTeam.injuredIds[passer.id] = true;
        newInjuries.push({ clubId: atkTeam.club.id, playerId: passer.id });
        newEvents.unshift({
          minute,
          type: 'INJURY',
          teamId: atkTeam.club.id,
          playerName: passer.shortName,
          description: `Lesão! ${passer.shortName} sente dores após a dividida (Energia ${Math.round(passerEnergy)}%).`,
        });
        atkTeam.liveEnergy[passer.id] = 22;
      }

      motionKind = 'TACKLE_CLASH';
      motionDurationSec = 0.5;
      nextPhase = 'SET_PIECE_FREEKICK';
      triangleReturnId = null;
      dribbleChainCount = 0;
      postDribbleBoost = false;
      lastActionLabel = `Falta cobrada por ${atkTeam.club.identity.shortName}`;
    } else if (
      // Long-range shot opportunity: Bombardeiros & "Chutar de Longe" instruction trigger shots from outside the box!
      atkZone >= 50 &&
      atkZone < 70 &&
      passer.position !== 'ZAG' &&
      passer.position !== 'GOL' &&
      Math.random() <
        Math.max(
          0.012,
          (0.032 +
            defStyleP.concedeLongShots +
            defLineP.longShotAllow +
            (atkTeam.tactics.playStyle === 'TUDO_OU_NADA' || atkTeam.tactics.mentality === 'ULTRAOFENSIVO'
              ? 0.05
              : 0)) *
            passerPers.longShotBias *
            (atkPlan?.shotInstruction === 'LONG_SHOTS'
              ? 2.25
              : atkPlan?.shotInstruction === 'INSIDE_BOX'
              ? 0.4
              : 1)
        )
    ) {
      const fin = effStat(passer, 'fin', passerEnergy, atkTeam.club.morale);
      const pow = effStat(passer, 'fis', passerEnergy, atkTeam.club.morale);
      const gkAbility =
        effStat(defGk, 'def', defTeam.liveEnergy[defGk.id] ?? 90, defTeam.club.morale) * 0.62 +
        defGk.ovr * 0.38;
      atkTeam.stats.shots += 1;
      targetBallX = isHomeAtk ? 975 : 25;
      targetBallY = 242 + Math.random() * 116;
      ballArcHeight = passerPers.id === 'BOMBARDEIRO' ? 10 : 14;
      motionKind = 'SHOT_FLIGHT';
      motionDurationSec = passerPers.id === 'BOMBARDEIRO' ? 0.46 : 0.56;
      dribbleChainCount = 0;
      postDribbleBoost = false;

      const longGoalProb = Math.max(
        0.03,
        Math.min(
          0.23,
          0.07 +
            (fin * 0.68 + pow * 0.32 - gkAbility) * 0.007 +
            (passerPers.id === 'BOMBARDEIRO' ? 0.035 : 0)
        )
      );
      if (Math.random() < longGoalProb) {
        atkTeam.stats.shotsOnTarget += 1;
        if (isHomeAtk) homeGoals += 1;
        else awayGoals += 1;
        newScorers.push({ clubId: atkTeam.club.id, playerId: passer.id });
        newEvents.unshift({
          minute,
          type: 'GOAL',
          teamId: atkTeam.club.id,
          playerName: passer.shortName,
          description:
            passerPers.id === 'BOMBARDEIRO'
              ? `GOLAÇO DE LONGE! ${passer.name} solta um foguete característico de fora da área no ângulo de ${defGk.shortName}!`
              : `GOLAÇO DE FORA DA ÁREA! ${passer.name} aproveita o espaço na intermediária e solta uma bomba no ângulo de ${defGk.shortName}!`,
        });
        lastActionLabel = `Golaço de longe · ${passer.shortName}!`;
        nextPhase = 'GOAL_SCORED';
        lastGoalSide = isHomeAtk ? 'HOME' : 'AWAY';
        targetBallX = isHomeAtk ? 986 : 14;
        targetBallY = 264 + Math.random() * 72;
        motionDurationSec = 1.4;
      } else if (Math.random() < 0.54) {
        atkTeam.stats.shotsOnTarget += 1;
        defTeam.stats.saves += 1;
        newEvents.unshift({
          minute,
          type: 'SAVE',
          teamId: defTeam.club.id,
          playerName: defGk.shortName,
          description: `Bomba de longa distância de ${passer.shortName}, mas ${defGk.shortName} espalma seguro!`,
        });
        possessionSide = isHomeAtk ? 'AWAY' : 'HOME';
        nextPhase = 'BUILD_UP';
        nextCarrierId = defGk.id;
        controlSettleTicks = 1;
        targetBallX = isHomeAtk ? 945 : 55;
        targetBallY = 300;
        lastActionLabel = `${defGk.shortName} defende bomba de fora de ${passer.shortName}`;
      } else if (Math.random() < (passerPers.id === 'BOMBARDEIRO' ? 0.3 : 0.14)) {
        const postY = Math.random() < 0.5 ? 252 : 348;
        const postX = isHomeAtk ? 958 : 42;
        woodworkHitAt = { x: postX, y: postY, side: isHomeAtk ? 'RIGHT' : 'LEFT' };
        newEvents.unshift({
          minute,
          type: 'SAVE',
          teamId: atkTeam.club.id,
          playerName: passer.shortName,
          description: `NA TRAVE! Foguete de longe de ${passer.shortName} explode no travessão!`,
        });
        possessionSide = isHomeAtk ? 'AWAY' : 'HOME';
        nextPhase = 'BUILD_UP';
        nextCarrierId = defGk.id;
        controlSettleTicks = 1;
        targetBallX = isHomeAtk ? 945 : 55;
        targetBallY = 300;
        lastActionLabel = `NA TRAVE! Foguete de ${passer.shortName}!`;
      } else {
        possessionSide = isHomeAtk ? 'AWAY' : 'HOME';
        nextPhase = 'BUILD_UP';
        nextCarrierId = defGk.id;
        controlSettleTicks = 1;
        targetBallX = isHomeAtk ? 945 : 55;
        targetBallY = 300;
        lastActionLabel = `${passer.shortName} arrisca de longe, mas a bola passa raspando`;
      }
    } else {
      const isTransitionCounter =
        prev.phase === 'TRANSITION' &&
        (atkTeam.tactics.playStyle === 'CONTRA_ATAQUE_RAPIDO' ||
          atkTeam.tactics.playStyle === 'TRANSICAO_RAPIDA' ||
          atkFocusP.id === 'COUNTER');

      // ATTRIBUTE + PERSONALITY DRIVEN DRIBBLE PROPENSITY
      const isDefenderOrLowDri = passer.position === 'ZAG' || passer.position === 'GOL' || driStat < 72;
      const maxChains =
        passerPers.id === 'DRIBLADOR'
          ? 3
          : driStat >= 85
          ? 3
          : driStat >= 77
          ? 2
          : 1;
      let wCarry = 0;
      if (prev.dribbleChainCount < maxChains) {
        if (isDefenderOrLowDri) {
          wCarry = 5;
        } else if (driStat >= 86) {
          wCarry = 42;
        } else if (driStat >= 80) {
          wCarry = 28;
        } else {
          wCarry = 15;
        }
        wCarry = wCarry * atkStyleP.carryMult * atkFocusP.carryMult * passerPers.dribbleBias;
        if (isTransitionCounter && (velStat >= 78 || passerPers.id === 'VELOCISTA')) {
          wCarry *= 1.35 * passerPers.sprintBias;
        }
        if (prev.lastDecisionKind === 'CARRY' && driStat < 84 && passerPers.id !== 'DRIBLADOR') {
          wCarry = Math.max(3, wCarry - 10);
        }
      }

      // PASSING CIRCULATION vs SWITCH vs RECYCLE vs PROGRESSIVE FORWARD PASSES
      const baseTriangle =
        (36 + (isDefenderOrLowDri ? 16 : 0) + (prev.triangleReturnId ? 10 : 0)) *
        atkStyleP.triangleMult *
        atkPassP.triangleMult *
        passerPers.passVisionBias *
        (atkPlan?.shotInstruction === 'INSIDE_BOX' ? 1.24 : 1) *
        (1 + atkFormP.midfieldCtrl * 0.45);
      const wTriangle = isTransitionCounter ? baseTriangle * 0.58 : baseTriangle;

      const wSwitch = Math.max(
        2,
        ((pasStat > 77 ? 16 : 8) +
          (fromY < 180 || fromY > 420 ? 8 : 0) +
          (prev.lastDecisionKind === 'SWITCH' ? -10 : 0)) *
          atkStyleP.switchMult *
          atkPassP.switchMult *
          atkFocusP.switchMult *
          passerPers.switchBias *
          (1 + atkFormP.wingTransition * 0.6)
      );

      const underTightPressure = closestDefInfo.dist < 85 && atkZone < 45;
      const wRecycle =
        prev.lastDecisionKind === 'RECYCLE' || isTransitionCounter
          ? 0
          : (underTightPressure ? 14 : atkZone < 35 ? 6 : 2) *
            atkStyleP.recycleMult *
            atkMentP.recycleMult;

      const wForward =
        28 *
        atkStyleP.forwardMult *
        atkMentP.forwardMult *
        atkPassP.forwardMult *
        atkFocusP.forwardMult *
        (isTransitionCounter ? 1.45 : 1.0) *
        (1 + atkFormP.counterLaunchBonus * 0.8);

      const totalW = wCarry + wTriangle + wSwitch + wRecycle + wForward;
      let pickR = Math.random() * totalW;
      const dir = isHomeAtk ? 1 : -1;

      if ((pickR -= wCarry) <= 0) {
        // --- DRIBLE & CONDUÇÃO PROPORCIONAL AO ATRIBUTO DRI, VEL & PERSONALIDADE ---
        const spaceBehindDef =
          defStyleP.spaceBehindVulnerability +
          defMentP.spaceBehindRisk +
          (defTeam.tactics.defensiveLine === 'ADIANTADA' ? 0.14 : 0);
        const speedBreakawayBonus =
          (isTransitionCounter || atkFocusP.id === 'COUNTER' || passerPers.id === 'VELOCISTA') &&
          velStat >= 76
            ? (velStat - 72) * 0.48 * passerPers.sprintBias * (1 + spaceBehindDef * 2)
            : 0;
        const persDribbleEdge =
          (passerPers.id === 'DRIBLADOR' ? 4.5 : 0) -
          (markerPers.tackleAggression - 1) * 10 -
          (isManMarked ? 3.5 : 0) -
          (isTargetedHard ? 3.0 : 0) -
          (inLockedChannel ? 2.8 : 0);

        const duelProb = Math.max(
          0.32,
          Math.min(
            0.93,
            0.58 +
              (driStat * 0.72 +
                velStat * 0.28 +
                speedBreakawayBonus +
                persDribbleEdge -
                (markerDef * 0.58 + markerFis * 0.42)) *
                0.015
          )
        );
        const contested = effectiveDefDist < 135 || isManMarked || Math.random() < 0.45;
        const dribbleOk = !contested || Math.random() < duelProb;

        if (dribbleOk) {
          const carryX = isDefenderOrLowDri
            ? 32 + Math.random() * 24
            : ((isTransitionCounter || passerPers.id === 'VELOCISTA' ? 74 : 56) +
                Math.random() * 52) *
              (passerPers.id === 'VELOCISTA' ? 1.12 : 1.0);
          const isWinger = passer.position === 'PE' || passer.position === 'PD';
          const driftY = isWinger
            ? fromY < 300
              ? Math.random() < 0.62 ? -30 : 38
              : Math.random() < 0.62 ? 30 : -38
            : Math.random() * 64 - 32;

          targetBallX = Math.max(95, Math.min(905, fromX + dir * carryX));
          targetBallY = Math.max(54, Math.min(546, fromY + driftY));
          ballArcHeight = 1.5;
          motionKind = 'DRIBBLE_RUN';
          motionDurationSec = Math.max(
            0.36,
            (driStat >= 85 || passerPers.id === 'VELOCISTA' ? 0.5 : 0.62) * atkStyleP.tempoMult
          );
          lastDecisionKind = 'CARRY';
          triangleReturnId = null;
          dribbleChainCount = prev.dribbleChainCount + 1;
          postDribbleBoost =
            driStat >= 82 || passerPers.id === 'DRIBLADOR' || isTransitionCounter;

          if ((targetBallY <= 56 || targetBallY >= 544) && Math.random() < 0.24) {
            throwInSideY = targetBallY <= 56 ? 'TOP' : 'BOTTOM';
            targetBallY = throwInSideY === 'TOP' ? 30 : 570;
            nextPhase = 'SET_PIECE_THROWIN';
            motionKind = 'SET_PIECE';
            dribbleChainCount = 0;
            postDribbleBoost = false;
            newEvents.unshift({
              minute,
              type: 'THROWIN',
              teamId: atkTeam.club.id,
              playerName: passer.shortName,
              description: `Bola pela linha lateral após disputa de ${passer.shortName} com ${marker.shortName}.`,
            });
            lastActionLabel = `Lateral para ${atkTeam.club.identity.shortName}`;
          } else {
            const nextZone = isHomeAtk ? targetBallX / 10 : (1000 - targetBallX) / 10;
            nextPhase = nextZone >= 70 ? 'ATTACK_BOX' : 'TRANSITION';
            lastActionLabel = isTransitionCounter
              ? `Contra-ataque veloz! ${passer.shortName} arranca em velocidade no espaço aberto!`
              : driStat >= 84
              ? `${passer.shortName} acelera no drible, deixa ${marker.shortName} para trás e quebra a linha!`
              : `${passer.shortName} conduz a bola buscando linha de passe`;
          }
        } else {
          possessionSide = isHomeAtk ? 'AWAY' : 'HOME';
          nextCarrierId = marker.id;
          duelDefenderId = marker.id;
          controlSettleTicks = 1;
          triangleReturnId = null;
          dribbleChainCount = 0;
          postDribbleBoost = false;
          targetBallX = fromX;
          targetBallY = fromY;
          motionKind = 'TACKLE_CLASH';
          motionDurationSec = 0.45;
          nextPhase = 'TRANSITION';
          lastActionLabel = `${marker.shortName} dá o bote certeiro na dividida e desarma ${passer.shortName}!`;
        }
      } else if ((pickR -= wTriangle) <= 0) {
        // --- TROCA DE PASSES CURTOS & TRIANGULAÇÕES ---
        const candidates = atkPlayers.filter((p) => p.id !== passer.id && p.position !== 'GOL');
        const returnPartner = prev.triangleReturnId
          ? candidates.find((p) => {
              if (p.id !== prev.triangleReturnId) return false;
              const retPos = getLiveCoord(prev, p.id, fromX, fromY);
              return isHomeAtk ? retPos.x > fromX + 12 : retPos.x < fromX - 12;
            })
          : undefined;

        const receiver =
          returnPartner && Math.random() < (atkStyleP.oneTouchCapable ? 0.56 : 0.42)
            ? returnPartner
            : pickWeightedPlayer(candidates, (p) => {
                if (p.position === 'ZAG' && atkZone >= 45) return 0.01;
                if (p.id === prev.lastAssisterId && candidates.length > 3) return 0.08;
                const rPos = getLiveCoord(prev, p.id, fromX, fromY);
                const dist = Math.hypot(rPos.x - fromX, rPos.y - fromY);
                const prox = dist < 230 ? 2.3 : dist < 380 ? 1.2 : 0.4;
                const forwardBonus = (isHomeAtk ? rPos.x > fromX - 25 : rPos.x < fromX + 25) ? 1.6 : 0.45;
                let w = (p.stats.pas + p.stats.dri) * prox * forwardBonus;
                if (['MC', 'MEI', 'VOL'].includes(p.position)) w *= 1.55;
                if (['PE', 'PD', 'ATA'].includes(p.position) && atkZone > 42) w *= 1.45;
                if (atkFocusP.id === 'LEFT' && (p.position === 'PE' || p.position === 'LE')) w *= 1.65;
                if (atkFocusP.id === 'RIGHT' && (p.position === 'PD' || p.position === 'LD')) w *= 1.65;
                if (atkFocusP.id === 'CENTER' && (p.position === 'MEI' || p.position === 'MC' || p.position === 'ATA')) w *= 1.65;
                if (p.position === 'ZAG' && atkZone >= 38) w *= 0.2;
                return w;
              });

        const aim = aimPassAtReceiver(
          prev,
          receiver,
          fromX,
          fromY,
          isHomeAtk,
          atkPassP.leadPx,
          atkStyleP.tempoMult
        );
        atkTeam.stats.passesAttempted += 1;
        const missingDefBonus = defTeam.onPitchIds.filter((id) => id === null).length * 4;
        // Tiki-Taka fragility if passer lacks technical skill/stamina against strong compact block
        const tikiFragilityPenalty =
          atkTeam.tactics.playStyle === 'TIKI_TAKA' && (pasStat < 73 || passerEnergy < 54)
            ? -6
            : 0;
        const pressCutPenalty =
          defPressP.pressMod * 0.4 +
          defStyleP.pressBonus * 0.35 +
          defFormP.centralShield * 10 +
          (isManMarked ? 4.5 : 0) +
          (inLockedChannel ? 3.5 : 0);

        const shortProb = Math.max(
          0.8,
          Math.min(
            0.98,
            0.9 +
              (pasStat +
                atkStyleP.passAccBonus +
                atkPassP.passAccBonus +
                (passerPers.id === 'MAESTRO' ? 4.5 : 0) +
                tikiFragilityPenalty -
                markerDef -
                pressCutPenalty +
                missingDefBonus) *
                0.0048
          )
        );

        dribbleChainCount = 0;
        if (Math.random() < shortProb) {
          atkTeam.stats.passesCompleted += 1;
          targetBallX = aim.x;
          targetBallY = aim.y;
          ballArcHeight = 2.5;
          motionKind = 'PASS_FLIGHT';
          motionDurationSec = aim.durationSec;
          lastAssisterId = passer.id;
          triangleReturnId =
            passer.position === 'ZAG' || passer.position === 'GOL' ? null : passer.id;
          nextCarrierId = receiver.id;
          controlSettleTicks =
            atkStyleP.oneTouchCapable || passerPers.id === 'MAESTRO' ? 0 : 1;
          lastDecisionKind = 'TRIANGLE';
          const nextZone = isHomeAtk ? targetBallX / 10 : (1000 - targetBallX) / 10;
          nextPhase = nextZone >= 70 ? 'ATTACK_BOX' : 'BUILD_UP';
          lastActionLabel = returnPartner
            ? `Tabela rápida! ${passer.shortName} devolve de primeira para ${receiver.shortName}`
            : `Circulação: ${passer.shortName} toca curto para ${receiver.shortName}`;
        } else {
          const interceptor = findClosestToSegment(prev, defPlayers, fromX, fromY, aim.x, aim.y);
          possessionSide = isHomeAtk ? 'AWAY' : 'HOME';
          nextCarrierId = interceptor.player.id;
          duelDefenderId = interceptor.player.id;
          controlSettleTicks = 1;
          triangleReturnId = null;
          postDribbleBoost = false;
          targetBallX = interceptor.projX;
          targetBallY = interceptor.projY;
          motionKind = 'INTERCEPT_CUT';
          motionDurationSec = 0.48;
          nextPhase = 'TRANSITION';
          lastActionLabel = `${interceptor.player.shortName} lê a linha de passe e intercepta!`;
        }
      } else if ((pickR -= wSwitch) <= 0) {
        const targetSideTop = fromY > 300;
        const wingTargets = atkPlayers.filter(
          (p) => p.id !== passer.id && p.position !== 'GOL' && p.position !== 'ZAG'
        );
        const receiver = pickWeightedPlayer(
          wingTargets.length > 0 ? wingTargets : atkPlayers.filter((p) => p.id !== passer.id),
          (p) => {
            const rPos = getLiveCoord(prev, p.id, fromX, targetSideTop ? 120 : 480);
            const onOppositeFlank = targetSideTop ? rPos.y < 270 : rPos.y > 330;
            const flankWeight = onOppositeFlank ? 3.2 : 0.4;
            let w = (['PE', 'PD', 'LE', 'LD'].includes(p.position) ? p.stats.vel * 2.0 : p.stats.pas) * flankWeight;
            if (atkFocusP.id === 'LEFT' && (p.position === 'PE' || p.position === 'LE')) w *= 1.85;
            if (atkFocusP.id === 'RIGHT' && (p.position === 'PD' || p.position === 'LD')) w *= 1.85;
            return w;
          }
        );
        const aim = aimPassAtReceiver(
          prev,
          receiver,
          fromX,
          fromY,
          isHomeAtk,
          18,
          atkStyleP.tempoMult
        );
        atkTeam.stats.passesAttempted += 1;
        const switchProb = Math.max(
          0.74,
          Math.min(
            0.94,
            0.84 + (pasStat + atkStyleP.passAccBonus - markerDef) * 0.0055
          )
        );

        dribbleChainCount = 0;
        postDribbleBoost = false;
        if (Math.random() < switchProb) {
          atkTeam.stats.passesCompleted += 1;
          targetBallX = aim.x;
          targetBallY = aim.y;
          ballArcHeight = 14;
          motionKind = 'PASS_FLIGHT';
          motionDurationSec = aim.durationSec;
          lastAssisterId = passer.id;
          triangleReturnId = null;
          nextCarrierId = receiver.id;
          controlSettleTicks = 1;
          lastDecisionKind = 'SWITCH';
          const nextZone = isHomeAtk ? targetBallX / 10 : (1000 - targetBallX) / 10;
          nextPhase = nextZone >= 70 ? 'ATTACK_BOX' : 'TRANSITION';
          lastActionLabel = `${passer.shortName} inverte o jogo com precisão para ${receiver.shortName}`;
        } else {
          const interceptor = findClosestToSegment(prev, defPlayers, fromX, fromY, aim.x, aim.y);
          possessionSide = isHomeAtk ? 'AWAY' : 'HOME';
          nextCarrierId = interceptor.player.id;
          duelDefenderId = interceptor.player.id;
          controlSettleTicks = 1;
          triangleReturnId = null;
          targetBallX = interceptor.projX;
          targetBallY = interceptor.projY;
          motionKind = 'INTERCEPT_CUT';
          motionDurationSec = 0.52;
          nextPhase = 'TRANSITION';
          lastActionLabel = `${interceptor.player.shortName} antecipa e corta a inversão de ${passer.shortName}`;
        }
      } else if ((pickR -= wRecycle) <= 0) {
        const backCandidates = atkPlayers.filter(
          (p) => p.id !== passer.id && p.id !== prev.lastAssisterId && p.position !== 'GOL'
        );
        const pool = backCandidates.length > 0 ? backCandidates : atkPlayers.filter((p) => p.id !== passer.id);
        const receiver = pickWeightedPlayer(pool, (p) =>
          ['VOL', 'MC', 'ZAG'].includes(p.position) ? p.stats.pas * 2 : 12
        );
        const aim = aimPassAtReceiver(prev, receiver, fromX, fromY, isHomeAtk, 0, atkStyleP.tempoMult);
        atkTeam.stats.passesAttempted += 1;
        atkTeam.stats.passesCompleted += 1;
        targetBallX = aim.x;
        targetBallY = aim.y;
        ballArcHeight = 2.5;
        motionKind = 'PASS_FLIGHT';
        motionDurationSec = aim.durationSec;
        lastAssisterId = passer.id;
        triangleReturnId = null;
        dribbleChainCount = 0;
        postDribbleBoost = false;
        nextCarrierId = receiver.id;
        controlSettleTicks = 1;
        lastDecisionKind = 'RECYCLE';
        nextPhase = 'BUILD_UP';
        lastActionLabel = `${passer.shortName} recua com paciência para ${receiver.shortName} reorganizar`;
      } else {
        // Progressive Medium/Long Pass or Counter Launch
        const useLongPass =
          Math.random() < atkPassP.longPassProb ||
          atkTeam.tactics.playStyle === 'JOGO_DIRETO' ||
          isTransitionCounter;
        const missingDefBonus = defTeam.onPitchIds.filter((id) => id === null).length * 4;

        const receiver = pickWeightedPlayer(
          atkPlayers.filter((p) => p.id !== passer.id && p.position !== 'GOL'),
          (p) => {
            if (p.position === 'ZAG') return 0.01;
            const rPos = getLiveCoord(prev, p.id, fromX + dir * 100, fromY);
            const isAhead = isHomeAtk ? rPos.x > fromX + 15 : rPos.x < fromX - 15;
            let w =
              (p.stats.pas + p.stats.vel * (isTransitionCounter ? 1.45 : 1.0)) *
              (isAhead ? 2.25 : 0.42);
            if (['ATA', 'PE', 'PD', 'MEI'].includes(p.position)) w *= 1.6;
            if (atkFocusP.id === 'LEFT' && (p.position === 'PE' || p.position === 'LE')) w *= 1.95;
            if (atkFocusP.id === 'RIGHT' && (p.position === 'PD' || p.position === 'LD')) w *= 1.95;
            if (atkFocusP.id === 'CENTER' && (p.position === 'MEI' || p.position === 'ATA')) w *= 1.85;
            if (atkFocusP.id === 'COUNTER' && ['ATA', 'PE', 'PD'].includes(p.position)) w *= 1.75;
            return w;
          }
        );

        const aim = aimPassAtReceiver(
          prev,
          receiver,
          fromX,
          fromY,
          isHomeAtk,
          useLongPass ? Math.max(22, atkPassP.leadPx) : atkPassP.leadPx,
          atkStyleP.tempoMult
        );

        atkTeam.stats.passesAttempted += 1;
        const postDribbleKeyPassBonus = prev.postDribbleBoost ? 7 : 0;
        const throughBallBlockPenalty =
          (defLineP.throughBallBlock + defStyleP.throughBallBlock + defFormP.centralShield * 0.45) * 18;
        const speedCounterPassBonus =
          isTransitionCounter && receiver.stats.vel >= 78 && defTeam.tactics.defensiveLine === 'ADIANTADA'
            ? 8
            : 0;

        const successProb = Math.max(
          0.65,
          Math.min(
            0.96,
            0.81 +
              (pasStat * 0.72 +
                driStat * 0.28 +
                atkPassP.passAccBonus +
                atkStyleP.passAccBonus +
                (passerPers.id === 'MAESTRO' ? 5.5 : 0) +
                speedCounterPassBonus -
                markerDef -
                defPressP.pressMod * 0.45 -
                (isManMarked ? 4.5 : 0) -
                (inLockedChannel ? 4.0 : 0) -
                throughBallBlockPenalty +
                missingDefBonus +
                postDribbleKeyPassBonus) *
                0.0055
          )
        );

        dribbleChainCount = 0;
        const offsideCheck = checkOffsideOnPass(
          prev,
          defPlayers,
          passer,
          receiver,
          fromX,
          aim.x,
          isHomeAtk,
          defTeam
        );

        if (offsideCheck.offside) {
          atkTeam.stats.offsides += 1;
          possessionSide = isHomeAtk ? 'AWAY' : 'HOME';
          // Pick closest defending ZAG/LE/LD/VOL to visibly run and fetch the ball at the offside spot
          const spotY = Math.max(58, Math.min(542, aim.y));
          const defOutfield = defPlayers.filter(
            (p) => p.position !== 'GOL' && ['ZAG', 'LE', 'LD', 'VOL'].includes(p.position)
          );
          const fetcher =
            (isHomeAtk && offsideCheck.spotX > 880) || (!isHomeAtk && offsideCheck.spotX < 120)
              ? defGk
              : findClosestFieldPlayer(
                  prev,
                  defOutfield.length > 0 ? defOutfield : defPlayers,
                  offsideCheck.spotX,
                  spotY
                ).player;

          nextCarrierId = fetcher.id;
          duelDefenderId = fetcher.id;
          controlSettleTicks = 0;
          lastAssisterId = null;
          triangleReturnId = null;
          postDribbleBoost = false;
          targetBallX = offsideCheck.spotX;
          targetBallY = spotY;
          ballArcHeight = 4;
          motionKind = 'SET_PIECE';
          motionDurationSec = 1.35;
          nextPhase = 'OFFSIDE';
          newEvents.unshift({
            minute,
            type: 'OFFSIDE',
            teamId: atkTeam.club.id,
            playerName: receiver.shortName,
            description: `Impedimento! Bandeira levantada para ${receiver.shortName} (${atkTeam.club.identity.sigla}). ${fetcher.shortName} busca a bola para cobrar.`,
          });
          lastActionLabel = `IMPEDIMENTO! Bandeirinha ergue a bandeira e ${fetcher.shortName} vai buscar a bola`;
        } else if (Math.random() < successProb) {
          atkTeam.stats.passesCompleted += 1;
          targetBallX = aim.x;
          targetBallY = aim.y;
          ballArcHeight = useLongPass ? Math.max(11, atkPassP.arcBonus) : 4 + atkPassP.arcBonus * 0.5;
          motionKind = 'PASS_FLIGHT';
          motionDurationSec = aim.durationSec;
          lastAssisterId = passer.id;
          triangleReturnId = null;
          nextCarrierId = receiver.id;
          controlSettleTicks = isTransitionCounter ? 0 : 1;
          lastDecisionKind = 'FORWARD';
          const nextZone = isHomeAtk ? targetBallX / 10 : (1000 - targetBallX) / 10;
          nextPhase = nextZone >= 70 ? 'ATTACK_BOX' : 'TRANSITION';
          lastActionLabel = isTransitionCounter
            ? `Ligação rápida de ${passer.shortName} lançando ${receiver.shortName} nas costas da defesa!`
            : prev.postDribbleBoost
            ? `${passer.shortName} limpa o marcador e acha belo passe para ${receiver.shortName}!`
            : useLongPass
            ? `${passer.shortName} lança longo buscando ${receiver.shortName}`
            : `${passer.shortName} aciona ${receiver.shortName} entrelinhas`;
        } else {
          const interceptor = findClosestToSegment(prev, defPlayers, fromX, fromY, aim.x, aim.y);
          possessionSide = isHomeAtk ? 'AWAY' : 'HOME';
          nextCarrierId = interceptor.player.id;
          duelDefenderId = interceptor.player.id;
          controlSettleTicks = 1;
          lastAssisterId = null;
          triangleReturnId = null;
          postDribbleBoost = false;
          targetBallX = interceptor.projX;
          targetBallY = interceptor.projY;
          motionKind = 'INTERCEPT_CUT';
          motionDurationSec = 0.5;
          nextPhase = 'TRANSITION';
          lastActionLabel = `${interceptor.player.shortName} fecha a linha de passe e intercepta!`;
        }
      }
    }
  }

  // Compute live offside lines (second-to-last defender X for both sides) for the linesmen
  const computeLineX = (team: LiveTeamState, isHomeDef: boolean) => {
    const fieldDefs = getOnPitchPlayers(team).filter((p) => p.position !== 'GOL');
    if (fieldDefs.length === 0) return isHomeDef ? 250 : 750;
    let deepest = isHomeDef ? Infinity : -Infinity;
    for (const d of fieldDefs) {
      const pos = prev.playerLivePos[d.id];
      const x = pos ? pos.x : isHomeDef ? 250 : 750;
      if (isHomeDef ? x < deepest : x > deepest) deepest = x;
    }
    return Math.max(70, Math.min(930, deepest));
  };

  const nextState: TacticalMatchState = {
    ...prev,
    minuteFloat: nextMinuteFloat,
    phase: nextPhase,
    possessionSide,
    carrierId: nextCarrierId,
    lastAssisterId,
    triangleReturnId,
    controlSettleTicks,
    lastDecisionKind,
    throwInSideY,
    motionKind,
    motionFromX: fromX,
    motionFromY: fromY,
    motionDurationSec,
    duelDefenderId,
    dribbleChainCount,
    postDribbleBoost,
    targetBallX,
    targetBallY,
    ballArcHeight,
    offsideLineHomeX: computeLineX(home, true),
    offsideLineAwayX: computeLineX(away, false),
    lastGoalSide,
    woodworkHitAt,
    homeGoals,
    awayGoals,
    home,
    away,
    events: newEvents,
    scorers: newScorers,
    yellows: newYellows,
    reds: newReds,
    injuries: newInjuries,
    lastActionLabel,
    aiLastCheckMinute,
  };

  // Refresh canonical player coordinates when running instant simulation without 3D physics
  if (syncLivePos) {
    const nextPositions = computeTargetPositions(nextState);
    const updatedLivePos: Record<string, { x: number; y: number }> = { ...prev.playerLivePos };
    nextPositions.homePositions.forEach((p) => {
      if (p) updatedLivePos[p.player.id] = { x: p.x, y: p.y };
    });
    nextPositions.awayPositions.forEach((p) => {
      if (p) updatedLivePos[p.player.id] = { x: p.x, y: p.y };
    });
    nextState.playerLivePos = updatedLivePos;
  }

  return nextState;
}

export function resolveNextShootoutKick(
  prev: TacticalMatchState
): TacticalMatchState {
  if (!prev.shootout.active || prev.shootout.finished) return prev;

  const side = prev.shootout.turnSide;
  const atkTeam = side === 'HOME' ? prev.home : prev.away;
  const defTeam = side === 'HOME' ? prev.away : prev.home;

  const attemptsList =
    side === 'HOME' ? prev.shootout.homeAttempts : prev.shootout.awayAttempts;
  const round = attemptsList.length + 1;

  const kickers = getOnPitchPlayers(atkTeam)
    .filter((p) => p.position !== 'GOL')
    .sort(
      (a, b) =>
        effStat(b, 'fin', atkTeam.liveEnergy[b.id] ?? 80, atkTeam.club.morale) -
        effStat(a, 'fin', atkTeam.liveEnergy[a.id] ?? 80, atkTeam.club.morale)
    );
  const kicker =
    kickers[(round - 1) % Math.max(1, kickers.length)] || getOnPitchPlayers(atkTeam)[0];
  const gk = getGoalkeeper(defTeam);

  const kickerFin = effStat(
    kicker,
    'fin',
    atkTeam.liveEnergy[kicker.id] ?? 75,
    atkTeam.club.morale
  );
  const gkAbility =
    effStat(gk, 'def', defTeam.liveEnergy[gk.id] ?? 90, defTeam.club.morale) * 0.55 +
    gk.ovr * 0.45;

  const convProb = Math.max(0.54, Math.min(0.9, 0.75 + (kickerFin - gkAbility) * 0.009));
  const roll = Math.random();
  const scored = roll < convProb;
  const saved = !scored && Math.random() < 0.72;
  const corners: ('LEFT' | 'CENTER' | 'RIGHT')[] = ['LEFT', 'CENTER', 'RIGHT'];
  const targetCorner = corners[Math.floor(Math.random() * corners.length)];

  const attempt: ShootoutAttempt = {
    round,
    teamSide: side,
    kickerName: kicker.shortName,
    gkName: gk.shortName,
    scored,
    saved,
    targetCorner,
  };

  const nextHomeAttempts =
    side === 'HOME' ? [...prev.shootout.homeAttempts, attempt] : prev.shootout.homeAttempts;
  const nextAwayAttempts =
    side === 'AWAY' ? [...prev.shootout.awayAttempts, attempt] : prev.shootout.awayAttempts;

  const nextHomeScore = prev.shootout.homeScore + (side === 'HOME' && scored ? 1 : 0);
  const nextAwayScore = prev.shootout.awayScore + (side === 'AWAY' && scored ? 1 : 0);

  let finished = false;
  let winnerSide: 'HOME' | 'AWAY' | null = null;
  const hLen = nextHomeAttempts.length;
  const aLen = nextAwayAttempts.length;

  if (hLen <= 5 && aLen <= 5) {
    const hRem = 5 - hLen;
    const aRem = 5 - aLen;
    if (nextHomeScore > nextAwayScore + aRem) {
      finished = true;
      winnerSide = 'HOME';
    } else if (nextAwayScore > nextHomeScore + hRem) {
      finished = true;
      winnerSide = 'AWAY';
    } else if (hLen === 5 && aLen === 5 && nextHomeScore !== nextAwayScore) {
      finished = true;
      winnerSide = nextHomeScore > nextAwayScore ? 'HOME' : 'AWAY';
    }
  } else if (hLen === aLen && nextHomeScore !== nextAwayScore) {
    finished = true;
    winnerSide = nextHomeScore > nextAwayScore ? 'HOME' : 'AWAY';
  }

  const eventDesc = scored
    ? `Pênalti (${atkTeam.club.identity.sigla}): ${kicker.shortName} CONVERTE! (${nextHomeScore} x ${nextAwayScore})`
    : saved
    ? `Pênalti (${atkTeam.club.identity.sigla}): ${gk.shortName} DEFENDE a cobrança de ${kicker.shortName}!`
    : `Pênalti (${atkTeam.club.identity.sigla}): ${kicker.shortName} manda para fora!`;

  const nextEvents: MatchEvent[] = [
    {
      minute: 90,
      type: 'SHOOTOUT',
      teamId: atkTeam.club.id,
      playerName: kicker.shortName,
      description: eventDesc,
    },
    ...prev.events,
  ];

  return {
    ...prev,
    events: nextEvents,
    lastActionLabel: eventDesc,
    shootout: {
      active: true,
      finished,
      turnSide: side === 'HOME' ? 'AWAY' : 'HOME',
      homeScore: nextHomeScore,
      awayScore: nextAwayScore,
      homeAttempts: nextHomeAttempts,
      awayAttempts: nextAwayAttempts,
      winnerSide,
    },
  };
}
