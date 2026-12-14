export type Position =
  | 'GOL'
  | 'ZAG'
  | 'LD'
  | 'LE'
  | 'VOL'
  | 'MC'
  | 'MEI'
  | 'PD'
  | 'PE'
  | 'ATA';

export type PositionGroup = 'GOL' | 'DEF' | 'MEI' | 'ATA';

export type CompetitionType = 'BRASILEIRAO' | 'CHAMPIONS' | 'LIBERTADORES';

export type RoomFormat =
  | 'PONTOS_CORRIDOS'
  | 'MATA_MATA'
  | 'PONTOS_CORRIDOS_G4_MATA_MATA';

export type ScheduleMode = 'FIXED_TIMES' | 'TRAINING_3MIN';

export type MatchEntryMode = 'IMMEDIATE' | 'SCHEDULED';

export type MarketRule = 'EVERY_3_ROUNDS_20_TO_09' | 'ALWAYS_OPEN';

export type ShieldShape =
  | 'classic'
  | 'crest'
  | 'diamond'
  | 'round'
  | 'crown_shield'
  | 'hexagon'
  | 'banner'
  | 'modern_v';

export type ShieldIcon =
  | 'crown'
  | 'star'
  | 'bolt'
  | 'trophy'
  | 'ball'
  | 'stripes'
  | 'shield_cross'
  | 'eagle'
  | 'lion'
  | 'flame'
  | 'anchor'
  | 'sword'
  | 'wings'
  | 'none';

export type ShieldPattern =
  | 'diagonal'
  | 'solid'
  | 'half_vertical'
  | 'half_horizontal'
  | 'stripes_vertical'
  | 'stripes_horizontal'
  | 'sash'
  | 'chevron'
  | 'quartered';

export type ShieldBorderStyle = 'single' | 'double' | 'thick' | 'minimal';
export type ShieldBannerStyle = 'ribbon' | 'pill' | 'top_arch' | 'none';
export type ShieldTopOrnament = 'none' | 'crown' | 'laurel';

export type KitPattern = 'solid' | 'diagonal' | 'vertical_stripes' | 'hoops' | 'shoulders';

export interface ClubIdentity {
  fullName: string;   // 1º nome completo (ex: Champions Futebol Clube)
  shortName: string;  // 2º nome na tabela (ex: CHAMPIONS)
  sigla: string;      // Sigla 3 letras (ex: CHA)
  crest: {
    shape: ShieldShape;
    icon: ShieldIcon;
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    pattern?: ShieldPattern;
    borderStyle?: ShieldBorderStyle;
    bannerStyle?: ShieldBannerStyle;
    bannerColor?: string;
    siglaColor?: string;
    starsCount?: number;
    topOrnament?: ShieldTopOrnament;
  };
  homeKit: {
    shirtPrimary: string;
    shirtSecondary: string;
    shortsColor: string;
    pattern: KitPattern;
  };
  awayKit: {
    shirtPrimary: string;
    shirtSecondary: string;
    shortsColor: string;
    pattern: KitPattern;
  };
}

export interface PlayerStats {
  vel: number;
  fin: number;
  pas: number;
  dri: number;
  def: number;
  fis: number;
}

export interface Player {
  id: string;
  name: string;
  shortName: string;
  number: number;
  nationality: string;
  realClub: string;
  realClubCode: string;
  competition: 'BRASILEIRAO' | 'CHAMPIONS';
  position: Position;
  secondaryPositions?: Position[];
  ovr: number;
  age: number;
  energy: number; // 0-100
  morale: number; // 0-100
  valueM: number; // R$ in millions
  stats: PlayerStats;
  yellowCards: number;
  redCards: number;
  suspendedRounds: number;
  injuredRounds: number;
  goalsScored: number;
  assists: number;
  isYouthProspect?: boolean;
  prospectRoundsLeft?: number;
  prospectTargetOvr?: number;
  prospectTotalRounds?: number;
}

export type PlayStyleId =
  | 'CONTRA_ATAQUE_RAPIDO'
  | 'POSSE_DE_BOLA'
  | 'PRESSAO_ALTA'
  | 'TIKI_TAKA'
  | 'JOGO_DIRETO'
  | 'LINHA_BAIXA'
  | 'ALAS_OFENSIVOS'
  | 'TRANSICAO_RAPIDA'
  | 'CONTROLE_DE_RITMO'
  | 'TUDO_OU_NADA';

export type Mentality = 'RETRANCA' | 'DEFENSIVO' | 'EQUILIBRADO' | 'OFENSIVO' | 'ULTRAOFENSIVO';
export type PressureLevel = 'BAIXA' | 'MEDIA' | 'ALTA';
export type DefensiveLine = 'RECUADA' | 'EQUILIBRADA' | 'ADIANTADA';
export type PassingStyle = 'CURTO' | 'MISTO' | 'LONGO';

export type TeamSizeMode = 5 | 11;

export type FormationId =
  | '4-3-3 Ofensivo'
  | '4-4-2 Clássico'
  | '4-2-3-1'
  | '3-5-2'
  | '5-3-2'
  | '4-1-4-1'
  | '2-1-1 (4+1)'
  | '1-2-1 (4+1)'
  | '2-2 (4+1)'
  | '1-1-2 (4+1)'
  | '3-1 (4+1)';

export type AttackFocus = 'BALANCED' | 'LEFT' | 'RIGHT' | 'CENTER' | 'COUNTER';
export type SetPieceMode = 'NORMAL' | 'AERIAL' | 'SHORT';

export type ManMarkIntensity = 'PRESS_ALL_GAME' | 'HARD_TACKLE';
export type ChannelLock = 'NONE' | 'LEFT' | 'CENTER' | 'RIGHT';
export type ShotInstruction = 'BALANCED' | 'LONG_SHOTS' | 'INSIDE_BOX';
export type TeamTackleIntensity = 'CAUTIOUS' | 'NORMAL' | 'HARD';

export interface OpponentManMarkRule {
  targetPlayerId: string;
  markerPlayerId: string;
  intensity: ManMarkIntensity;
}

export interface OpponentTacticalPlan {
  targetOpponentId?: string;
  manMarks?: OpponentManMarkRule[];
  hardTacklePlayerIds?: string[];
  lockChannel?: ChannelLock;
  shotInstruction?: ShotInstruction;
  tackleIntensity?: TeamTackleIntensity;
  offsideTrap?: boolean;
}

export interface TeamTactics {
  formation: FormationId;
  playStyle: PlayStyleId;
  mentality: Mentality;
  pressure: PressureLevel;
  defensiveLine: DefensiveLine;
  passingStyle: PassingStyle;
  attackFocus?: AttackFocus;
  setPieceMode?: SetPieceMode;
  setPieceTakerId?: string;
  opponentPlan?: OpponentTacticalPlan;
}

export interface ScoutAssignment {
  id: string;
  scoutName: string;
  tier: 'REGIONAL' | 'NACIONAL' | 'INTERNACIONAL';
  costM: number;
  roundsRemaining: number;
  totalRounds: number;
  targetPosition: PositionGroup | 'ALL';
  completed: boolean;
  discoveredPlayerId?: string;
}

export interface Club {
  id: string;
  roomId: string;
  isUser: boolean;
  managerName: string;
  managerCode: string;
  identity: ClubIdentity;
  budgetM: number; // Caixa em R$ Milhões (compartilhado entre leilão, mercado, treino, olheiros)
  morale: number;
  starterIds: string[]; // 11 ids (or 5 ids in 4+1 mode)
  benchIds: string[];   // up to 7 ids
  reserveIds: string[]; // remaining squad
  players: Player[];
  tactics: TeamTactics;
  scouts: ScoutAssignment[];
  points: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  form: ('V' | 'E' | 'D')[];
  trainedThisRound: number;
  winStreak?: number;
  bestWinStreak?: number;
  cleanSheets?: number;
  managerXp?: number;
  claimedMissionIds?: string[];
  stylesWonWith?: PlayStyleId[];
}

export interface MatchEvent {
  minute: number;
  type:
    | 'GOAL'
    | 'YELLOW'
    | 'RED'
    | 'INJURY'
    | 'SAVE'
    | 'SUBSTITUTION'
    | 'KICKOFF'
    | 'FULLTIME'
    | 'FOUL'
    | 'PENALTY'
    | 'OFFSIDE'
    | 'CORNER'
    | 'FREE_KICK'
    | 'THROWIN'
    | 'CROSS'
    | 'SHOOTOUT';
  teamId: string;
  playerName?: string;
  assistName?: string;
  description: string;
}

export interface MatchFixture {
  id: string;
  roomId: string;
  round: number;
  stageLabel?: string; // e.g. 'Rodada 2', 'Quartas', 'Semifinal', 'Final'
  isKnockout?: boolean;
  homeClubId: string;
  awayClubId: string;
  homeGoals: number | null;
  awayGoals: number | null;
  penaltyHomeGoals?: number | null;
  penaltyAwayGoals?: number | null;
  status: 'SCHEDULED' | 'READY' | 'LIVE' | 'FINISHED';
  scheduledTimeLabel: string; // e.g. "15:00" or "Em 3 min"
  events: MatchEvent[];
}

export interface MarketListing {
  id: string;
  roomId: string;
  player: Player;
  sellerClubId: string | null; // null = Mercado Livre
  sellerName: string;
  priceM: number;
  createdAt: number;
}

export interface CardAuctionLot {
  id: string;
  tierLabel: 'LENDA' | 'CRAQUE' | 'PROMESSA';
  player: Player;
  currentBidM: number;
  leadingClubId: string | null;
  leadingName: string;
  secondsLeft: number;
  resolved: boolean;
}

export interface AuctionState {
  isOpen: boolean;
  mode: 'CARD_1V1';
  expressMode?: boolean;
  startTimeLabel: string;
  durationMinutes: number; // default 45
  secondsRemaining: number; // 45 * 60 = 2700
  finalized: boolean;
  cardLots: CardAuctionLot[];
  activeCardIndex: number;
}

export interface RoomMember {
  userCode: string;
  userName: string;
  clubId: string;
  addedDirectlyByOwner: boolean;
  joinedAt: number;
}

export interface Room {
  id: string;
  name: string;
  roomNumber?: number; // 1..6 for official Brasileirão rooms
  isOfficialBrasileiraoCycle: boolean;
  competition: 'BRASILEIRAO' | 'CHAMPIONS';
  format: RoomFormat;
  scheduleMode: ScheduleMode;
  fixedTimes: string[]; // e.g., ["10:00", "15:00", "19:00"]
  matchEntryMode: MatchEntryMode;
  matchDurationMinutes: 5 | 10 | 3; // 5 or 10 normal, 3 training
  marketRule: MarketRule;
  auctionStartTime: string; // e.g., "09:00"
  maxClubs: number;
  teamSize?: TeamSizeMode; // 11 (10+1) default or 5 (4+1)
  startingBudgetM?: number;
  currentRound: number;
  totalRounds: number;
  status: 'AUCTION' | 'IN_PROGRESS' | 'KNOCKOUT' | 'FINISHED';
  nextTickAt: number; // timestamp for 3-min training or scheduled trigger
  matchAlertActive: boolean; // triggers "Sua partida começou! [Entrar na Partida]"
  createdByCode: string;
  createdByName: string;
  members: RoomMember[];
  clubs: Club[];
  fixtures: MatchFixture[];
  marketListings: MarketListing[];
  auction: AuctionState;
  knockoutRound?: 'QUARTAS' | 'SEMI' | 'FINAL' | 'DONE';
  championClubId?: string;
  inviteCode?: string;
  isMultiplayerFriendRoom?: boolean;
}

export interface LibertadoresGroupEntry {
  clubId: string;
  roomOrigin: number;
  clubName: string;
  shortName: string;
  sigla: string;
  identity: ClubIdentity;
  isUser: boolean;
  ovr: number;
  points: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  bonusReceivedM: number;
}

export interface LibertadoresMatch {
  id: string;
  groupName?: string;
  stage: 'GROUPS' | 'PLAYOFF_16' | 'QUARTAS' | 'SEMI' | 'FINAL';
  round?: number;
  homeClubId: string;
  awayClubId: string;
  homeName: string;
  awayName: string;
  homeSigla: string;
  awaySigla: string;
  homeIdentity: ClubIdentity;
  awayIdentity: ClubIdentity;
  homeGoals: number | null;
  awayGoals: number | null;
  penaltyHomeGoals?: number | null;
  penaltyAwayGoals?: number | null;
  played: boolean;
  isUserMatch: boolean;
}

export interface LibertadoresState {
  active: boolean;
  phase: 'WAITING_QUALIFIERS' | 'GROUPS' | 'PLAYOFF_16' | 'QUARTAS' | 'SEMI' | 'FINAL' | 'FINISHED';
  groups: {
    name: string; // 'Grupo A' .. 'Grupo F'
    entries: LibertadoresGroupEntry[];
  }[];
  groupMatches: LibertadoresMatch[];
  knockoutMatches: LibertadoresMatch[];
  champion: LibertadoresGroupEntry | null;
}

export interface UserProfile {
  name: string;
  userCode: string; // e.g. CM-7429-BR
  isOwner: boolean;
  email?: string;
}

export interface AdminSettings {
  prizeButtonValueText: string; // e.g. "R$ 500,00"
  prizeHeadline: string;        // "Jogue agora, concorrendo a prêmios"
  whatsappGroupUrl: string;     // Official WhatsApp group link set by guhzin75@gmail.com
  whatsappLabel: string;        // CTA button text for WhatsApp group
  libertadoresBonusBaseM: number; // 4th place bonus (default 35)
  libertadoresBonusStepXM: number; // step X between 4th->3rd->2nd->1st (default 15 -> 35, 50, 65, 80)
  registeredPlayersDirectory: {
    userCode: string;
    userName: string;
    favoriteClub: string;
  }[];
}

export interface CycleReport {
  generatedAt: string;
  championClubName: string;
  championManager: string;
  championOriginRoom: string;
  roomWinners: {
    roomName: string;
    top4: { pos: number; shortName: string; points: number; sg: number; bonusM: number }[];
  }[];
  libertadoresStandings: {
    stageReached: string;
    clubName: string;
    origin: string;
  }[];
  topScorer: { name: string; club: string; goals: number };
  summaryText: string;
}

export type MainTab = 'INICIO' | 'MEU_TIME' | 'JOGOS' | 'TABELA' | 'MAIS';
export type SubView =
  | 'NONE'
  | 'MERCADO'
  | 'LEILAO'
  | 'LIBERTADORES'
  | 'ESCUDO_UNIFORME'
  | 'SALAS'
  | 'ADMIN_DONO'
  | 'PARTIDA_25D';
