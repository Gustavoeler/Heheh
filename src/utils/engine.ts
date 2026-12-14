import {
  BOT_CLUB_PRESETS,
  FORMATIONS,
  PLAY_STYLES,
  REAL_CLUB_SEEDS,
  buildPlayerFromSeed,
  canPlayerPlaySlot,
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
  TeamSizeMode,
  TeamTactics,
  UserProfile,
} from '../types/game';
import { uid } from './formatters';
import {
  buildBotDistinctTactics,
  calculateMatchPayout,
  evaluateSquadChemistry,
  evaluateTacticalMatchup,
} from './tacticsCoach';

export function getRoomTeamSize(room?: { teamSize?: TeamSizeMode }): 5 | 11 {
  return room?.teamSize === 5 ? 5 : 11;
}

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
  prizeButtonValueText: 'R$ 1.000,00',
  prizeHeadline: 'Participe de evento e concorra a prêmio',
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
    const pick = available.find((p) => isEligible(p) && slot.label === p.position);
    if (pick) {
      used.add(pick.id);
      starterIds[idx] = pick.id;
    }
  });

  // Pass 2: compatible primary or secondary multi-role match (ZAG stays strictly ZAG, GOL stays GOL)
  slots.forEach((slot, idx) => {
    if (starterIds[idx]) return;
    const pick = available.find(
      (p) => isEligible(p) && canPlayerPlaySlot(p, slot, idx)
    );
    if (pick) {
      used.add(pick.id);
      starterIds[idx] = pick.id;
    }
  });

  // Pass 3: emergency fallback only if squad has >= slots and a slot still lacks a strict match,
  // avoiding putting ZAG into attack or ATA into ZAG, and keeping GOL only in slot 0
  if (players.length >= slots.length) {
    slots.forEach((slot, idx) => {
      if (starterIds[idx]) return;
      const isGkSlot = idx === 0;
      const pick = isGkSlot
        ? available.find((p) => isEligible(p) && p.position === 'GOL') ||
          available.find((p) => !used.has(p.id) && p.position === 'GOL') ||
          available.find((p) => isEligible(p)) ||
          available.find((p) => !used.has(p.id))
        : slot.label === 'ZAG'
        ? available.find((p) => isEligible(p) && ['ZAG', 'VOL', 'LE', 'LD'].includes(p.position)) ||
          available.find((p) => !used.has(p.id) && p.position !== 'GOL') ||
          available.find((p) => isEligible(p))
        : available.find((p) => isEligible(p) && p.position !== 'GOL' && p.position !== 'ZAG') ||
          available.find((p) => isEligible(p) && p.position !== 'GOL') ||
          available.find((p) => !used.has(p.id) && p.position !== 'GOL') ||
          available.find((p) => isEligible(p)) ||
          available.find((p) => !used.has(p.id));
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

export function sanitizeClubLineup(club: Club, teamSize?: TeamSizeMode): Club {
  const expectedSize: 5 | 11 =
    teamSize === 5 || FORMATIONS[club.tactics.formation]?.length === 5 ? 5 : 11;
  const targetFormation: FormationId =
    expectedSize === 5 && FORMATIONS[club.tactics.formation]?.length !== 5
      ? '1-2-1 (4+1)'
      : expectedSize === 11 && FORMATIONS[club.tactics.formation]?.length !== 11
      ? '4-3-3 Ofensivo'
      : club.tactics.formation;

  if (club.players.length < expectedSize) {
    return targetFormation !== club.tactics.formation
      ? { ...club, tactics: { ...club.tactics, formation: targetFormation } }
      : club;
  }

  const starterPlayers = club.starterIds.map((id) =>
    club.players.find((p) => p.id === id)
  );
  const hasValidStarters =
    starterPlayers.length === expectedSize &&
    starterPlayers.every(Boolean) &&
    new Set(club.starterIds).size === expectedSize;

  const hasAnyGk = club.players.some((p) => p.position === 'GOL');
  const slot0IsGk = starterPlayers[0]?.position === 'GOL';
  const hasOutfielders =
    club.players.filter((p) => p.position !== 'GOL').length >= expectedSize - 1;
  const hasReserveGkInOutfield =
    hasOutfielders &&
    starterPlayers.slice(1).some((p) => p?.position === 'GOL');

  const slots = FORMATIONS[targetFormation];
  const nonStarterPool = club.players.filter(
    (p) => !club.starterIds.includes(p.id) && p.injuredRounds === 0 && p.suspendedRounds === 0
  );
  const hasFixableMisplacedStarter =
    hasValidStarters &&
    slots.some((slot, idx) => {
      const sp = starterPlayers[idx];
      if (!sp || canPlayerPlaySlot(sp, slot, idx)) return false;
      return nonStarterPool.some((rp) => canPlayerPlaySlot(rp, slot, idx));
    });

  if (
    targetFormation !== club.tactics.formation ||
    !hasValidStarters ||
    (hasAnyGk && !slot0IsGk) ||
    hasReserveGkInOutfield ||
    hasFixableMisplacedStarter
  ) {
    const fixed = autoSetLineup(club.players, targetFormation);
    return {
      ...club,
      tactics: { ...club.tactics, formation: targetFormation },
      ...fixed,
    };
  }
  return club;
}

export function calcClubOvr(club: Club): number {
  const starters = club.starterIds
    .map((id) => club.players.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));
  const fallbackCount = FORMATIONS[club.tactics.formation]?.length ?? 11;
  const list = starters.length > 0 ? starters : club.players.slice(0, fallbackCount);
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
  clubs: Club[],
  auctionCardLots: CardAuctionLot[] = []
): MarketListing[] {
  const ownedNames = new Set(
    clubs.flatMap((c) => c.players.map((p) => p.name.toLowerCase()))
  );
  const auctionNames = new Set(
    auctionCardLots.map((card) => card.player.name.toLowerCase())
  );
  const pool = getPoolPlayersByCompetition(competition);
  const available = pool
    .filter((p) => {
      const key = p.name.toLowerCase();
      return !ownedNames.has(key) && !auctionNames.has(key);
    })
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

export function sanitizeMarketListingsForRoom(room: Room): MarketListing[] {
  const ownedNames = new Set(
    room.clubs.flatMap((c) => c.players.map((p) => p.name.toLowerCase()))
  );
  const auctionNames = new Set(
    room.auction.cardLots.map((card) => card.player.name.toLowerCase())
  );

  return room.marketListings.filter((listing) => {
    if (listing.sellerClubId === null) {
      const key = listing.player.name.toLowerCase();
      return !auctionNames.has(key) && !ownedNames.has(key);
    }
    const seller = room.clubs.find((c) => c.id === listing.sellerClubId);
    return Boolean(seller && seller.players.some((p) => p.id === listing.player.id));
  });
}

export function getOvrValuation500M(ovr: number): number {
  const clamped = Math.max(70, Math.min(94, ovr));
  const t = Math.max(0, Math.min(1, (clamped - 72) / 19));
  // On 500M (~45.4M avg per starter): 72->9M, 76->15M, 80->28M, 84->46M, 87->62M, 91->87M
  return Math.round(9 + Math.pow(t, 1.65) * 78);
}

export function getAuctionCardStartBidM(
  ovr: number,
  startingBudgetM = 500
): number {
  const scale = Math.max(0.25, startingBudgetM / 500);
  const base500 = getOvrValuation500M(ovr) * 0.42;
  return Math.max(2, Math.round(base500 * scale));
}

export function getAuctionBuyNowPriceM(
  ovr: number,
  currentBidM: number,
  startingBudgetM = 500,
  targetSize: 5 | 11 = 11
): number {
  const scale = Math.max(0.25, startingBudgetM / 500);
  const sizeBoost = targetSize === 5 ? 1.55 : 1.05;
  const fairVal = getOvrValuation500M(ovr) * scale * sizeBoost;
  const minStep = Math.max(2, Math.round(scale * (ovr >= 85 ? 8 : 4)));
  return Math.max(currentBidM + minStep, Math.round(fairVal * 1.38));
}

function getPositionalGroup(pos: string): 'GOL' | 'DEF' | 'MEI' | 'ATA' {
  if (pos === 'GOL') return 'GOL';
  if (['ZAG', 'LD', 'LE'].includes(pos)) return 'DEF';
  if (['VOL', 'MC', 'MEI'].includes(pos)) return 'MEI';
  return 'ATA';
}

function stableBotAffinity(botId: string, cardId: string): number {
  let hash = 0;
  const key = `${botId}:${cardId}`;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) % 10000;
  }
  return 0.86 + (hash % 29) / 100; // 0.86 .. 1.14
}

export function computeBotMaxBidM(
  bot: Club,
  card: CardAuctionLot,
  roomStartingBudgetM = 500,
  targetSize: 5 | 11 = 11,
  allowUserClub = false
): number {
  // Any club that reaches targetSize players (11 in 11v11, 5 in 4+1) exits the auction immediately
  if ((!allowUserClub && bot.isUser) || bot.players.length >= targetSize) return 0;

  const scale = Math.max(0.25, roomStartingBudgetM / 500);
  const sizeBoost = targetSize === 5 ? 1.85 : 1;
  const ovrValuation = getOvrValuation500M(card.player.ovr) * scale * sizeBoost;

  // Smart budget administration across remaining starter slots
  const slotsLeft = Math.max(1, targetSize - bot.players.length);
  const avgPerSlot = bot.budgetM / slotsLeft;
  const minReservePerSlot = Math.max(
    2,
    Math.round(Math.max(12 * scale * (targetSize === 5 ? 1.6 : 1), avgPerSlot * 0.46))
  );

  const reserveOtherSlots = (slotsLeft - 1) * minReservePerSlot;
  const afterReserve = Math.max(0, bot.budgetM - reserveOtherSlots);

  // Hard cap relative to room budget & squad size
  const singlePlayerRoomShare =
    targetSize === 5
      ? card.player.ovr >= 86
        ? 0.36
        : card.player.ovr >= 80
        ? 0.27
        : 0.17
      : card.player.ovr >= 86
      ? 0.21
      : card.player.ovr >= 80
      ? 0.14
      : 0.08;
  const singleStarCap = Math.round(roomStartingBudgetM * singlePlayerRoomShare);

  // Dynamic cap based on remaining average per slot so bots tighten spending if they spent early
  const avgMultiplier =
    slotsLeft === 1
      ? 1.5
      : card.player.ovr >= 86
      ? 2.15
      : card.player.ovr >= 80
      ? 1.55
      : 1.05;
  const dynamicPacingCap =
    slotsLeft === 1
      ? bot.budgetM
      : Math.round(avgPerSlot * avgMultiplier);

  const maxAllowedByBudget = Math.min(afterReserve, singleStarCap, dynamicPacingCap);

  // Positional balance toward 1 GOL + (4 DEF, 3 MEI, 3 ATA) or (2 DEF, 1 MEI, 1 ATA)
  const group = getPositionalGroup(card.player.position);
  const targetCount =
    targetSize === 5
      ? group === 'GOL'
        ? 1
        : group === 'DEF'
        ? 2
        : 1
      : group === 'GOL'
      ? 1
      : group === 'DEF'
      ? 4
      : 3;
  const currentGroupCount = bot.players.filter(
    (p) => getPositionalGroup(p.position) === group
  ).length;

  let needMult = 1;
  if (group === 'GOL') {
    needMult = currentGroupCount === 0 ? 1.15 : 0.05;
  } else if (currentGroupCount < targetCount) {
    needMult = 1.08;
  } else if (currentGroupCount === targetCount) {
    needMult = 0.62;
  } else {
    needMult = 0.28;
  }

  const affinity = stableBotAffinity(bot.id, card.id);
  const fairBotMax = Math.round(ovrValuation * needMult * affinity);

  return Math.max(0, Math.min(bot.budgetM, maxAllowedByBudget, fairBotMax));
}

export function selectBotAuctionBid(params: {
  clubs: Club[];
  card: CardAuctionLot;
  roomStartingBudgetM: number;
  targetSize?: 5 | 11;
  allowUserClub?: boolean;
}): { bot: Club; bidAmountM: number } | null {
  const { clubs, card, roomStartingBudgetM, targetSize = 11, allowUserClub = false } = params;
  const scale = Math.max(0.25, roomStartingBudgetM / 500) * (targetSize === 5 ? 1.45 : 1);

  const minStep = card.leadingClubId
    ? Math.max(
        1,
        Math.round(
          scale * (card.player.ovr >= 85 ? 5 : card.player.ovr >= 80 ? 3 : 1)
        )
      )
    : 0;
  const minRequired = card.leadingClubId ? card.currentBidM + minStep : card.currentBidM;

  const eligible = clubs
    .filter(
      (c) =>
        (allowUserClub || !c.isUser) &&
        c.players.length < targetSize &&
        c.id !== card.leadingClubId
    )
    .map((c) => ({
      club: c,
      maxBid: computeBotMaxBidM(c, card, roomStartingBudgetM, targetSize, allowUserClub),
    }))
    .filter((entry) => entry.maxBid >= minRequired && entry.club.budgetM >= minRequired)
    .sort((a, b) => b.maxBid - a.maxBid);

  if (eligible.length === 0) return null;

  // Let top 2 keenest bots alternate/battle rather than always the exact same bot
  const pickIdx =
    eligible.length > 1 && Math.random() < 0.42 ? 1 : 0;
  const chosen = eligible[pickIdx];

  if (!card.leadingClubId) {
    return { bot: chosen.club, bidAmountM: card.currentBidM };
  }

  const headroom = chosen.maxBid - card.currentBidM;
  const maxDynamicJump = Math.max(
    minStep,
    Math.round(scale * (card.player.ovr >= 85 ? 14 : card.player.ovr >= 80 ? 8 : 3))
  );
  const dynamicStep = Math.max(
    minStep,
    Math.min(maxDynamicJump, Math.round(headroom * 0.42))
  );
  const bidAmountM = Math.min(chosen.maxBid, chosen.club.budgetM, card.currentBidM + dynamicStep);
  if (bidAmountM <= card.currentBidM) return null;

  return { bot: chosen.club, bidAmountM };
}

function pickMixedOvrSlice(players: Player[], count: number): Player[] {
  const sorted = [...players].sort((a, b) => b.ovr - a.ovr);
  if (sorted.length <= count) return sorted;

  const picked: Player[] = [];
  const used = new Set<string>();
  for (let i = 0; i < count; i++) {
    const idx = Math.min(
      sorted.length - 1,
      Math.floor((i * sorted.length) / count)
    );
    const p = sorted[idx];
    if (p && !used.has(p.id)) {
      picked.push(p);
      used.add(p.id);
    }
  }
  for (const p of sorted) {
    if (picked.length >= count) break;
    if (!used.has(p.id)) {
      picked.push(p);
      used.add(p.id);
    }
  }
  return picked;
}

export function createAuctionState(
  competition: 'BRASILEIRAO' | 'CHAMPIONS',
  startingBudgetM = 500,
  clubsCount = 12,
  teamSize: 5 | 11 = 11,
  expressMode = true
): AuctionState {
  const primaryPool = getPoolPlayersByCompetition(competition);
  const secondaryComp = competition === 'BRASILEIRAO' ? 'CHAMPIONS' : 'BRASILEIRAO';
  const secondaryPool = getPoolPlayersByCompetition(secondaryComp);

  // Deduplicate by player name while keeping primary competition players first on OVR ties
  const seenNames = new Set<string>();
  const combinedPool: Player[] = [];
  for (const p of [...primaryPool, ...secondaryPool]) {
    const key = p.name.toLowerCase();
    if (!seenNames.has(key)) {
      seenNames.add(key);
      combinedPool.push(p);
    }
  }

  let interleaved: Player[] = [];

  if (expressMode) {
    // Top 4 best players of EACH position:
    // 11v11 -> 10 positions x 4 = 40 elite cards
    // 5v5 (4+1) -> 6 main positions x 4 = 24 elite cards
    const positionsList: Player['position'][] =
      teamSize === 5
        ? ['ATA', 'MEI', 'ZAG', 'GOL', 'PE', 'PD']
        : ['ATA', 'MEI', 'ZAG', 'GOL', 'PE', 'PD', 'MC', 'VOL', 'LD', 'LE'];

    const buckets: Record<string, Player[]> = {};
    const usedIds = new Set<string>();

    positionsList.forEach((pos) => {
      const top4 = combinedPool
        .filter((p) => p.position === pos && !usedIds.has(p.id))
        .sort((a, b) => b.ovr - a.ovr)
        .slice(0, 4);

      let extra = 1;
      while (top4.length < 4) {
        top4.push(
          buildPlayerFromSeed(
            {
              name: `Craque ${pos} #${extra}`,
              pos,
              ovr: 83 - extra,
              age: 23 + extra,
              nat: competition === 'BRASILEIRAO' ? 'BRA' : 'EUR',
              num: 10 + extra,
            },
            'Seleção Livre',
            'SEL',
            competition
          )
        );
        extra++;
      }

      top4.forEach((p) => usedIds.add(p.id));
      buckets[pos] = top4;
    });

    // Interleave rounds 0..3 so all positions appear steadily (#1 stars, #2 stars, #3, #4)
    for (let round = 0; round < 4; round++) {
      for (const pos of positionsList) {
        const candidate = buckets[pos]?.[round];
        if (candidate) interleaved.push(candidate);
      }
    }
  } else {
    // Classic full 12 x X times (11v11) or 4 x X times (4+1)
    const cardsPerClub = teamSize === 5 ? 4 : 12;
    const totalTargetCards = cardsPerClub * Math.max(2, clubsCount);

    const gkCount =
      teamSize === 5
        ? Math.max(2, Math.min(clubsCount, Math.round(totalTargetCards * 0.22)))
        : Math.min(
            Math.floor(totalTargetCards * 0.14),
            Math.max(clubsCount + 2, Math.round(totalTargetCards / 11))
          );
    const defCount =
      teamSize === 5
        ? Math.round(totalTargetCards * 0.34)
        : Math.round((totalTargetCards * 4) / 12);
    const midCount =
      teamSize === 5
        ? Math.round(totalTargetCards * 0.22)
        : Math.round((totalTargetCards * 4) / 12);
    const attCount = Math.max(1, totalTargetCards - gkCount - defCount - midCount);

    const gks = pickMixedOvrSlice(
      combinedPool.filter((p) => p.position === 'GOL'),
      gkCount
    );
    const defs = pickMixedOvrSlice(
      combinedPool.filter((p) => ['ZAG', 'LD', 'LE'].includes(p.position)),
      defCount
    );
    const mids = pickMixedOvrSlice(
      combinedPool.filter((p) => ['VOL', 'MC', 'MEI'].includes(p.position)),
      midCount
    );
    const atts = pickMixedOvrSlice(
      combinedPool.filter((p) => ['PE', 'PD', 'ATA'].includes(p.position)),
      attCount
    );

    const usedIds = new Set<string>();
    const maxLen = Math.max(gks.length, defs.length, mids.length, atts.length);
    for (let i = 0; i < maxLen; i++) {
      for (const candidate of [atts[i], mids[i], defs[i], gks[i]]) {
        if (candidate && !usedIds.has(candidate.id) && interleaved.length < totalTargetCards) {
          interleaved.push(candidate);
          usedIds.add(candidate.id);
        }
      }
    }

    for (const candidate of combinedPool) {
      if (interleaved.length >= totalTargetCards) break;
      if (!usedIds.has(candidate.id)) {
        interleaved.push(candidate);
        usedIds.add(candidate.id);
      }
    }

    let extraIdx = 1;
    while (interleaved.length < totalTargetCards) {
      const posOrder = ['ATA', 'MEI', 'ZAG', 'MC', 'PE', 'LD', 'LE', 'GOL', 'VOL', 'PD'] as const;
      const pos = posOrder[extraIdx % posOrder.length];
      interleaved.push(
        buildPlayerFromSeed(
          {
            name: `Atleta Livre #${extraIdx}`,
            pos,
            ovr: 68 + (extraIdx % 9),
            age: 20 + (extraIdx % 9),
            nat: competition === 'BRASILEIRAO' ? 'BRA' : 'EUR',
            num: 40 + (extraIdx % 50),
          },
          'Agente Livre',
          'LIV',
          competition
        )
      );
      extraIdx++;
    }
  }

  const cardLots: CardAuctionLot[] = interleaved.map((p) => ({
    id: uid('card'),
    tierLabel: p.ovr >= 85 ? 'LENDA' : p.ovr >= 80 ? 'CRAQUE' : 'PROMESSA',
    player: p,
    currentBidM: getAuctionCardStartBidM(p.ovr, startingBudgetM),
    leadingClubId: null,
    leadingName: 'Sem lances',
    secondsLeft: 3,
    resolved: false,
  }));

  return {
    isOpen: true,
    mode: 'CARD_1V1',
    expressMode,
    startTimeLabel: '09:00',
    durationMinutes: 0,
    secondsRemaining: 0,
    finalized: false,
    cardLots,
    activeCardIndex: 0,
  };
}

function buildWorstSystemPlayer(
  club: Club,
  pos: Player['position'],
  competition: 'BRASILEIRAO' | 'CHAMPIONS',
  seq: number,
  ovrRange: 'WORST' | 'AUTO_76' = 'WORST'
): Player {
  const sysNames = [
    'Zé Carlos', 'Claudinho', 'Beto', 'Juninho', 'Valdir', 'Edinho',
    'Marquinhos', 'Tonho', 'Cássio Jr', 'Dudu Silva', 'Nando', 'Cleber',
    'Régis', 'Gilmar', 'Serginho', 'Neto', 'Léo Souza', 'Adriano',
  ];
  const baseNames = [
    'Lucas Alves', 'Matheus Costa', 'Gabriel Rocha', 'Rafael Lima', 'Bruno Martins',
    'Gustavo Dias', 'Thiago Ribeiro', 'Vitor Gomes', 'Caio Ferreira', 'Pedro Moraes',
    'Felipe Duarte', 'Henrique Nogueira', 'Igor Teixeira', 'Danilo Castro',
    'Renato Campos', 'Murilo Braga', 'Vinícius Prado', 'Arthur Mendes',
  ];
  // Uniform OVR 76 for every club so unfilled positions stay equal & competitive,
  // and ONLY auction winners get higher OVR players!
  const ovr = ovrRange === 'AUTO_76' ? 76 : 56 + (seq % 7);
  const poolNames = ovrRange === 'AUTO_76' ? baseNames : sysNames;
  return buildPlayerFromSeed(
    {
      name: `${poolNames[seq % poolNames.length]} (${club.identity.sigla})`,
      pos,
      ovr,
      age: ovrRange === 'AUTO_76' ? 23 + (seq % 5) : 19 + (seq % 14),
      nat: competition === 'BRASILEIRAO' ? 'BRA' : 'EUR',
      num: ovrRange === 'AUTO_76' ? 12 + (seq % 25) : 70 + (seq % 29),
    },
    ovrRange === 'AUTO_76' ? `${club.identity.shortName} Padrão` : `${club.identity.shortName} Reserva`,
    club.identity.sigla,
    competition
  );
}

export function getStarterBaseConfig(startingBudgetM = 500, teamSize: 5 | 11 = 11): {
  slots: Player['position'][];
  feeM: number;
} {
  const slots: Player['position'][] =
    teamSize === 5
      ? ['GOL', 'ZAG']
      : ['GOL', 'ZAG', 'ZAG', 'LD', 'MC', 'ATA'];
  const pct = teamSize === 5 ? 0.12 : 0.14;
  const feeM = Math.max(10, Math.round(startingBudgetM * pct));
  return { slots, feeM };
}

export function buildStarterBasePlayersForClub(
  club: Club,
  competition: 'BRASILEIRAO' | 'CHAMPIONS',
  teamSize: 5 | 11 = 11
): Player[] {
  const { slots } = getStarterBaseConfig(500, teamSize);
  const existing = [...club.players];
  let seq = 0;
  for (const pos of slots) {
    if (existing.length >= slots.length) break;
    const alreadyHasSamePos = existing.filter((p) => p.position === pos).length;
    const targetSamePos = slots.filter((s) => s === pos).length;
    if (alreadyHasSamePos < targetSamePos) {
      existing.push(buildWorstSystemPlayer(club, pos, competition, seq++, 'AUTO_76'));
    } else {
      existing.push(buildWorstSystemPlayer(club, pos, competition, seq++, 'AUTO_76'));
    }
  }
  return existing;
}

export function resolveAuctionCardForBots(
  clubs: Club[],
  card: CardAuctionLot,
  roomStartingBudgetM = 500,
  targetSize: 5 | 11 = 11,
  allowUserClub = false
): { clubs: Club[]; resolvedCard: CardAuctionLot } {
  if (card.resolved) return { clubs, resolvedCard: card };

  const workingClubs = clubs.map((c) => ({ ...c, players: [...c.players] }));
  const ownedIds = new Set(workingClubs.flatMap((c) => c.players.map((p) => p.id)));
  if (ownedIds.has(card.player.id)) {
    return {
      clubs: workingClubs,
      resolvedCard: { ...card, resolved: true, secondsLeft: 0 },
    };
  }

  let tempCard = { ...card };
  // If user skipped while someone already led or no one led yet, let bots settle fast
  if (!tempCard.leadingClubId || tempCard.leadingClubId) {
    for (let round = 0; round < 3; round++) {
      const decision = selectBotAuctionBid({
        clubs: workingClubs,
        card: tempCard,
        roomStartingBudgetM,
        targetSize,
        allowUserClub,
      });
      if (!decision) break;
      tempCard = {
        ...tempCard,
        currentBidM: decision.bidAmountM,
        leadingClubId: decision.bot.id,
        leadingName: decision.bot.identity.shortName,
      };
    }
  }

  if (tempCard.leadingClubId) {
    const winnerIdx = workingClubs.findIndex((c) => c.id === tempCard.leadingClubId);
    const winner = workingClubs[winnerIdx];
    if (winner && winner.players.length < targetSize && winner.budgetM >= tempCard.currentBidM) {
      const nextPlayers = [...winner.players, tempCard.player];
      const lineup = autoSetLineup(nextPlayers, winner.tactics.formation);
      workingClubs[winnerIdx] = {
        ...winner,
        budgetM: winner.budgetM - tempCard.currentBidM,
        players: nextPlayers,
        ...lineup,
      };
    }
  }

  return {
    clubs: workingClubs,
    resolvedCard: {
      ...tempCard,
      secondsLeft: 0,
      resolved: true,
    },
  };
}

export function applyExpressAuctionModeToRoom(room: Room): Room {
  if (room.auction.finalized) return room;
  const targetSize = getRoomTeamSize(room);
  const startingBudgetM = room.startingBudgetM ?? 500;
  const top4Auction = createAuctionState(
    room.competition,
    startingBudgetM,
    room.clubs.length,
    targetSize,
    true
  );

  // Exclude players already signed in this room if user switched mid-auction
  const ownedNames = new Set(
    room.clubs.flatMap((c) => c.players.map((p) => p.name.toLowerCase()))
  );
  const filteredLots = top4Auction.cardLots.filter(
    (card) => !ownedNames.has(card.player.name.toLowerCase())
  );
  const nextLots = filteredLots.length > 0 ? filteredLots : top4Auction.cardLots;

  return {
    ...room,
    auction: {
      ...top4Auction,
      cardLots: nextLots,
      activeCardIndex: 0,
    },
    marketListings: createMarketListingsForRoom(
      room.id,
      room.competition,
      room.clubs,
      nextLots
    ),
  };
}

export function switchRoomToClassicAuction(room: Room): Room {
  if (room.auction.finalized) return room;
  const targetSize = getRoomTeamSize(room);
  const startingBudgetM = room.startingBudgetM ?? 500;
  const resetClubs = room.clubs.map((c) => ({
    ...c,
    budgetM: startingBudgetM,
    players: [],
    starterIds: new Array(targetSize).fill(''),
    benchIds: [],
    reserveIds: [],
  }));
  const classicAuction = createAuctionState(
    room.competition,
    startingBudgetM,
    resetClubs.length,
    targetSize,
    false
  );
  return {
    ...room,
    clubs: resetClubs,
    auction: classicAuction,
    marketListings: createMarketListingsForRoom(
      room.id,
      room.competition,
      resetClubs,
      classicAuction.cardLots
    ),
  };
}

export function finalizeAuctionRosters(
  clubs: Club[],
  cardLots: CardAuctionLot[],
  competition: 'BRASILEIRAO' | 'CHAMPIONS',
  roomStartingBudgetM = 500,
  targetSize: 5 | 11 = 11,
  options?: { draftForUser?: boolean; expressMode?: boolean }
): Club[] {
  const draftForUser = options?.draftForUser ?? false;
  const expressMode = options?.expressMode ?? false;
  const workingClubs = clubs.map((c) => ({ ...c, players: [...c.players] }));
  const ownedPlayerIds = new Set(workingClubs.flatMap((c) => c.players.map((p) => p.id)));

  // 1. Settle remaining unresolved cards among clubs with fewer than targetSize players
  const settledCardLots = cardLots.map((card) => ({ ...card }));
  for (const card of settledCardLots) {
    if (card.resolved || ownedPlayerIds.has(card.player.id)) continue;

    if (card.leadingClubId) {
      const leader = workingClubs.find((c) => c.id === card.leadingClubId);
      if (leader && leader.players.length < targetSize && leader.budgetM >= card.currentBidM) {
        leader.budgetM -= card.currentBidM;
        leader.players.push(card.player);
        ownedPlayerIds.add(card.player.id);
        card.resolved = true;
        continue;
      }
    }

    let tempCard = { ...card };
    for (let round = 0; round < 4; round++) {
      const decision = selectBotAuctionBid({
        clubs: workingClubs,
        card: tempCard,
        roomStartingBudgetM,
        targetSize,
        allowUserClub: draftForUser,
      });
      if (!decision) break;
      tempCard = {
        ...tempCard,
        currentBidM: decision.bidAmountM,
        leadingClubId: decision.bot.id,
        leadingName: decision.bot.identity.shortName,
      };
    }

    if (tempCard.leadingClubId) {
      const winner = workingClubs.find((c) => c.id === tempCard.leadingClubId);
      if (winner && winner.players.length < targetSize && winner.budgetM >= tempCard.currentBidM) {
        winner.budgetM -= tempCard.currentBidM;
        winner.players.push(tempCard.player);
        ownedPlayerIds.add(tempCard.player.id);
        card.leadingClubId = winner.id;
        card.leadingName = winner.identity.shortName;
        card.currentBidM = tempCard.currentBidM;
      }
    }
    card.resolved = true;
  }

  // 2 & 3. In Classic mode only, distribute unsold players.
  // In Express (Top-4 per position) mode: DO NOT give away unsold stars for free!
  // Everyone who didn't buy a position receives the EXACT same equal competitive 76 OVR player,
  // so ONLY clubs that actually won players in the auction get higher OVR stars.
  if (!expressMode) {
    const unsoldPool = settledCardLots
      .filter((card) => !ownedPlayerIds.has(card.player.id))
      .map((card) => card.player)
      .sort((a, b) => a.ovr - b.ovr);

    let safety = 0;
    while (safety < 500 && unsoldPool.length > 0) {
      safety++;
      const needy = workingClubs
        .filter((c) => c.players.length < targetSize)
        .sort((a, b) => a.players.length - b.players.length);
      if (needy.length === 0) break;

      const target = needy[0];
      const hasGk = target.players.some((p) => p.position === 'GOL');
      let pickIdx = 0;
      if (!hasGk) {
        const gkIdx = unsoldPool.findIndex((p) => p.position === 'GOL');
        if (gkIdx >= 0) pickIdx = gkIdx;
      } else {
        const outfieldIdx = unsoldPool.findIndex((p) => p.position !== 'GOL');
        if (outfieldIdx >= 0) pickIdx = outfieldIdx;
      }

      const [picked] = unsoldPool.splice(pickIdx, 1);
      if (picked) {
        target.players.push(picked);
      }
    }
  }

  // 4. Fill remaining empty positions for every club so all teams are complete & competitive
  const outfieldCycle: Player['position'][] =
    targetSize === 5
      ? ['ZAG', 'MEI', 'ZAG', 'ATA']
      : ['ZAG', 'ZAG', 'LD', 'LE', 'VOL', 'MC', 'MEI', 'PE', 'PD', 'ATA'];
  const desiredOutfieldStarters = targetSize - 1;
  const desiredTotalSquad = targetSize === 5 ? 8 : 16;

  return workingClubs.map((club) => {
    const defaultForm: FormationId =
      targetSize === 5 && FORMATIONS[club.tactics.formation]?.length !== 5
        ? '1-2-1 (4+1)'
        : targetSize === 11 && FORMATIONS[club.tactics.formation]?.length !== 11
        ? '4-3-3 Ofensivo'
        : club.tactics.formation;
    const targetSlots = FORMATIONS[defaultForm];
    const minZagsNeeded = targetSlots.filter((s) => s.label === 'ZAG').length;

    let seq = 0;
    while (
      club.players.length < desiredTotalSquad ||
      !club.players.some((p) => p.position === 'GOL') ||
      club.players.filter((p) => p.position === 'ZAG').length < minZagsNeeded ||
      club.players.filter((p) => p.position !== 'GOL').length < desiredOutfieldStarters
    ) {
      const gkCountInClub = club.players.filter((p) => p.position === 'GOL').length;
      const zagCountInClub = club.players.filter((p) => p.position === 'ZAG').length;
      const outfieldCount = club.players.length - gkCountInClub;

      const currentLineup = autoSetLineup(club.players, defaultForm);
      const missingSlotIdx = targetSlots.findIndex((slot, idx) => {
        const pid = currentLineup.starterIds[idx];
        const pl = club.players.find((p) => p.id === pid);
        return !pl || !canPlayerPlaySlot(pl, slot, idx);
      });

      let pos: Player['position'];
      if (gkCountInClub === 0) {
        pos = 'GOL';
      } else if (zagCountInClub < minZagsNeeded) {
        pos = 'ZAG';
      } else if (missingSlotIdx > 0) {
        pos = targetSlots[missingSlotIdx].label;
      } else if (outfieldCount < desiredOutfieldStarters) {
        pos = outfieldCycle[outfieldCount % outfieldCycle.length];
      } else if (gkCountInClub < 2 && club.players.length >= targetSize && club.players.length < desiredTotalSquad) {
        pos = 'GOL';
      } else {
        pos = outfieldCycle[outfieldCount % outfieldCycle.length];
      }

      // In Top-4 Express mode, EVERY unfilled slot gets an identical competitive OVR 76 player
      const fillRange = expressMode || draftForUser ? 'AUTO_76' : 'WORST';
      club.players.push(buildWorstSystemPlayer(club, pos, competition, seq++, fillRange));
      if (seq > 24) break;
    }

    const lineup = autoSetLineup(club.players, defaultForm);
    return {
      ...club,
      tactics: { ...club.tactics, formation: defaultForm },
      ...lineup,
    };
  });
}

export function fillRemainingSquadIfNeeded(
  club: Club,
  competition: 'BRASILEIRAO' | 'CHAMPIONS',
  targetSize: 5 | 11 = 11
): Club {
  const minPlayers = targetSize === 5 ? 8 : 18;
  const formation: FormationId =
    targetSize === 5 && FORMATIONS[club.tactics.formation]?.length !== 5
      ? '1-2-1 (4+1)'
      : targetSize === 11 && FORMATIONS[club.tactics.formation]?.length !== 11
      ? '4-3-3 Ofensivo'
      : club.tactics.formation;

  if (club.players.length >= minPlayers) {
    const lineup = autoSetLineup(club.players, formation);
    return { ...club, tactics: { ...club.tactics, formation }, ...lineup };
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
    if (nextPlayers.length >= minPlayers) break;
    const samePosCount = nextPlayers.filter((p) => p.position === candidate.position).length;
    if (!currentNames.has(candidate.name.toLowerCase()) && samePosCount < 2) {
      nextPlayers.push(candidate);
      currentNames.add(candidate.name.toLowerCase());
    }
  }

  for (const candidate of baseRoster) {
    if (nextPlayers.length >= minPlayers) break;
    if (!currentNames.has(candidate.name.toLowerCase())) {
      nextPlayers.push(candidate);
      currentNames.add(candidate.name.toLowerCase());
    }
  }

  const lineup = autoSetLineup(nextPlayers, formation);
  return {
    ...club,
    tactics: { ...club.tactics, formation },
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
  teamSize?: TeamSizeMode;
  tactics?: TeamTactics;
}): Club {
  const teamSize: 5 | 11 = params.teamSize === 5 ? 5 : 11;
  const formation: FormationId =
    params.tactics?.formation ?? (teamSize === 5 ? '1-2-1 (4+1)' : '4-3-3 Ofensivo');
  const lineup = autoSetLineup(params.players, formation);
  return {
    id: uid('club'),
    roomId: params.roomId,
    isUser: params.isUser,
    managerName: params.managerName,
    managerCode: params.managerCode,
    identity: params.identity,
    budgetM: params.budgetM ?? 500,
    morale: 90,
    starterIds: lineup.starterIds,
    benchIds: lineup.benchIds,
    reserveIds: lineup.reserveIds,
    players: params.players,
    tactics: params.tactics ? { ...params.tactics, formation } : { ...DEFAULT_TACTICS, formation },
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
    winStreak: 0,
    bestWinStreak: 0,
    cleanSheets: 0,
    managerXp: 0,
    claimedMissionIds: [],
    stylesWonWith: [],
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
  teamSize?: TeamSizeMode;
  startingBudgetM?: number;
  auctionStyle?: 'EXPRESS' | 'CLASSIC';
}): Room {
  const roomId = uid('room');
  const clubsCount = params.maxClubs ?? 12;
  const teamSize: 5 | 11 = params.teamSize === 5 ? 5 : 11;
  const startingBudgetM = Math.max(100, Math.min(2000, Math.round(params.startingBudgetM ?? 500)));
  const useExpressAuction = (params.auctionStyle ?? 'EXPRESS') === 'EXPRESS';
  const clubs: Club[] = [];
  const seeds = REAL_CLUB_SEEDS.filter((s) => s.competition === params.competition);

  if (params.includeUser) {
    clubs.push(
      buildClub({
        roomId,
        isUser: true,
        managerName: params.userProfile.name,
        managerCode: params.userProfile.userCode,
        identity: params.userClubIdentity,
        players: [],
        budgetM: startingBudgetM,
        teamSize,
      })
    );
  }

  let presetIdx = 0;
  while (clubs.length < clubsCount) {
    const preset = BOT_CLUB_PRESETS[presetIdx % BOT_CLUB_PRESETS.length];
    const seed = seeds[(presetIdx + 1) % Math.max(1, seeds.length)];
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
        players: params.includeUser
          ? []
          : seed && presetIdx < seeds.length - 1
          ? createSquadFromClubSeed(seed)
          : createGenericRoster(
              preset.sigla,
              preset.fullName,
              params.competition,
              presetIdx % 3 === 0 ? 2 : presetIdx % 3 === 1 ? 0 : -1
            ),
        budgetM: startingBudgetM,
        teamSize,
        tactics: buildBotDistinctTactics(presetIdx, teamSize),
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
  const auction = createAuctionState(
    params.competition,
    startingBudgetM,
    clubs.length,
    teamSize,
    useExpressAuction
  );
  const marketListings = createMarketListingsForRoom(
    roomId,
    params.competition,
    clubs,
    auction.cardLots
  );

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
    teamSize,
    startingBudgetM,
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
  userProfile: UserProfile,
  startingBudgetM = 500,
  teamSize: TeamSizeMode = 11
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
        teamSize,
        startingBudgetM,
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

  const teamSize: 5 | 11 = home.starterIds.length === 5 ? 5 : 11;
  const homeMatchup = evaluateTacticalMatchup(home.tactics, away.tactics, teamSize, home, away);
  const awayMatchup = evaluateTacticalMatchup(away.tactics, home.tactics, teamSize, away, home);
  const homeChem = evaluateSquadChemistry(home);
  const awayChem = evaluateSquadChemistry(away);

  const hAtkTotal =
    hStr.attack * (1 + homeMatchup.attackEdge + homeChem.attackBonus);
  const hDefTotal =
    hStr.defense * (1 + homeMatchup.defenseEdge + homeChem.defenseBonus);
  const aAtkTotal =
    aStr.attack * (1 + awayMatchup.attackEdge + awayChem.attackBonus);
  const aDefTotal =
    aStr.defense * (1 + awayMatchup.defenseEdge + awayChem.defenseBonus);

  const homeDiff = (hAtkTotal - aDefTotal + 2.5) / 10;
  const awayDiff = (aAtkTotal - hDefTotal) / 10;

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

  const homeHard =
    home.tactics.opponentPlan?.tackleIntensity === 'HARD' ||
    (home.tactics.opponentPlan?.hardTacklePlayerIds?.length ?? 0) > 0;
  const awayHard =
    away.tactics.opponentPlan?.tackleIntensity === 'HARD' ||
    (away.tactics.opponentPlan?.hardTacklePlayerIds?.length ?? 0) > 0;
  const yellowProb = 0.45 + (homeHard ? 0.14 : 0) + (awayHard ? 0.14 : 0);

  if (Math.random() < yellowProb) {
    const targetClub =
      homeHard && !awayHard && Math.random() < 0.65
        ? home
        : awayHard && !homeHard && Math.random() < 0.65
        ? away
        : Math.random() < 0.5
        ? home
        : away;
    const assignedMarkers = targetClub.tactics.opponentPlan?.manMarks
      ?.filter((m) => m.intensity === 'HARD_TACKLE')
      .map((m) => targetClub.players.find((pl) => pl.id === m.markerPlayerId))
      .filter((pl): pl is Player => Boolean(pl));
    const p =
      assignedMarkers && assignedMarkers.length > 0 && Math.random() < 0.65
        ? assignedMarkers[Math.floor(Math.random() * assignedMarkers.length)]
        : pickAssister(targetClub);
    if (p) {
      yellows.push({ clubId: targetClub.id, playerId: p.id });
      events.push({
        minute: 18 + Math.floor(Math.random() * 68),
        type: 'YELLOW',
        teamId: targetClub.id,
        playerName: p.shortName,
        description: `Cartão amarelo para ${p.shortName} (${targetClub.identity.sigla})${
          targetClub.tactics.opponentPlan?.tackleIntensity === 'HARD' ? ' por chegada forte' : ''
        }.`,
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

    const payout = calculateMatchPayout({
      goalsFor: gf,
      goalsAgainst: ga,
      won: win,
      draw,
      prevWinStreak: club.winStreak ?? 0,
    });
    const nextBestStreak = Math.max(club.bestWinStreak ?? 0, payout.nextWinStreak);
    const nextCleanSheets = (club.cleanSheets ?? 0) + (ga === 0 ? 1 : 0);
    const prevStyles = club.stylesWonWith || [];
    const nextStylesWon =
      win && !prevStyles.includes(club.tactics.playStyle)
        ? [...prevStyles, club.tactics.playStyle]
        : prevStyles;

    return {
      ...club,
      budgetM: club.budgetM + payout.totalCashM,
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
      winStreak: payout.nextWinStreak,
      bestWinStreak: nextBestStreak,
      cleanSheets: nextCleanSheets,
      managerXp: (club.managerXp ?? 0) + payout.xpEarned,
      stylesWonWith: nextStylesWon,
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

  let workingClubs = working.clubs.map((c) =>
    tickClubBetweenRounds(c, working.competition)
  );

  // Process bot purchases on player-listed market offers when the transfer window is open
  let nextMarketListings = sanitizeMarketListingsForRoom({
    ...working,
    clubs: workingClubs,
  });

  if (working.auction.finalized && !finished && isMarketOpenForRoom(working)) {
    const scale = Math.max(0.25, (working.startingBudgetM ?? 500) / 500);
    const maxBotSquad = getRoomTeamSize(working) === 5 ? 11 : 22;
    const remainingListings: MarketListing[] = [];

    for (const listing of nextMarketListings) {
      if (!listing.sellerClubId) {
        remainingListings.push(listing);
        continue;
      }
      const seller = workingClubs.find((c) => c.id === listing.sellerClubId);
      if (!seller || !seller.players.some((p) => p.id === listing.player.id)) {
        continue;
      }

      const fairValueM = Math.max(
        10,
        Math.round(getOvrValuation500M(listing.player.ovr) * scale)
      );
      const ratio = listing.priceM / Math.max(1, fairValueM);
      const buyChance =
        ratio <= 0.85
          ? 0.92
          : ratio <= 1.05
          ? 0.72
          : ratio <= 1.25
          ? 0.38
          : ratio <= 1.45
          ? 0.14
          : 0;

      const candidateBots = workingClubs
        .filter(
          (c) =>
            !c.isUser &&
            c.id !== listing.sellerClubId &&
            c.budgetM >= listing.priceM &&
            c.players.length < maxBotSquad &&
            !c.players.some((p) => p.id === listing.player.id)
        )
        .sort((a, b) => b.budgetM - a.budgetM);

      const buyer =
        buyChance > 0 && candidateBots.length > 0 && Math.random() < buyChance
          ? candidateBots[Math.floor(Math.random() * Math.min(3, candidateBots.length))]
          : null;

      if (!buyer) {
        remainingListings.push(listing);
        continue;
      }

      workingClubs = workingClubs.map((c) => {
        if (c.id === buyer.id) {
          const nextPlayers = [...c.players, listing.player];
          const lineup = autoSetLineup(nextPlayers, c.tactics.formation);
          return {
            ...c,
            budgetM: c.budgetM - listing.priceM,
            players: nextPlayers,
            ...lineup,
          };
        }
        if (c.id === seller.id) {
          const remainingPlayers = c.players.filter((p) => p.id !== listing.player.id);
          const lineup = autoSetLineup(remainingPlayers, c.tactics.formation);
          return {
            ...c,
            budgetM: c.budgetM + listing.priceM,
            players: remainingPlayers,
            ...lineup,
          };
        }
        return c;
      });
    }

    nextMarketListings = remainingListings;
  }

  const updatedFixtures = working.fixtures.map((f) =>
    !finished && f.round === nextRound && f.status === 'SCHEDULED'
      ? { ...f, status: 'READY' as const }
      : f
  );

  const standings = getSortedStandings(workingClubs);

  return {
    ...working,
    clubs: workingClubs,
    marketListings: nextMarketListings,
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
  settings: AdminSettings,
  activeRoomId?: string
): { libertadores: LibertadoresState; updatedRooms: Room[] } {
  const bonuses = getLibertadoresBonuses(settings);
  const qualifiers: LibertadoresGroupEntry[] = [];

  // Select up to 6 rooms for the 24-team (6x4) Libertadores, always prioritizing activeRoomId
  const orderedRooms = activeRoomId
    ? [
        ...rooms.filter((r) => r.id === activeRoomId),
        ...rooms.filter((r) => r.id !== activeRoomId),
      ]
    : rooms;
  const qualifyingRoomIds = new Set(orderedRooms.slice(0, 6).map((r) => r.id));

  const updatedRooms = rooms.map((room, rIdx) => {
    const roomNum = room.roomNumber ?? rIdx + 1;
    const finishedRoom =
      room.status === 'FINISHED' ? room : simulateToEndOfRoom(room);

    if (!qualifyingRoomIds.has(room.id)) {
      return finishedRoom;
    }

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
