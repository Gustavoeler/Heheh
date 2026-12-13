import {
  BOT_CLUB_PRESETS,
  FORMATIONS,
  PLAY_STYLES,
  REAL_CLUB_SEEDS,
  createGenericRoster,
  createSquadFromClubSeed,
  createYouthProspect,
  getPoolPlayersByCompetition,
} from '../data/realPlayers';
import {
  AdminSettings,
  AuctionState,
  CardAuctionLot,
  Club,
  ClubIdentity,
  CompetitionType,
  CycleReport,
  FormationId,
  LibertadoresGroupEntry,
  LibertadoresMatch,
  LibertadoresState,
  MarketListing,
  MarketRule,
  MatchEntryMode,
  MatchEvent,
  MatchFixture,
  Player,
  Room,
  RoomFormat,
  ScheduleMode,
  SquadAuctionLot,
  TeamTactics,
  UserProfile,
} from '../types/game';
import { uid } from './formatters';

export const DEFAULT_USER_IDENTITY: ClubIdentity = {
  fullName: 'Champions Futebol Clube',
  shortName: 'CHAMPIONS',
  sigla: 'CHA',
  crest: {
    shape: 'classic',
    icon: 'crown',
    primaryColor: '#059669',
    secondaryColor: '#0F172A',
    accentColor: '#FACC15',
  },
  homeKit: {
    shirtPrimary: '#059669',
    shirtSecondary: '#0F172A',
    shortsColor: '#0F172A',
    pattern: 'diagonal',
  },
  awayKit: {
    shirtPrimary: '#FFFFFF',
    shirtSecondary: '#059669',
    shortsColor: '#059669',
    pattern: 'solid',
  },
};

export const DEFAULT_TACTICS: TeamTactics = {
  formation: '4-3-3 Ofensivo',
  playStyle: 'CONTRA_ATAQUE_RAPIDO',
  mentality: 'EQUILIBRADO',
  pressure: 'MEDIA',
  defensiveLine: 'EQUILIBRADA',
  passingStyle: 'MISTO',
};

export const DEFAULT_ADMIN_SETTINGS: AdminSettings = {
  prizeButtonValueText: 'R$ 500,00',
  prizeHeadline: 'Concorra ao prêmio oficial da temporada no CopaManager',
  whatsappGroupUrl: '',
  whatsappLabel: 'Entrar no Grupo do WhatsApp',
  libertadoresBonusBaseM: 30,
  libertadoresBonusStepXM: 15, // 4º=30M, 3º=45M, 2º=60M, 1º=75M (or 80M top)
  registeredPlayersDirectory: [
    { userCode: 'CM-1001-BR', userName: 'Gabriel Silva', favoriteClub: 'Flamengo' },
    { userCode: 'CM-2044-BR', userName: 'Lucas Moura FC', favoriteClub: 'São Paulo' },
    { userCode: 'CM-3089-BR', userName: 'Rafael Técnico', favoriteClub: 'Palmeiras' },
    { userCode: 'CM-4190-BR', userName: 'Matheus Bahia', favoriteClub: 'Bahia' },
  ],
};

export function autoSetLineup(
  players: Player[],
  formation: FormationId
): { starterIds: string[]; benchIds: string[]; reserveIds: string[] } {
  const slots = FORMATIONS[formation];
  const available = [...players].sort((a, b) => b.ovr - a.ovr);
  const starterIds: string[] = new Array(slots.length).fill('');
  const used = new Set<string>();

  const isEligible = (p: Player) =>
    !used.has(p.id) && p.injuredRounds === 0 && p.suspendedRounds === 0;

  // Pass 1: exact primary position match
  slots.forEach((slot, idx) => {
    const pick = available.find((p) => isEligible(p) && slot.accepted[0] === p.position);
    if (pick) {
      used.add(pick.id);
      starterIds[idx] = pick.id;
    }
  });

  // Pass 2: secondary accepted position match
  slots.forEach((slot, idx) => {
    if (starterIds[idx]) return;
    const pick = available.find((p) => isEligible(p) && slot.accepted.includes(p.position));
    if (pick) {
      used.add(pick.id);
      starterIds[idx] = pick.id;
    }
  });

  // Pass 3: fill any remaining slot only if squad has >= 11 players (or extra outfielders for 11v11)
  if (players.length >= 11) {
    slots.forEach((_, idx) => {
      if (starterIds[idx]) return;
      const pick =
        available.find((p) => isEligible(p)) || available.find((p) => !used.has(p.id));
      if (pick) {
        used.add(pick.id);
        starterIds[idx] = pick.id;
      }
    });
  }

  const remaining = available.filter((p) => !used.has(p.id));
  const benchIds = remaining.slice(0, 7).map((p) => p.id);
  const reserveIds = remaining.slice(7).map((p) => p.id);

  return { starterIds, benchIds, reserveIds };
}

export function calcClubOvr(club: Club): number {
  const starters = club.starterIds
    .map((id) => club.players.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));
  const list = starters.length > 0 ? starters : club.players.slice(0, 11);
  if (list.length === 0) return 75;
  const total = list.reduce((sum, p) => sum + p.ovr, 0);
  return Math.round(total / list.length);
}

export function getSortedStandings(clubs: Club[]): Club[] {
  return [...clubs].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    const sgA = a.goalsFor - a.goalsAgainst;
    const sgB = b.goalsFor - b.goalsAgainst;
    if (sgB !== sgA) return sgB - sgA;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    return calcClubOvr(b) - calcClubOvr(a);
  });
}

export function generateRoundRobinFixtures(
  roomId: string,
  clubs: Club[],
  scheduleMode: ScheduleMode,
  fixedTimes: string[],
  isKnockoutFormat = false
): MatchFixture[] {
  const ids = clubs.map((c) => c.id);
  if (ids.length % 2 !== 0) {
    ids.push('BYE');
  }
  const n = ids.length;
  const roundsCount = n - 1;
  const half = n / 2;
  const fixtures: MatchFixture[] = [];
  const rotation = [...ids];

  // First half (Turno)
  for (let r = 0; r < roundsCount; r++) {
    const timeLabel =
      scheduleMode === 'TRAINING_3MIN'
        ? 'Em 3 min'
        : fixedTimes[r % Math.max(1, fixedTimes.length)] || '19:00';
    for (let i = 0; i < half; i++) {
      const home = r % 2 === 0 ? rotation[i] : rotation[n - 1 - i];
      const away = r % 2 === 0 ? rotation[n - 1 - i] : rotation[i];
      if (home !== 'BYE' && away !== 'BYE') {
        fixtures.push({
          id: uid('fix'),
          roomId,
          round: r + 1,
          stageLabel: isKnockoutFormat ? `Mata-Mata · Rodada ${r + 1}` : `Rodada ${r + 1}`,
          isKnockout: isKnockoutFormat,
          homeClubId: home,
          awayClubId: away,
          homeGoals: null,
          awayGoals: null,
          status: r === 0 ? 'READY' : 'SCHEDULED',
          scheduledTimeLabel: timeLabel,
          events: [],
        });
      }
    }
    const last = rotation.pop()!;
    rotation.splice(1, 0, last);
  }

  // Second half (Returno)
  const firstHalfCopy = [...fixtures];
  for (const fix of firstHalfCopy) {
    const round = fix.round + roundsCount;
    const timeLabel =
      scheduleMode === 'TRAINING_3MIN'
        ? 'Em 3 min'
        : fixedTimes[(round - 1) % Math.max(1, fixedTimes.length)] || '19:00';
    fixtures.push({
      id: uid('fix'),
      roomId,
      round,
      stageLabel: isKnockoutFormat ? `Mata-Mata · Rodada ${round}` : `Rodada ${round}`,
      isKnockout: isKnockoutFormat,
      homeClubId: fix.awayClubId,
      awayClubId: fix.homeClubId,
      homeGoals: null,
      awayGoals: null,
      status: 'SCHEDULED',
      scheduledTimeLabel: timeLabel,
      events: [],
    });
  }

  return fixtures;
}

export function createMarketListingsForRoom(
  roomId: string,
  competition: 'BRASILEIRAO' | 'CHAMPIONS',
  clubs: Club[]
): MarketListing[] {
  const ownedNames = new Set(
    clubs.flatMap((c) => c.players.map((p) => p.name.toLowerCase()))
  );
  const pool = getPoolPlayersByCompetition(competition);
  const available = pool
    .filter((p) => !ownedNames.has(p.name.toLowerCase()))
    .slice(0, 32);

  return available.map((p) => ({
    id: uid('mkt'),
    roomId,
    player: p,
    sellerClubId: null,
    sellerName: 'Mercado Livre',
    priceM: Math.max(18, Math.round(p.valueM * 1.15)),
    createdAt: Date.now(),
  }));
}

export function createAuctionState(
  competition: 'BRASILEIRAO' | 'CHAMPIONS'
): AuctionState {
  const seeds = REAL_CLUB_SEEDS.filter((s) => s.competition === competition);
  const squadLots: SquadAuctionLot[] = seeds.map((s) => {
    const players = createSquadFromClubSeed(s);
    const avgOvr = Math.round(
      players.reduce((sum, p) => sum + p.ovr, 0) / players.length
    );
    const startPrice = Math.max(40, Math.round((avgOvr - 68) * 3.5));
    return {
      id: uid('lot'),
      realClubName: s.clubName,
      competition,
      avgOvr,
      playerCount: players.length,
      players,
      currentBidM: startPrice,
      leadingClubId: null,
      leadingName: 'Sem lances',
      sold: false,
    };
  });

  // Ensure balanced positions across GOL, DEF, MEI, ATA for 1v1 player-by-player draft
  const fullPool = getPoolPlayersByCompetition(competition).sort((a, b) => b.ovr - a.ovr);
  const gks = fullPool.filter((p) => p.position === 'GOL').slice(0, 4);
  const defs = fullPool.filter((p) => ['ZAG', 'LD', 'LE'].includes(p.position)).slice(0, 8);
  const mids = fullPool.filter((p) => ['VOL', 'MC', 'MEI'].includes(p.position)).slice(0, 8);
  const atts = fullPool.filter((p) => ['PE', 'PD', 'ATA'].includes(p.position)).slice(0, 8);

  const interleaved: Player[] = [];
  const maxLen = Math.max(gks.length, defs.length, mids.length, atts.length);
  for (let i = 0; i < maxLen; i++) {
    if (atts[i]) interleaved.push(atts[i]);
    if (mids[i]) interleaved.push(mids[i]);
    if (defs[i]) interleaved.push(defs[i]);
    if (gks[i]) interleaved.push(gks[i]);
  }

  const cardLots: CardAuctionLot[] = interleaved.map((p) => ({
    id: uid('card'),
    tierLabel: p.ovr >= 85 ? 'LENDA' : p.ovr >= 81 ? 'CRAQUE' : 'PROMESSA',
    player: p,
    currentBidM: Math.max(12, Math.round(p.valueM * 0.72)),
    leadingClubId: null,
    leadingName: 'Sem lances',
    secondsLeft: 6,
    resolved: false,
  }));

  return {
    isOpen: true,
    mode: 'SQUAD_45MIN',
    startTimeLabel: '09:00',
    durationMinutes: 45,
    secondsRemaining: 45 * 60,
    finalized: false,
    squadLots,
    cardLots,
    activeCardIndex: 0,
  };
}

export function fillRemainingSquadIfNeeded(
  club: Club,
  competition: 'BRASILEIRAO' | 'CHAMPIONS'
): Club {
  if (club.players.length >= 18) {
    const lineup = autoSetLineup(club.players, club.tactics.formation);
    return { ...club, ...lineup };
  }

  const baseRoster = createGenericRoster(
    club.identity.sigla,
    club.identity.fullName,
    competition,
    0
  );
  const currentNames = new Set(club.players.map((p) => p.name.toLowerCase()));
  const nextPlayers = [...club.players];

  // Prioritize missing positions first
  for (const candidate of baseRoster) {
    if (nextPlayers.length >= 18) break;
    const samePosCount = nextPlayers.filter((p) => p.position === candidate.position).length;
    if (!currentNames.has(candidate.name.toLowerCase()) && samePosCount < 2) {
      nextPlayers.push(candidate);
      currentNames.add(candidate.name.toLowerCase());
    }
  }

  for (const candidate of baseRoster) {
    if (nextPlayers.length >= 18) break;
    if (!currentNames.has(candidate.name.toLowerCase())) {
      nextPlayers.push(candidate);
      currentNames.add(candidate.name.toLowerCase());
    }
  }

  const lineup = autoSetLineup(nextPlayers, club.tactics.formation);
  return {
    ...club,
    players: nextPlayers,
    ...lineup,
  };
}

function buildClub(params: {
  roomId: string;
  isUser: boolean;
  managerName: string;
  managerCode: string;
  identity: ClubIdentity;
  players: Player[];
  budgetM?: number;
}): Club {
  const lineup = autoSetLineup(params.players, '4-3-3 Ofensivo');
  return {
    id: uid('club'),
    roomId: params.roomId,
    isUser: params.isUser,
    managerName: params.managerName,
    managerCode: params.managerCode,
    identity: params.identity,
    budgetM: params.budgetM ?? 180,
    morale: 90,
    starterIds: lineup.starterIds,
    benchIds: lineup.benchIds,
    reserveIds: lineup.reserveIds,
    players: params.players,
    tactics: { ...DEFAULT_TACTICS },
    scouts: [],
    points: 0,
    played: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    form: [],
    trainedThisRound: 0,
  };
}

export function createRoom(params: {
  name: string;
  roomNumber?: number;
  isOfficialBrasileiraoCycle: boolean;
  competition: 'BRASILEIRAO' | 'CHAMPIONS';
  format: RoomFormat;
  scheduleMode: ScheduleMode;
  fixedTimes: string[];
  matchEntryMode: MatchEntryMode;
  matchDurationMinutes: 3 | 5 | 10;
  marketRule: MarketRule;
  userClubIdentity: ClubIdentity;
  userProfile: UserProfile;
  includeUser: boolean;
  maxClubs?: number;
}): Room {
  const roomId = uid('room');
  const clubsCount = params.maxClubs ?? 12;
  const clubs: Club[] = [];
  const seeds = REAL_CLUB_SEEDS.filter((s) => s.competition === params.competition);

  if (params.includeUser) {
    // User starts auction with empty squad and builds it by buying a whole team or player-by-player!
    clubs.push(
      buildClub({
        roomId,
        isUser: true,
        managerName: params.userProfile.name,
        managerCode: params.userProfile.userCode,
        identity: params.userClubIdentity,
        players: [],
        budgetM: 180,
      })
    );
  }

  let presetIdx = 0;
  while (clubs.length < clubsCount) {
    const preset = BOT_CLUB_PRESETS[presetIdx % BOT_CLUB_PRESETS.length];
    const seed = seeds[(presetIdx + 1) % Math.max(1, seeds.length)];
    const players =
      seed && presetIdx < seeds.length - 1
        ? createSquadFromClubSeed(seed)
        : createGenericRoster(
            preset.sigla,
            preset.fullName,
            params.competition,
            presetIdx % 3 === 0 ? 2 : presetIdx % 3 === 1 ? 0 : -1
          );

    const identity: ClubIdentity = {
      fullName: preset.fullName,
      shortName: preset.shortName,
      sigla: preset.sigla,
      crest: { ...preset.identity.crest },
      homeKit: { ...preset.identity.homeKit },
      awayKit: { ...preset.identity.awayKit },
    };

    clubs.push(
      buildClub({
        roomId,
        isUser: false,
        managerName: `Técnico ${preset.sigla}`,
        managerCode: `BOT-${100 + presetIdx}`,
        identity,
        players,
        budgetM: 150 + (presetIdx % 4) * 15,
      })
    );
    presetIdx++;
  }

  const fixtures = generateRoundRobinFixtures(
    roomId,
    clubs,
    params.scheduleMode,
    params.fixedTimes,
    params.format === 'MATA_MATA'
  );
  const totalRounds = Math.max(...fixtures.map((f) => f.round), 22);
  const marketListings = createMarketListingsForRoom(
    roomId,
    params.competition,
    clubs
  );
  const auction = createAuctionState(params.competition);

  return {
    id: roomId,
    name: params.name,
    roomNumber: params.roomNumber,
    isOfficialBrasileiraoCycle: params.isOfficialBrasileiraoCycle,
    competition: params.competition,
    format: params.format,
    scheduleMode: params.scheduleMode,
    fixedTimes: params.fixedTimes,
    matchEntryMode: params.matchEntryMode,
    matchDurationMinutes: params.matchDurationMinutes,
    marketRule: params.marketRule,
    auctionStartTime: '09:00',
    maxClubs: clubsCount,
    currentRound: 1,
    totalRounds,
    status: 'IN_PROGRESS',
    nextTickAt: Date.now() + 180_000,
    matchAlertActive: false,
    createdByCode: params.userProfile.userCode,
    createdByName: params.userProfile.name,
    members: clubs
      .filter((c) => c.isUser)
      .map((c) => ({
        userCode: c.managerCode,
        userName: c.managerName,
        clubId: c.id,
        addedDirectlyByOwner: false,
        joinedAt: Date.now(),
      })),
    clubs,
    fixtures,
    marketListings,
    auction,
  };
}

export function createInitialRooms(
  userClubIdentity: ClubIdentity,
  userProfile: UserProfile
): Room[] {
  const rooms: Room[] = [];
  for (let i = 1; i <= 6; i++) {
    const isTraining = i === 1;
    rooms.push(
      createRoom({
        name: isTraining
          ? 'Sala 1 · Treino Brasileirão'
          : `Sala ${i} · Brasileirão Oficial`,
        roomNumber: i,
        isOfficialBrasileiraoCycle: true,
        competition: 'BRASILEIRAO',
        format: 'PONTOS_CORRIDOS',
        scheduleMode: isTraining ? 'TRAINING_3MIN' : 'FIXED_TIMES',
        fixedTimes: isTraining ? ['3 min'] : ['10:00', '15:00', '19:00'],
        matchEntryMode: isTraining ? 'IMMEDIATE' : 'SCHEDULED',
        matchDurationMinutes: isTraining ? 3 : 5,
        marketRule: isTraining ? 'ALWAYS_OPEN' : 'EVERY_3_ROUNDS_20_TO_09',
        userClubIdentity,
        userProfile,
        includeUser: i === 1,
        maxClubs: 12,
      })
    );
  }
  return rooms;
}

function getTeamStrength(club: Club): { attack: number; defense: number } {
  const ovr = calcClubOvr(club);
  const style = PLAY_STYLES.find((s) => s.id === club.tactics.playStyle);
  const atkMod = style?.attackMod ?? 1;
  const defMod = style?.defenseMod ?? 1;

  const mentalityBonus =
    club.tactics.mentality === 'ULTRAOFENSIVO'
      ? 4
      : club.tactics.mentality === 'OFENSIVO'
      ? 2
      : club.tactics.mentality === 'RETRANCA'
      ? -3
      : club.tactics.mentality === 'DEFENSIVO'
      ? -1.5
      : 0;

  const defMentalityBonus =
    club.tactics.mentality === 'RETRANCA'
      ? 4
      : club.tactics.mentality === 'DEFENSIVO'
      ? 2
      : club.tactics.mentality === 'ULTRAOFENSIVO'
      ? -4
      : club.tactics.mentality === 'OFENSIVO'
      ? -1.5
      : 0;

  const moraleFactor = (club.morale - 75) * 0.08;
  return {
    attack: ovr * atkMod + mentalityBonus + moraleFactor,
    defense: ovr * defMod + defMentalityBonus + moraleFactor,
  };
}

export function simulateSingleFixture(
  fixture: MatchFixture,
  home: Club,
  away: Club
): {
  homeGoals: number;
  awayGoals: number;
  events: MatchEvent[];
  scorers: { clubId: string; playerId: string; assistId?: string }[];
  yellows: { clubId: string; playerId: string }[];
} {
  const hStr = getTeamStrength(home);
  const aStr = getTeamStrength(away);

  const homeDiff = (hStr.attack - aStr.defense + 2.5) / 10;
  const awayDiff = (aStr.attack - hStr.defense) / 10;

  const expectedHome = Math.max(0.35, Math.min(3.8, 1.35 + homeDiff * 0.55));
  const expectedAway = Math.max(0.25, Math.min(3.4, 1.15 + awayDiff * 0.55));

  const sampleGoals = (lambda: number) => {
    let goals = 0;
    const chunks = 6;
    const p = Math.min(0.65, lambda / chunks);
    for (let i = 0; i < chunks; i++) {
      if (Math.random() < p) goals++;
    }
    return goals;
  };

  const homeGoals = sampleGoals(expectedHome);
  const awayGoals = sampleGoals(expectedAway);

  const events: MatchEvent[] = [
    {
      minute: 1,
      type: 'KICKOFF',
      teamId: home.id,
      description: `Bola rolando para ${home.identity.shortName} x ${away.identity.shortName}!`,
    },
  ];

  const scorers: { clubId: string; playerId: string; assistId?: string }[] = [];
  const yellows: { clubId: string; playerId: string }[] = [];

  const pickAttacker = (c: Club): Player | undefined => {
    const starters = c.starterIds
      .map((id) => c.players.find((p) => p.id === id))
      .filter((p): p is Player => Boolean(p))
      .filter((p) => p.position !== 'GOL');
    const weighted = starters.filter((p) =>
      ['ATA', 'PE', 'PD', 'MEI'].includes(p.position)
    );
    const pool = weighted.length > 0 ? weighted : starters;
    return pool[Math.floor(Math.random() * pool.length)];
  };

  const pickAssister = (c: Club, excludeId?: string): Player | undefined => {
    const starters = c.starterIds
      .map((id) => c.players.find((p) => p.id === id))
      .filter((p): p is Player => Boolean(p))
      .filter((p) => p.id !== excludeId && p.position !== 'GOL');
    return starters[Math.floor(Math.random() * starters.length)];
  };

  for (let i = 0; i < homeGoals; i++) {
    const minute = 4 + Math.floor(Math.random() * 84);
    const scorer = pickAttacker(home);
    const assister = pickAssister(home, scorer?.id);
    if (scorer) {
      scorers.push({ clubId: home.id, playerId: scorer.id, assistId: assister?.id });
    }
    events.push({
      minute,
      type: 'GOAL',
      teamId: home.id,
      playerName: scorer?.shortName || 'Atacante',
      assistName: assister?.shortName,
      description: `GOOOOL do ${home.identity.shortName}! ${scorer?.name || 'Camisa 9'} balança as redes!`,
    });
  }

  for (let i = 0; i < awayGoals; i++) {
    const minute = 5 + Math.floor(Math.random() * 85);
    const scorer = pickAttacker(away);
    const assister = pickAssister(away, scorer?.id);
    if (scorer) {
      scorers.push({ clubId: away.id, playerId: scorer.id, assistId: assister?.id });
    }
    events.push({
      minute,
      type: 'GOAL',
      teamId: away.id,
      playerName: scorer?.shortName || 'Atacante',
      assistName: assister?.shortName,
      description: `GOOOOL do ${away.identity.shortName}! ${scorer?.name || 'Artilheiro'} marca para os visitantes!`,
    });
  }

  if (Math.random() < 0.45) {
    const targetClub = Math.random() < 0.5 ? home : away;
    const p = pickAssister(targetClub);
    if (p) {
      yellows.push({ clubId: targetClub.id, playerId: p.id });
      events.push({
        minute: 18 + Math.floor(Math.random() * 68),
        type: 'YELLOW',
        teamId: targetClub.id,
        playerName: p.shortName,
        description: `Cartão amarelo para ${p.shortName} (${targetClub.identity.sigla}).`,
      });
    }
  }

  events.sort((a, b) => a.minute - b.minute);
  events.push({
    minute: 90,
    type: 'FULLTIME',
    teamId: home.id,
    description: `Fim de jogo! ${home.identity.shortName} ${homeGoals} x ${awayGoals} ${away.identity.shortName}.`,
  });

  return { homeGoals, awayGoals, events, scorers, yellows };
}

export function applyMatchResultToRoom(
  room: Room,
  fixtureId: string,
  homeGoals: number,
  awayGoals: number,
  events: MatchEvent[],
  scorers: { clubId: string; playerId: string; assistId?: string }[],
  yellows: { clubId: string; playerId: string }[],
  extras?: {
    penaltyHomeGoals?: number | null;
    penaltyAwayGoals?: number | null;
    reds?: { clubId: string; playerId: string }[];
    injuries?: { clubId: string; playerId: string }[];
  }
): Room {
  const fix = room.fixtures.find((f) => f.id === fixtureId);
  if (!fix || fix.status === 'FINISHED') return room;

  const penHome = extras?.penaltyHomeGoals ?? null;
  const penAway = extras?.penaltyAwayGoals ?? null;

  const updatedFixtures = room.fixtures.map((f) =>
    f.id === fixtureId
      ? {
          ...f,
          homeGoals,
          awayGoals,
          penaltyHomeGoals: penHome,
          penaltyAwayGoals: penAway,
          status: 'FINISHED' as const,
          events,
        }
      : f
  );

  const reds = extras?.reds ?? [];
  const injuries = extras?.injuries ?? [];

  const updatedClubs = room.clubs.map((club) => {
    if (club.id !== fix.homeClubId && club.id !== fix.awayClubId) return club;
    const isHome = club.id === fix.homeClubId;
    const gf = isHome ? homeGoals : awayGoals;
    const ga = isHome ? awayGoals : homeGoals;

    const penOwn = isHome ? penHome : penAway;
    const penOpp = isHome ? penAway : penHome;
    const wonShootout =
      gf === ga && penOwn != null && penOpp != null && penOwn > penOpp;
    const lostShootout =
      gf === ga && penOwn != null && penOpp != null && penOwn < penOpp;

    const win = gf > ga || wonShootout;
    const draw = gf === ga && !wonShootout && !lostShootout;
    const loss = gf < ga || lostShootout;
    const pts = win ? 3 : draw ? 1 : 0;
    const formChar: 'V' | 'E' | 'D' = win ? 'V' : draw ? 'E' : 'D';
    const nextMorale = Math.max(
      45,
      Math.min(100, club.morale + (win ? 3 : draw ? 0 : -3))
    );

    const updatedPlayers = club.players.map((p) => {
      const goalsDelta = scorers.filter(
        (s) => s.clubId === club.id && s.playerId === p.id
      ).length;
      const assistsDelta = scorers.filter(
        (s) => s.clubId === club.id && s.assistId === p.id
      ).length;
      const yellowDelta = yellows.filter(
        (y) => y.clubId === club.id && y.playerId === p.id
      ).length;
      const redDelta = reds.filter(
        (r) => r.clubId === club.id && r.playerId === p.id
      ).length;
      const injuredDelta = injuries.filter(
        (inj) => inj.clubId === club.id && inj.playerId === p.id
      ).length;

      const isStarter = club.starterIds.includes(p.id);
      const energyDrop = isStarter ? 6 : 0;
      const nextYellows = p.yellowCards + yellowDelta;
      const suspensionAdd =
        redDelta > 0 || (yellowDelta > 0 && nextYellows % 3 === 0) ? 1 : 0;

      return {
        ...p,
        goalsScored: p.goalsScored + goalsDelta,
        assists: p.assists + assistsDelta,
        yellowCards: nextYellows,
        redCards: p.redCards + redDelta,
        suspendedRounds: p.suspendedRounds + suspensionAdd,
        injuredRounds: p.injuredRounds + (injuredDelta > 0 ? 1 : 0),
        energy: Math.max(55, p.energy - energyDrop),
      };
    });

    return {
      ...club,
      players: updatedPlayers,
      played: club.played + 1,
      wins: club.wins + (win ? 1 : 0),
      draws: club.draws + (draw ? 1 : 0),
      losses: club.losses + (loss ? 1 : 0),
      goalsFor: club.goalsFor + gf,
      goalsAgainst: club.goalsAgainst + ga,
      points: club.points + pts,
      morale: nextMorale,
      form: [...club.form, formChar].slice(-5),
    };
  });

  return {
    ...room,
    clubs: updatedClubs,
    fixtures: updatedFixtures,
  };
}

function tickClubBetweenRounds(club: Club, competition: 'BRASILEIRAO' | 'CHAMPIONS'): Club {
  let newProspects: Player[] = [];

  const updatedScouts = club.scouts.map((sc) => {
    if (sc.completed) return sc;
    const nextLeft = Math.max(0, sc.roundsRemaining - 1);
    if (nextLeft === 0) {
      const prospect = createYouthProspect(sc.tier, sc.targetPosition, competition);
      newProspects.push(prospect);
      return {
        ...sc,
        roundsRemaining: 0,
        completed: true,
        discoveredPlayerId: prospect.id,
      };
    }
    return { ...sc, roundsRemaining: nextLeft };
  });

  const updatedPlayers = [...club.players, ...newProspects].map((p) => {
    const recoveredEnergy = Math.min(100, p.energy + 12);
    const nextSuspended = Math.max(0, p.suspendedRounds - 1);
    const nextInjured = Math.max(0, p.injuredRounds - 1);

    if (p.isYouthProspect && (p.prospectRoundsLeft ?? 0) > 0) {
      const left = Math.max(0, (p.prospectRoundsLeft ?? 1) - 1);
      const total = p.prospectTotalRounds || 16;
      const target = p.prospectTargetOvr || p.ovr + 12;
      const shouldGrow = left % 2 === 0 && p.ovr < target;
      const nextOvr = shouldGrow ? Math.min(target, p.ovr + 1) : p.ovr;
      return {
        ...p,
        energy: recoveredEnergy,
        suspendedRounds: nextSuspended,
        injuredRounds: nextInjured,
        prospectRoundsLeft: left,
        ovr: nextOvr,
        valueM: Math.max(p.valueM, Math.round((nextOvr - 58) * 1.45)),
        stats: shouldGrow
          ? {
              vel: Math.min(97, p.stats.vel + 1),
              fin: Math.min(97, p.stats.fin + 1),
              pas: Math.min(97, p.stats.pas + 1),
              dri: Math.min(97, p.stats.dri + 1),
              def: Math.min(97, p.stats.def + 1),
              fis: Math.min(97, p.stats.fis + 1),
            }
          : p.stats,
      };
    }

    return {
      ...p,
      energy: recoveredEnergy,
      suspendedRounds: nextSuspended,
      injuredRounds: nextInjured,
    };
  });

  return {
    ...club,
    scouts: updatedScouts,
    players: updatedPlayers,
    trainedThisRound: 0,
  };
}

export function advanceRoomRound(room: Room): Room {
  let working = { ...room };
  const roundFixtures = working.fixtures.filter(
    (f) => f.round === working.currentRound && f.status !== 'FINISHED'
  );

  for (const fix of roundFixtures) {
    const home = working.clubs.find((c) => c.id === fix.homeClubId);
    const away = working.clubs.find((c) => c.id === fix.awayClubId);
    if (!home || !away) continue;
    const sim = simulateSingleFixture(fix, home, away);
    working = applyMatchResultToRoom(
      working,
      fix.id,
      sim.homeGoals,
      sim.awayGoals,
      sim.events,
      sim.scorers,
      sim.yellows
    );
  }

  const nextRound = working.currentRound + 1;
  const finished = nextRound > working.totalRounds;

  const updatedClubs = working.clubs.map((c) =>
    tickClubBetweenRounds(c, working.competition)
  );

  const updatedFixtures = working.fixtures.map((f) =>
    !finished && f.round === nextRound && f.status === 'SCHEDULED'
      ? { ...f, status: 'READY' as const }
      : f
  );

  const standings = getSortedStandings(updatedClubs);

  return {
    ...working,
    clubs: updatedClubs,
    fixtures: updatedFixtures,
    currentRound: finished ? working.totalRounds : nextRound,
    status: finished ? 'FINISHED' : 'IN_PROGRESS',
    championClubId: finished ? standings[0]?.id : undefined,
    matchAlertActive: false,
    nextTickAt: Date.now() + 180_000,
  };
}

export function simulateToEndOfRoom(room: Room): Room {
  let working = { ...room };
  let guard = 0;
  while (working.status !== 'FINISHED' && guard < 30) {
    working = advanceRoomRound(working);
    guard++;
  }
  return working;
}

export function isMarketOpenForRoom(room: Room): boolean {
  if (room.marketRule === 'ALWAYS_OPEN') return true;
  // Every 3 rounds (rounds 1, 4, 7, 10, 13, 16, 19, 22)
  return (room.currentRound - 1) % 3 === 0;
}

export function getLibertadoresBonuses(settings: AdminSettings): number[] {
  const base = settings.libertadoresBonusBaseM;
  const step = settings.libertadoresBonusStepXM;
  return [
    base + step * 3 + 5, // 1st default: 30 + 45 + 5 = 80M
    base + step * 2,     // 2nd default: 60M
    base + step,         // 3rd default: 45M
    base,                // 4th default: 30M
  ];
}

export function buildLibertadoresFromRooms(
  rooms: Room[],
  settings: AdminSettings
): { libertadores: LibertadoresState; updatedRooms: Room[] } {
  const bonuses = getLibertadoresBonuses(settings);
  const qualifiers: LibertadoresGroupEntry[] = [];

  const updatedRooms = rooms.map((room, rIdx) => {
    const roomNum = room.roomNumber ?? rIdx + 1;
    const finishedRoom =
      room.status === 'FINISHED' ? room : simulateToEndOfRoom(room);
    const sorted = getSortedStandings(finishedRoom.clubs);
    const top4 = sorted.slice(0, 4);

    const clubsWithBonus = finishedRoom.clubs.map((c) => {
      const rankIdx = top4.findIndex((t) => t.id === c.id);
      if (rankIdx === -1) return c;
      const bonus = bonuses[rankIdx] ?? bonuses[3];
      return { ...c, budgetM: c.budgetM + bonus };
    });

    top4.forEach((club, rankIdx) => {
      const bonus = bonuses[rankIdx] ?? bonuses[3];
      qualifiers.push({
        clubId: club.id,
        roomOrigin: roomNum,
        clubName: club.identity.fullName,
        shortName: club.isUser
          ? club.identity.shortName
          : `${club.identity.shortName} S${roomNum}`,
        sigla: club.identity.sigla,
        identity: club.identity,
        isUser: club.isUser,
        ovr: calcClubOvr(club),
        points: 0,
        played: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        bonusReceivedM: bonus,
      });
    });

    return { ...finishedRoom, clubs: clubsWithBonus };
  });

  // 24 qualifiers -> 6 groups of 4
  const groupNames = ['Grupo A', 'Grupo B', 'Grupo C', 'Grupo D', 'Grupo E', 'Grupo F'];
  const groups = groupNames.map((name) => ({
    name,
    entries: [] as LibertadoresGroupEntry[],
  }));

  qualifiers.forEach((entry, idx) => {
    groups[idx % 6].entries.push(entry);
  });

  const groupMatches: LibertadoresMatch[] = [];
  groups.forEach((grp) => {
    const e = grp.entries;
    for (let i = 0; i < e.length; i++) {
      for (let j = i + 1; j < e.length; j++) {
        groupMatches.push({
          id: uid('libm'),
          groupName: grp.name,
          stage: 'GROUPS',
          homeClubId: e[i].clubId,
          awayClubId: e[j].clubId,
          homeName: e[i].shortName,
          awayName: e[j].shortName,
          homeSigla: e[i].sigla,
          awaySigla: e[j].sigla,
          homeIdentity: e[i].identity,
          awayIdentity: e[j].identity,
          homeGoals: null,
          awayGoals: null,
          played: false,
          isUserMatch: e[i].isUser || e[j].isUser,
        });
      }
    }
  });

  return {
    libertadores: {
      active: true,
      phase: 'GROUPS',
      groups,
      groupMatches,
      knockoutMatches: [],
      champion: null,
    },
    updatedRooms,
  };
}

export function simulateLibertadoresGroups(
  state: LibertadoresState
): LibertadoresState {
  if (state.phase !== 'GROUPS') return state;

  const entryMap = new Map<string, LibertadoresGroupEntry>();
  state.groups.forEach((g) =>
    g.entries.forEach((e) => entryMap.set(e.clubId, { ...e }))
  );

  const simulatedMatches = state.groupMatches.map((m) => {
    if (m.played) return m;
    const h = entryMap.get(m.homeClubId)!;
    const a = entryMap.get(m.awayClubId)!;
    const diff = (h.ovr - a.ovr + 2) / 10;
    const hg = Math.max(0, Math.min(5, Math.round(1.2 + diff * 0.5 + (Math.random() * 2 - 0.8))));
    const ag = Math.max(0, Math.min(5, Math.round(1.0 - diff * 0.4 + (Math.random() * 2 - 0.8))));

    h.played += 1;
    a.played += 1;
    h.goalsFor += hg;
    h.goalsAgainst += ag;
    a.goalsFor += ag;
    a.goalsAgainst += hg;
    if (hg > ag) {
      h.wins += 1;
      h.points += 3;
      a.losses += 1;
    } else if (ag > hg) {
      a.wins += 1;
      a.points += 3;
      h.losses += 1;
    } else {
      h.draws += 1;
      a.draws += 1;
      h.points += 1;
      a.points += 1;
    }
    return { ...m, homeGoals: hg, awayGoals: ag, played: true };
  });

  const sortedGroups = state.groups.map((g) => ({
    name: g.name,
    entries: g.entries
      .map((e) => entryMap.get(e.clubId)!)
      .sort((x, y) => {
        if (y.points !== x.points) return y.points - x.points;
        const sgX = x.goalsFor - x.goalsAgainst;
        const sgY = y.goalsFor - y.goalsAgainst;
        if (sgY !== sgX) return sgY - sgX;
        return y.goalsFor - x.goalsFor;
      }),
  }));

  // 1st vs 2nd of different groups -> 6 ties (Playoff 12 -> 6 winners + 2 best runners-up = 8 for Quartas, or 8 ties directly)
  // Let's pair 1st of Group X vs 2nd of Group (X+1)%6 (6 ties) + 2 best 3rd-place vs top seeds => cleaner: 8 ties (top 12 + 4 best 3rds = 16 -> Oitavas)
  const firsts = sortedGroups.map((g) => g.entries[0]);
  const seconds = sortedGroups.map((g) => g.entries[1]);
  const thirds = sortedGroups
    .map((g) => g.entries[2])
    .sort((a, b) => b.points - a.points || (b.goalsFor - b.goalsAgainst) - (a.goalsFor - a.goalsAgainst))
    .slice(0, 4);

  const pairs: [LibertadoresGroupEntry, LibertadoresGroupEntry][] = [
    [firsts[0], seconds[1]],
    [firsts[1], seconds[0]],
    [firsts[2], seconds[3]],
    [firsts[3], seconds[2]],
    [firsts[4], seconds[5]],
    [firsts[5], seconds[4]],
    [thirds[0], thirds[3]],
    [thirds[1], thirds[2]],
  ];

  const knockoutMatches: LibertadoresMatch[] = pairs.map(([home, away]) => ({
    id: uid('libk'),
    stage: 'PLAYOFF_16',
    homeClubId: home.clubId,
    awayClubId: away.clubId,
    homeName: home.shortName,
    awayName: away.shortName,
    homeSigla: home.sigla,
    awaySigla: away.sigla,
    homeIdentity: home.identity,
    awayIdentity: away.identity,
    homeGoals: null,
    awayGoals: null,
    played: false,
    isUserMatch: home.isUser || away.isUser,
  }));

  return {
    ...state,
    phase: 'PLAYOFF_16',
    groups: sortedGroups,
    groupMatches: simulatedMatches,
    knockoutMatches,
  };
}

export function advanceLibertadoresKnockout(
  state: LibertadoresState
): LibertadoresState {
  const currentStage = state.phase;
  if (
    currentStage !== 'PLAYOFF_16' &&
    currentStage !== 'QUARTAS' &&
    currentStage !== 'SEMI' &&
    currentStage !== 'FINAL'
  ) {
    return state;
  }

  const allEntries = new Map<string, LibertadoresGroupEntry>();
  state.groups.forEach((g) => g.entries.forEach((e) => allEntries.set(e.clubId, e)));

  const winners: LibertadoresGroupEntry[] = [];
  const updatedKnockout = state.knockoutMatches.map((m) => {
    if (m.stage !== currentStage) return m;
    if (m.played && m.homeGoals !== null && m.awayGoals !== null) {
      let homeAdv = m.homeGoals > m.awayGoals;
      if (m.homeGoals === m.awayGoals) {
        if (m.penaltyHomeGoals != null && m.penaltyAwayGoals != null) {
          homeAdv = m.penaltyHomeGoals >= m.penaltyAwayGoals;
        } else {
          homeAdv = true;
        }
      }
      const winnerId = homeAdv ? m.homeClubId : m.awayClubId;
      const w = allEntries.get(winnerId);
      if (w) winners.push(w);
      return m;
    }

    const h = allEntries.get(m.homeClubId);
    const a = allEntries.get(m.awayClubId);
    const diff = ((h?.ovr ?? 80) - (a?.ovr ?? 80)) / 10;
    let hg = Math.max(0, Math.round(1.3 + diff * 0.5 + Math.random() * 1.6));
    let ag = Math.max(0, Math.round(1.1 - diff * 0.4 + Math.random() * 1.5));
    if (hg === ag) {
      // Penalty shootout winner nudge
      if (Math.random() < 0.55) hg += 1;
      else ag += 1;
    }
    const winnerId = hg > ag ? m.homeClubId : m.awayClubId;
    const w = allEntries.get(winnerId);
    if (w) winners.push(w);
    return { ...m, homeGoals: hg, awayGoals: ag, played: true };
  });

  if (currentStage === 'FINAL') {
    return {
      ...state,
      phase: 'FINISHED',
      knockoutMatches: updatedKnockout,
      champion: winners[0] ?? null,
    };
  }

  const nextStage: LibertadoresMatch['stage'] =
    currentStage === 'PLAYOFF_16'
      ? 'QUARTAS'
      : currentStage === 'QUARTAS'
      ? 'SEMI'
      : 'FINAL';

  const nextMatches: LibertadoresMatch[] = [];
  for (let i = 0; i < winners.length; i += 2) {
    const h = winners[i];
    const a = winners[i + 1];
    if (!h || !a) continue;
    nextMatches.push({
      id: uid('libk'),
      stage: nextStage,
      homeClubId: h.clubId,
      awayClubId: a.clubId,
      homeName: h.shortName,
      awayName: a.shortName,
      homeSigla: h.sigla,
      awaySigla: a.sigla,
      homeIdentity: h.identity,
      awayIdentity: a.identity,
      homeGoals: null,
      awayGoals: null,
      played: false,
      isUserMatch: h.isUser || a.isUser,
    });
  }

  return {
    ...state,
    phase: nextStage,
    knockoutMatches: [...updatedKnockout, ...nextMatches],
  };
}

export function applyLibertadoresMatchResult(
  state: LibertadoresState,
  matchId: string,
  homeGoals: number,
  awayGoals: number,
  penaltyHomeGoals?: number | null,
  penaltyAwayGoals?: number | null
): LibertadoresState {
  const isGroupMatch = state.groupMatches.some((m) => m.id === matchId);
  if (isGroupMatch) {
    const entryMap = new Map<string, LibertadoresGroupEntry>();
    state.groups.forEach((g) =>
      g.entries.forEach((e) => entryMap.set(e.clubId, { ...e }))
    );

    const updatedGroupMatches = state.groupMatches.map((m) => {
      if (m.id !== matchId || m.played) return m;
      const h = entryMap.get(m.homeClubId);
      const a = entryMap.get(m.awayClubId);
      if (h && a) {
        h.played += 1;
        a.played += 1;
        h.goalsFor += homeGoals;
        h.goalsAgainst += awayGoals;
        a.goalsFor += awayGoals;
        a.goalsAgainst += homeGoals;
        if (homeGoals > awayGoals) {
          h.wins += 1;
          h.points += 3;
          a.losses += 1;
        } else if (awayGoals > homeGoals) {
          a.wins += 1;
          a.points += 3;
          h.losses += 1;
        } else {
          h.draws += 1;
          a.draws += 1;
          h.points += 1;
          a.points += 1;
        }
      }
      return { ...m, homeGoals, awayGoals, played: true };
    });

    const sortedGroups = state.groups.map((g) => ({
      name: g.name,
      entries: g.entries
        .map((e) => entryMap.get(e.clubId)!)
        .sort((x, y) => {
          if (y.points !== x.points) return y.points - x.points;
          const sgX = x.goalsFor - x.goalsAgainst;
          const sgY = y.goalsFor - y.goalsAgainst;
          if (sgY !== sgX) return sgY - sgX;
          return y.goalsFor - x.goalsFor;
        }),
    }));

    return {
      ...state,
      groups: sortedGroups,
      groupMatches: updatedGroupMatches,
    };
  }

  const updatedKnockout = state.knockoutMatches.map((m) =>
    m.id === matchId
      ? {
          ...m,
          homeGoals,
          awayGoals,
          penaltyHomeGoals: penaltyHomeGoals ?? null,
          penaltyAwayGoals: penaltyAwayGoals ?? null,
          played: true,
        }
      : m
  );

  return {
    ...state,
    knockoutMatches: updatedKnockout,
  };
}

export function generateCycleReport(
  rooms: Room[],
  libertadores: LibertadoresState,
  settings: AdminSettings
): CycleReport {
  const bonuses = getLibertadoresBonuses(settings);
  const roomWinners = rooms.map((r, idx) => {
    const top4 = getSortedStandings(r.clubs)
      .slice(0, 4)
      .map((c, pos) => ({
        pos: pos + 1,
        shortName: c.identity.shortName,
        points: c.points,
        sg: c.goalsFor - c.goalsAgainst,
        bonusM: bonuses[pos] ?? bonuses[3],
      }));
    return {
      roomName: r.name || `Sala ${idx + 1}`,
      top4,
    };
  });

  const allPlayers = rooms.flatMap((r) =>
    r.clubs.flatMap((c) =>
      c.players.map((p) => ({ name: p.name, club: c.identity.shortName, goals: p.goalsScored }))
    )
  );
  allPlayers.sort((a, b) => b.goals - a.goals);
  const topScorer = allPlayers[0] || { name: 'Pedro', club: 'CHAMPIONS', goals: 14 };

  const championName = libertadores.champion?.clubName || 'Aguardando Final';
  const championOrigin = libertadores.champion
    ? `Sala ${libertadores.champion.roomOrigin}`
    : 'Fase em andamento';

  return {
    generatedAt: new Date().toLocaleString('pt-BR'),
    championClubName: championName,
    championManager: libertadores.champion?.isUser ? 'Você (Manager)' : 'Técnico Campeão',
    championOriginRoom: championOrigin,
    roomWinners,
    libertadoresStandings: libertadores.groups.flatMap((g) =>
      g.entries.slice(0, 2).map((e) => ({
        stageReached: g.name,
        clubName: e.shortName,
        origin: `Sala ${e.roomOrigin}`,
      }))
    ),
    topScorer,
    summaryText: `Ciclo das 6 Salas Brasileirão concluído. Campeão da Libertadores: ${championName} (${championOrigin}). Artilheiro: ${topScorer.name} (${topScorer.goals} gols).`,
  };
}
