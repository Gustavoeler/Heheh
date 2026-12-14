import {
  FORMATIONS,
  PLAY_STYLES,
  canPlayerPlaySlot,
  getFormationsForTeamSize,
} from '../data/realPlayers';
import {
  AttackFocus,
  ChannelLock,
  Club,
  DefensiveLine,
  FormationId,
  ManMarkIntensity,
  Mentality,
  OpponentManMarkRule,
  OpponentTacticalPlan,
  PassingStyle,
  Player,
  PlayStyleId,
  PressureLevel,
  ShotInstruction,
  TeamTackleIntensity,
  TeamTactics,
} from '../types/game';

export interface PlayStyleIntel {
  id: PlayStyleId;
  strongAgainst: PlayStyleId[];
  weakAgainst: PlayStyleId[];
  strongLabel: string;
  weakLabel: string;
  idealFormations11: FormationId[];
  idealFormations5: FormationId[];
  keyAttributes: string;
  coachTip: string;
}

export const PLAY_STYLE_INTEL: Record<PlayStyleId, PlayStyleIntel> = {
  CONTRA_ATAQUE_RAPIDO: {
    id: 'CONTRA_ATAQUE_RAPIDO',
    strongAgainst: ['PRESSAO_ALTA', 'TUDO_OU_NADA', 'TIKI_TAKA'],
    weakAgainst: ['LINHA_BAIXA', 'CONTROLE_DE_RITMO'],
    strongLabel: 'Pressão Alta e Tudo ou Nada',
    weakLabel: 'Linha Baixa e Controle de Ritmo',
    idealFormations11: ['5-3-2', '4-4-2 Clássico', '4-2-3-1'],
    idealFormations5: ['2-1-1 (4+1)', '3-1 (4+1)'],
    keyAttributes: 'VEL + FIN no ataque',
    coachTip: 'Letal contra quem adianta a linha defensiva; sofre contra retrancas fechadas.',
  },
  POSSE_DE_BOLA: {
    id: 'POSSE_DE_BOLA',
    strongAgainst: ['JOGO_DIRETO', 'TUDO_OU_NADA'],
    weakAgainst: ['PRESSAO_ALTA', 'TRANSICAO_RAPIDA'],
    strongLabel: 'Jogo Direto e Tudo ou Nada',
    weakLabel: 'Pressão Alta e Transição Rápida',
    idealFormations11: ['4-2-3-1', '3-5-2', '4-1-4-1'],
    idealFormations5: ['1-2-1 (4+1)', '2-1-1 (4+1)'],
    keyAttributes: 'PAS + DRI no meio-campo',
    coachTip: 'Cansa o adversário e controla o placar, mas precisa de passe seguro contra pressão.',
  },
  PRESSAO_ALTA: {
    id: 'PRESSAO_ALTA',
    strongAgainst: ['POSSE_DE_BOLA', 'TIKI_TAKA', 'CONTROLE_DE_RITMO'],
    weakAgainst: ['CONTRA_ATAQUE_RAPIDO', 'JOGO_DIRETO'],
    strongLabel: 'Posse, Tiki-Taka e Controle',
    weakLabel: 'Contra-Ataque e Jogo Direto',
    idealFormations11: ['4-3-3 Ofensivo', '4-2-3-1'],
    idealFormations5: ['1-1-2 (4+1)', '1-2-1 (4+1)'],
    keyAttributes: 'FIS + DEF + energia alta',
    coachTip: 'Rouba bolas perto do gol rival, porém consome muita energia após os 65 minutos.',
  },
  TIKI_TAKA: {
    id: 'TIKI_TAKA',
    strongAgainst: ['JOGO_DIRETO', 'TUDO_OU_NADA', 'LINHA_BAIXA'],
    weakAgainst: ['PRESSAO_ALTA', 'CONTRA_ATAQUE_RAPIDO'],
    strongLabel: 'Jogo Direto e Linha Baixa',
    weakLabel: 'Pressão Alta e Contra-Ataque',
    idealFormations11: ['4-2-3-1', '4-1-4-1', '3-5-2'],
    idealFormations5: ['1-2-1 (4+1)', '2-1-1 (4+1)'],
    keyAttributes: 'PAS + DRI altos',
    coachTip: 'Triangulações curtas envolvem defesas fechadas; vulnerável a roubadas na saída.',
  },
  JOGO_DIRETO: {
    id: 'JOGO_DIRETO',
    strongAgainst: ['PRESSAO_ALTA', 'TUDO_OU_NADA'],
    weakAgainst: ['POSSE_DE_BOLA', 'TIKI_TAKA', 'LINHA_BAIXA'],
    strongLabel: 'Pressão Alta e Tudo ou Nada',
    weakLabel: 'Posse de Bola e Linha Baixa',
    idealFormations11: ['4-4-2 Clássico', '5-3-2'],
    idealFormations5: ['2-2 (4+1)', '1-1-2 (4+1)'],
    keyAttributes: 'FIN + FIS nos atacantes',
    coachTip: 'Salta o meio-campo pressionado com lançamentos diretos para a dupla de frente.',
  },
  LINHA_BAIXA: {
    id: 'LINHA_BAIXA',
    strongAgainst: ['CONTRA_ATAQUE_RAPIDO', 'TRANSICAO_RAPIDA', 'JOGO_DIRETO'],
    weakAgainst: ['ALAS_OFENSIVOS', 'TIKI_TAKA', 'TUDO_OU_NADA'],
    strongLabel: 'Contra-Ataque e Jogo Direto',
    weakLabel: 'Alas Ofensivos e Tiki-Taka',
    idealFormations11: ['5-3-2', '4-1-4-1', '4-4-2 Clássico'],
    idealFormations5: ['3-1 (4+1)', '2-1-1 (4+1)'],
    keyAttributes: 'DEF + FIS na zaga',
    coachTip: 'Fecha o funil central e segura vitórias; cuidado com cruzamentos pelos lados.',
  },
  ALAS_OFENSIVOS: {
    id: 'ALAS_OFENSIVOS',
    strongAgainst: ['LINHA_BAIXA', 'CONTROLE_DE_RITMO'],
    weakAgainst: ['TRANSICAO_RAPIDA', 'CONTRA_ATAQUE_RAPIDO'],
    strongLabel: 'Linha Baixa e Retrancas',
    weakLabel: 'Transição Rápida pelos lados',
    idealFormations11: ['4-3-3 Ofensivo', '3-5-2', '4-1-4-1'],
    idealFormations5: ['1-2-1 (4+1)', '1-1-2 (4+1)'],
    keyAttributes: 'VEL + PAS em PE/PD/LE/LD',
    coachTip: 'Abre defesas fechadas com cruzamentos, mas deixa espaço nas costas dos laterais.',
  },
  TRANSICAO_RAPIDA: {
    id: 'TRANSICAO_RAPIDA',
    strongAgainst: ['ALAS_OFENSIVOS', 'POSSE_DE_BOLA'],
    weakAgainst: ['LINHA_BAIXA', 'CONTROLE_DE_RITMO'],
    strongLabel: 'Alas Ofensivos e Posse de Bola',
    weakLabel: 'Linha Baixa compacta',
    idealFormations11: ['4-2-3-1', '4-3-3 Ofensivo', '4-4-2 Clássico'],
    idealFormations5: ['1-2-1 (4+1)', '2-2 (4+1)'],
    keyAttributes: 'VEL + PAS equilibrados',
    coachTip: 'Acelera assim que recupera a posse para pegar o adversário desarrumado.',
  },
  CONTROLE_DE_RITMO: {
    id: 'CONTROLE_DE_RITMO',
    strongAgainst: ['CONTRA_ATAQUE_RAPIDO', 'TUDO_OU_NADA', 'TRANSICAO_RAPIDA'],
    weakAgainst: ['PRESSAO_ALTA', 'ALAS_OFENSIVOS'],
    strongLabel: 'Contra-Ataque e Tudo ou Nada',
    weakLabel: 'Pressão Alta e Alas Ofensivos',
    idealFormations11: ['4-2-3-1', '4-1-4-1', '4-4-2 Clássico'],
    idealFormations5: ['2-1-1 (4+1)', '3-1 (4+1)'],
    keyAttributes: 'PAS + FIS estáveis',
    coachTip: 'Economiza fôlego no 1º tempo para dominar os minutos finais quando o rival cansar.',
  },
  TUDO_OU_NADA: {
    id: 'TUDO_OU_NADA',
    strongAgainst: ['LINHA_BAIXA'],
    weakAgainst: ['CONTRA_ATAQUE_RAPIDO', 'POSSE_DE_BOLA', 'CONTROLE_DE_RITMO'],
    strongLabel: 'Retrancas (Linha Baixa)',
    weakLabel: 'Contra-Ataque e Controle de Ritmo',
    idealFormations11: ['4-3-3 Ofensivo', '3-5-2'],
    idealFormations5: ['1-1-2 (4+1)', '2-2 (4+1)'],
    keyAttributes: 'FIN + FIS + banco descansado',
    coachTip: 'Pressão total para buscar o gol; alto risco de levar gol em contra-ataques.',
  },
};

export interface TacticalMatchupReport {
  netAdvantagePct: number; // roughly -14 .. +14
  attackEdge: number; // -0.15 .. +0.15
  defenseEdge: number; // -0.15 .. +0.15
  possessionEdge: number; // -0.15 .. +0.15
  verdict: 'VANTAGEM' | 'EQUILIBRADO' | 'DESVANTAGEM';
  headline: string;
  reasons: string[];
  recommendedCounter: {
    playStyle: PlayStyleId;
    playStyleName: string;
    mentality: Mentality;
    defensiveLine: DefensiveLine;
    passingStyle: PassingStyle;
    attackFocus: AttackFocus;
    reason: string;
    expectedGainPct: number;
  };
}

export interface SquadChemistryReport {
  score: number; // 0..100
  label: string;
  attackBonus: number;
  defenseBonus: number;
  outOfPositionCount: number;
  avgEnergy: number;
  strengths: string[];
  issues: string[];
}

export function evaluateTacticalMatchup(
  own: TeamTactics,
  opp: TeamTactics,
  teamSize: 5 | 11 = 11,
  ownClub?: Club,
  oppClub?: Club
): TacticalMatchupReport {
  let score = 0;
  let attackEdge = 0;
  let defenseEdge = 0;
  let possessionEdge = 0;
  const reasons: string[] = [];

  const ownIntel = PLAY_STYLE_INTEL[own.playStyle];
  const oppIntel = PLAY_STYLE_INTEL[opp.playStyle];

  if (ownIntel?.strongAgainst.includes(opp.playStyle)) {
    score += 6;
    attackEdge += 0.06;
    defenseEdge += 0.03;
    reasons.push(
      `Seu estilo (${PLAY_STYLES.find((s) => s.id === own.playStyle)?.name}) encaixa bem contra ${
        PLAY_STYLES.find((s) => s.id === opp.playStyle)?.name
      }.`
    );
  }
  if (oppIntel?.strongAgainst.includes(own.playStyle)) {
    score -= 6;
    attackEdge -= 0.04;
    defenseEdge -= 0.05;
    reasons.push(
      `Cuidado: o estilo rival (${
        PLAY_STYLES.find((s) => s.id === opp.playStyle)?.name
      }) explora vulnerabilidades da sua proposta.`
    );
  }

  // Defensive line vs vertical / wing attacks
  if (opp.defensiveLine === 'ADIANTADA') {
    if (
      own.playStyle === 'CONTRA_ATAQUE_RAPIDO' ||
      own.playStyle === 'JOGO_DIRETO' ||
      own.playStyle === 'TRANSICAO_RAPIDA' ||
      own.attackFocus === 'COUNTER'
    ) {
      score += 4;
      attackEdge += 0.05;
      reasons.push('Sua saída vertical explora o espaço atrás da linha adiantada rival.');
    } else if (own.passingStyle === 'CURTO' && own.playStyle === 'POSSE_DE_BOLA') {
      score -= 2;
      possessionEdge -= 0.04;
      reasons.push('Linha alta rival pode encurtar seus passes curtos na saída.');
    }
  } else if (opp.defensiveLine === 'RECUADA') {
    if (
      own.playStyle === 'ALAS_OFENSIVOS' ||
      own.attackFocus === 'LEFT' ||
      own.attackFocus === 'RIGHT' ||
      own.setPieceMode === 'AERIAL'
    ) {
      score += 4;
      attackEdge += 0.05;
      reasons.push('Jogo aberto pelas pontas ajuda a furar a linha recuada do adversário.');
    } else if (own.playStyle === 'CONTRA_ATAQUE_RAPIDO') {
      score -= 3;
      attackEdge -= 0.04;
      reasons.push('Rival recua a zaga e tira o espaço do seu contra-ataque.');
    }
  }

  // High pressure vs short passing without possession structure
  if (
    opp.pressure === 'ALTA' &&
    own.passingStyle === 'CURTO' &&
    own.playStyle !== 'TIKI_TAKA' &&
    own.playStyle !== 'POSSE_DE_BOLA'
  ) {
    score -= 3;
    possessionEdge -= 0.05;
    defenseEdge -= 0.02;
    reasons.push('Passe curto sob pressão alta rival aumenta risco de roubada perto da área.');
  }

  // Own high line exposure against pace/direct rival
  if (
    own.defensiveLine === 'ADIANTADA' &&
    (opp.playStyle === 'CONTRA_ATAQUE_RAPIDO' ||
      opp.playStyle === 'JOGO_DIRETO' ||
      opp.attackFocus === 'COUNTER')
  ) {
    score -= 4;
    defenseEdge -= 0.05;
    reasons.push('Sua linha adiantada deixa espaço perigoso para lançamentos diretos do rival.');
  }

  // Flank exploit vs 3-back or attacking-wing formations
  if (
    (opp.formation === '3-5-2' ||
      opp.formation === '4-3-3 Ofensivo' ||
      opp.formation === '1-1-2 (4+1)') &&
    (own.playStyle === 'ALAS_OFENSIVOS' ||
      own.attackFocus === 'LEFT' ||
      own.attackFocus === 'RIGHT')
  ) {
    score += 3;
    attackEdge += 0.04;
    reasons.push(`Ataque pelos flancos castiga os corredores da formação ${opp.formation}.`);
  }

  // Midfield control advantage
  if (
    (own.playStyle === 'TIKI_TAKA' || own.playStyle === 'POSSE_DE_BOLA') &&
    (opp.formation === '5-3-2' || opp.formation === '4-4-2 Clássico' || opp.formation === '2-2 (4+1)')
  ) {
    score += 2;
    possessionEdge += 0.06;
  }

  // Formation + style natural synergy check
  const idealForms = teamSize === 5 ? ownIntel?.idealFormations5 : ownIntel?.idealFormations11;
  if (idealForms?.includes(own.formation)) {
    score += 2;
    attackEdge += 0.02;
    defenseEdge += 0.02;
    reasons.push(`A formação ${own.formation} potencializa seu estilo atual.`);
  }

  // Opponent study & targeted instructions edge
  const plan = own.opponentPlan;
  if (plan) {
    const oppPlayerSet = oppClub ? new Set(oppClub.players.map((p) => p.id)) : null;
    const ownStarterSet = ownClub ? new Set(ownClub.starterIds.filter(Boolean)) : null;

    const validMarks = (plan.manMarks || []).filter((rule) => {
      if (!rule.targetPlayerId || !rule.markerPlayerId) return false;
      if (oppPlayerSet && !oppPlayerSet.has(rule.targetPlayerId)) return false;
      if (ownStarterSet && !ownStarterSet.has(rule.markerPlayerId)) return false;
      return true;
    });

    if (validMarks.length > 0) {
      let markGain = 0;
      validMarks.slice(0, 3).forEach((rule) => {
        const marker = ownClub?.players.find((p) => p.id === rule.markerPlayerId);
        const markerBonus = marker ? Math.max(0.6, (marker.stats.def + marker.stats.fis) / 160) : 1;
        markGain += (rule.intensity === 'HARD_TACKLE' ? 2.1 : 1.6) * markerBonus;
      });
      const capped = Math.min(5, markGain);
      score += capped;
      defenseEdge += capped * 0.012;
      reasons.push(
        `Plano de marcação individual ativo em ${validMarks.length} destaque(s) do adversário.`
      );
    }

    const hardTargets = (plan.hardTacklePlayerIds || []).filter(
      (id) => !oppPlayerSet || oppPlayerSet.has(id)
    );
    if (hardTargets.length > 0) {
      score += Math.min(2, hardTargets.length * 0.8);
      defenseEdge += Math.min(0.025, hardTargets.length * 0.01);
    }

    if (plan.lockChannel && plan.lockChannel !== 'NONE') {
      const oppPreferred = opp.attackFocus;
      if (
        (plan.lockChannel === 'LEFT' && oppPreferred === 'LEFT') ||
        (plan.lockChannel === 'RIGHT' && oppPreferred === 'RIGHT') ||
        (plan.lockChannel === 'CENTER' && (oppPreferred === 'CENTER' || opp.playStyle === 'TIKI_TAKA'))
      ) {
        score += 2.5;
        defenseEdge += 0.03;
        reasons.push(`Bloqueio de setor fecha o corredor preferido do rival.`);
      } else {
        score += 1;
        defenseEdge += 0.012;
      }
    }

    if (plan.shotInstruction === 'LONG_SHOTS' && (opp.defensiveLine === 'RECUADA' || opp.playStyle === 'LINHA_BAIXA')) {
      score += 2;
      attackEdge += 0.025;
      reasons.push('Ordem de chutes de longe pune a retranca adversária.');
    } else if (plan.shotInstruction === 'INSIDE_BOX' && opp.defensiveLine === 'ADIANTADA') {
      score += 1.5;
      attackEdge += 0.02;
    }

    if (plan.offsideTrap && own.defensiveLine !== 'RECUADA') {
      score += 1.5;
      defenseEdge += 0.022;
    }
  }

  const clampedScore = Math.max(-14, Math.min(16, Math.round(score)));
  const verdict: TacticalMatchupReport['verdict'] =
    clampedScore >= 3 ? 'VANTAGEM' : clampedScore <= -3 ? 'DESVANTAGEM' : 'EQUILIBRADO';

  const headline =
    verdict === 'VANTAGEM'
      ? `Vantagem Tática (+${clampedScore}%) · Leitura favorável contra ${opp.formation}`
      : verdict === 'DESVANTAGEM'
      ? `Alerta Tático (${clampedScore}%) · Rival leva vantagem no encaixe`
      : 'Duelo Tático Equilibrado · Decisão nos detalhes e na escalação';

  if (reasons.length === 0) {
    reasons.push('As duas equipes se anulam taticamente; ajustes finos e substituições farão diferença.');
  }

  const recommendedCounter = computeRecommendedCounter(own, opp, teamSize, clampedScore);

  return {
    netAdvantagePct: clampedScore,
    attackEdge: Math.max(-0.15, Math.min(0.16, attackEdge)),
    defenseEdge: Math.max(-0.15, Math.min(0.16, defenseEdge)),
    possessionEdge: Math.max(-0.15, Math.min(0.15, possessionEdge)),
    verdict,
    headline,
    reasons,
    recommendedCounter,
  };
}

function computeRecommendedCounter(
  currentOwn: TeamTactics,
  opp: TeamTactics,
  teamSize: 5 | 11,
  currentScore: number
): TacticalMatchupReport['recommendedCounter'] {
  let playStyle: PlayStyleId = 'TRANSICAO_RAPIDA';
  let mentality: Mentality = 'EQUILIBRADO';
  let defensiveLine: DefensiveLine = 'EQUILIBRADA';
  let passingStyle: PassingStyle = 'MISTO';
  let attackFocus: AttackFocus = 'BALANCED';
  let reason = 'Equilibra transição rápida e proteção defensiva contra a proposta do rival.';

  if (opp.playStyle === 'PRESSAO_ALTA' || opp.defensiveLine === 'ADIANTADA' || opp.playStyle === 'TUDO_OU_NADA') {
    playStyle = 'CONTRA_ATAQUE_RAPIDO';
    mentality = 'EQUILIBRADO';
    defensiveLine = 'RECUADA';
    passingStyle = 'LONGO';
    attackFocus = 'COUNTER';
    reason = 'Recua a linha e lança em velocidade nas costas da marcação alta adversária.';
  } else if (opp.playStyle === 'LINHA_BAIXA' || opp.mentality === 'RETRANCA' || opp.defensiveLine === 'RECUADA') {
    playStyle = 'ALAS_OFENSIVOS';
    mentality = 'OFENSIVO';
    defensiveLine = 'EQUILIBRADA';
    passingStyle = 'MISTO';
    attackFocus = 'LEFT';
    reason = 'Abre o campo com pontas e laterais para furar o ferrolho defensivo.';
  } else if (opp.playStyle === 'POSSE_DE_BOLA' || opp.playStyle === 'TIKI_TAKA') {
    playStyle = 'PRESSAO_ALTA';
    mentality = 'OFENSIVO';
    defensiveLine = 'ADIANTADA';
    passingStyle = 'MISTO';
    attackFocus = 'CENTER';
    reason = 'Pressiona a saída curta para roubar a bola perto da área adversária.';
  } else if (opp.playStyle === 'CONTRA_ATAQUE_RAPIDO' || opp.playStyle === 'TRANSICAO_RAPIDA') {
    playStyle = 'CONTROLE_DE_RITMO';
    mentality = 'EQUILIBRADO';
    defensiveLine = 'RECUADA';
    passingStyle = 'CURTO';
    attackFocus = 'CENTER';
    reason = 'Controla a posse com linha protegida para negar contra-ataques em velocidade.';
  } else if (opp.playStyle === 'ALAS_OFENSIVOS') {
    playStyle = 'TRANSICAO_RAPIDA';
    mentality = 'EQUILIBRADO';
    defensiveLine = 'EQUILIBRADA';
    passingStyle = 'MISTO';
    attackFocus = 'COUNTER';
    reason = 'Aproveita os corredores vazios deixados pelos laterais ofensivos do rival.';
  } else if (opp.playStyle === 'JOGO_DIRETO') {
    playStyle = 'POSSE_DE_BOLA';
    mentality = 'EQUILIBRADO';
    defensiveLine = 'RECUADA';
    passingStyle = 'CURTO';
    attackFocus = 'BALANCED';
    reason = 'Esconde a bola com passes curtos e protege a última linha contra ligações diretas.';
  }

  // Evaluate exact gain if switched
  const simReportScore = (() => {
    const testTactics: TeamTactics = {
      ...currentOwn,
      playStyle,
      mentality,
      defensiveLine,
      passingStyle,
      attackFocus,
    };
    const ownIntel = PLAY_STYLE_INTEL[testTactics.playStyle];
    let s = ownIntel.strongAgainst.includes(opp.playStyle) ? 6 : 0;
    if (opp.defensiveLine === 'ADIANTADA' && playStyle === 'CONTRA_ATAQUE_RAPIDO') s += 4;
    if (opp.defensiveLine === 'RECUADA' && playStyle === 'ALAS_OFENSIVOS') s += 4;
    const idealForms = teamSize === 5 ? ownIntel.idealFormations5 : ownIntel.idealFormations11;
    if (idealForms.includes(currentOwn.formation)) s += 2;
    return Math.min(12, Math.max(4, s));
  })();

  const playStyleName = PLAY_STYLES.find((s) => s.id === playStyle)?.name || playStyle;

  return {
    playStyle,
    playStyleName,
    mentality,
    defensiveLine,
    passingStyle,
    attackFocus,
    reason,
    expectedGainPct: Math.max(2, simReportScore - currentScore),
  };
}

export function evaluateSquadChemistry(club: Club): SquadChemistryReport {
  const slots = FORMATIONS[club.tactics.formation] || [];
  const starters = club.starterIds
    .map((id) => club.players.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));

  if (starters.length === 0 || slots.length === 0) {
    return {
      score: 65,
      label: 'Elenco Incompleto',
      attackBonus: 0,
      defenseBonus: 0,
      outOfPositionCount: 0,
      avgEnergy: 80,
      strengths: [],
      issues: ['Complete a escalação titular para destravar o entrosamento tático.'],
    };
  }

  let fitPoints = 0;
  let outOfPositionCount = 0;

  slots.forEach((slot, idx) => {
    const p = club.players.find((pl) => pl.id === club.starterIds[idx]);
    if (!p) return;
    if (p.position === slot.label) {
      fitPoints += 10;
    } else if (canPlayerPlaySlot(p, slot, idx)) {
      fitPoints += 7;
    } else {
      fitPoints += 1;
      outOfPositionCount += 1;
    }
  });

  const positionalFitPct = (fitPoints / (slots.length * 10)) * 100;
  const avgEnergy = Math.round(
    starters.reduce((sum, p) => sum + p.energy, 0) / starters.length
  );

  // Style fit check
  const outfield = starters.filter((p) => p.position !== 'GOL');
  const avgVel = outfield.length
    ? outfield.reduce((s, p) => s + p.stats.vel, 0) / outfield.length
    : 75;
  const avgPas = outfield.length
    ? outfield.reduce((s, p) => s + p.stats.pas, 0) / outfield.length
    : 75;
  const avgDef = outfield.length
    ? outfield.reduce((s, p) => s + p.stats.def, 0) / outfield.length
    : 75;
  const avgFis = outfield.length
    ? outfield.reduce((s, p) => s + p.stats.fis, 0) / outfield.length
    : 75;

  const style = club.tactics.playStyle;
  let styleFitScore = 76;
  const strengths: string[] = [];
  const issues: string[] = [];

  if (style === 'CONTRA_ATAQUE_RAPIDO' || style === 'TRANSICAO_RAPIDA') {
    styleFitScore = Math.min(100, Math.max(55, 68 + (avgVel - 73) * 2.2));
    if (avgVel >= 78) strengths.push('Ataque veloz ideal para transições rápidas.');
    else issues.push('Velocidade média baixa para contra-ataques — considere Posse ou Controle.');
  } else if (style === 'TIKI_TAKA' || style === 'POSSE_DE_BOLA' || style === 'CONTROLE_DE_RITMO') {
    styleFitScore = Math.min(100, Math.max(55, 68 + (avgPas - 73) * 2.2));
    if (avgPas >= 77) strengths.push('Elenco com bom passe para controlar o meio-campo.');
    else issues.push('Passe médio modesto para jogo de posse.');
  } else if (style === 'PRESSAO_ALTA' || style === 'TUDO_OU_NADA') {
    styleFitScore = Math.min(100, Math.max(52, 66 + (avgFis - 72) * 1.8 + (avgEnergy - 80) * 0.6));
    if (avgEnergy < 74) issues.push('Energia baixa reduz a eficiência da Pressão Alta.');
    else if (avgFis >= 76) strengths.push('Boa intensidade física para pressionar a saída.');
  } else if (style === 'LINHA_BAIXA') {
    styleFitScore = Math.min(100, Math.max(58, 70 + (avgDef - 70) * 1.8));
    if (avgDef >= 72) strengths.push('Sistema defensivo sólido para sustentar linha baixa.');
  } else if (style === 'ALAS_OFENSIVOS') {
    const wingCount = starters.filter((p) => ['PE', 'PD', 'LE', 'LD'].includes(p.position)).length;
    styleFitScore = Math.min(100, Math.max(56, 66 + wingCount * 7 + (avgVel - 74) * 1.2));
    if (wingCount >= 2) strengths.push('Pontas e laterais bem posicionados para cruzar.');
    else issues.push('Poucos jogadores de lado para Alas Ofensivos — 4-3-3 ou 3-5-2 rendem melhor.');
  } else {
    styleFitScore = Math.min(100, Math.max(58, 70 + (avgFis - 72) * 1.6));
  }

  const teamSize: 5 | 11 = slots.length === 5 ? 5 : 11;
  const intel = PLAY_STYLE_INTEL[style];
  const idealForms = teamSize === 5 ? intel.idealFormations5 : intel.idealFormations11;
  const formBonus = idealForms.includes(club.tactics.formation) ? 8 : 0;
  if (formBonus > 0) {
    strengths.push(`Formação ${club.tactics.formation} combina perfeitamente com o estilo.`);
  }

  if (outOfPositionCount > 0) {
    issues.push(`${outOfPositionCount} titular(es) fora da função ideal.`);
  } else {
    strengths.push('Todos os titulares atuando em funções compatíveis.');
  }

  const rawScore =
    positionalFitPct * 0.45 +
    styleFitScore * 0.35 +
    Math.min(100, avgEnergy) * 0.12 +
    Math.min(100, club.morale) * 0.08 +
    formBonus * 0.5;

  const score = Math.max(40, Math.min(99, Math.round(rawScore)));
  const label =
    score >= 88
      ? 'Sintonia Fina'
      : score >= 76
      ? 'Encaixe Sólido'
      : score >= 64
      ? 'Ajustável'
      : 'Desentrosado';

  const bonusFactor = (score - 72) / 250; // roughly -0.12 .. +0.11

  return {
    score,
    label,
    attackBonus: bonusFactor,
    defenseBonus: bonusFactor * 0.9,
    outOfPositionCount,
    avgEnergy,
    strengths,
    issues,
  };
}

export interface CoachRankInfo {
  rankTitle: string;
  level: number;
  xp: number;
  nextLevelXp: number;
  progressPct: number;
}

export function getCoachRankInfo(xp = 0): CoachRankInfo {
  const tiers = [
    { min: 0, title: 'Técnico Estreante', level: 1 },
    { min: 80, title: 'Estrategista', level: 2 },
    { min: 200, title: 'Tático Sênior', level: 3 },
    { min: 380, title: 'Mestre da Prancheta', level: 4 },
    { min: 620, title: 'Lenda Campeã', level: 5 },
  ];
  let idx = 0;
  for (let i = tiers.length - 1; i >= 0; i--) {
    if (xp >= tiers[i].min) {
      idx = i;
      break;
    }
  }
  const current = tiers[idx];
  const next = tiers[idx + 1];
  if (!next) {
    return {
      rankTitle: current.title,
      level: current.level,
      xp,
      nextLevelXp: current.min,
      progressPct: 100,
    };
  }
  const span = Math.max(1, next.min - current.min);
  const progressPct = Math.max(0, Math.min(100, Math.round(((xp - current.min) / span) * 100)));
  return {
    rankTitle: current.title,
    level: current.level,
    xp,
    nextLevelXp: next.min,
    progressPct,
  };
}

export interface CoachMissionStatus {
  id: string;
  title: string;
  description: string;
  rewardCashM: number;
  rewardMorale: number;
  rewardXp: number;
  progressText: string;
  completed: boolean;
  claimed: boolean;
}

export function evaluateCoachMissions(
  club: Club,
  tablePosition: number
): CoachMissionStatus[] {
  const claimedSet = new Set(club.claimedMissionIds || []);
  const bestStreak = club.bestWinStreak ?? club.winStreak ?? 0;
  const cleanSheets = club.cleanSheets ?? 0;
  const stylesWon = club.stylesWonWith || [];
  const altStyleWins = stylesWon.filter((s) => s !== 'CONTRA_ATAQUE_RAPIDO').length;

  const list: CoachMissionStatus[] = [
    {
      id: 'FIRST_WIN',
      title: 'Estreia Vitoriosa',
      description: 'Vença sua primeira partida no comando do clube.',
      rewardCashM: 15,
      rewardMorale: 4,
      rewardXp: 40,
      progressText: `${Math.min(1, club.wins)}/1 vitória`,
      completed: club.wins >= 1,
      claimed: claimedSet.has('FIRST_WIN'),
    },
    {
      id: 'CLEAN_SHEET',
      title: 'Muralha Defensiva',
      description: 'Termine 1 partida sem sofrer nenhum gol (Clean Sheet).',
      rewardCashM: 18,
      rewardMorale: 4,
      rewardXp: 45,
      progressText: `${Math.min(1, cleanSheets)}/1 jogo sem sofrer gol`,
      completed: cleanSheets >= 1,
      claimed: claimedSet.has('CLEAN_SHEET'),
    },
    {
      id: 'TACTICAL_MASTER',
      title: 'Estudioso da Tática',
      description: 'Vença um jogo aplicando um estilo diferente do padrão (Contra-Ataque).',
      rewardCashM: 22,
      rewardMorale: 5,
      rewardXp: 60,
      progressText: `${Math.min(1, altStyleWins)}/1 vitória tática`,
      completed: altStyleWins >= 1,
      claimed: claimedSet.has('TACTICAL_MASTER'),
    },
    {
      id: 'WIN_STREAK_2',
      title: 'Sequência Imparável',
      description: 'Engate 2 vitórias seguidas na competição.',
      rewardCashM: 25,
      rewardMorale: 5,
      rewardXp: 70,
      progressText: `${Math.min(2, bestStreak)}/2 seguidas`,
      completed: bestStreak >= 2,
      claimed: claimedSet.has('WIN_STREAK_2'),
    },
    {
      id: 'GOALS_8',
      title: 'Ataque Letal',
      description: 'Alcance 8 gols marcados na temporada.',
      rewardCashM: 25,
      rewardMorale: 4,
      rewardXp: 65,
      progressText: `${Math.min(8, club.goalsFor)}/8 gols`,
      completed: club.goalsFor >= 8,
      claimed: claimedSet.has('GOALS_8'),
    },
    {
      id: 'TOP4_ZONE',
      title: 'Zona de Libertadores',
      description: 'Fique no G-4 da tabela após pelo menos 3 jogos disputados.',
      rewardCashM: 35,
      rewardMorale: 6,
      rewardXp: 90,
      progressText:
        club.played >= 3 ? `${tablePosition}º lugar (Meta: Top 4)` : `${club.played}/3 jogos`,
      completed: club.played >= 3 && tablePosition >= 1 && tablePosition <= 4,
      claimed: claimedSet.has('TOP4_ZONE'),
    },
  ];

  return list;
}

export interface MatchPayoutSummary {
  baseResultM: number;
  cleanSheetBonusM: number;
  streakBonusM: number;
  goalFestBonusM: number;
  totalCashM: number;
  xpEarned: number;
  nextWinStreak: number;
  headline: string;
}

export function calculateMatchPayout(params: {
  goalsFor: number;
  goalsAgainst: number;
  won: boolean;
  draw: boolean;
  prevWinStreak: number;
}): MatchPayoutSummary {
  const { goalsFor, goalsAgainst, won, draw, prevWinStreak } = params;
  const nextWinStreak = won ? prevWinStreak + 1 : 0;
  const baseResultM = won ? 5 : draw ? 2 : 0;
  const cleanSheetBonusM = goalsAgainst === 0 && (won || draw) ? 3 : 0;
  const streakBonusM = won && nextWinStreak >= 2 ? Math.min(8, nextWinStreak * 2) : 0;
  const goalFestBonusM = won && goalsFor >= 3 ? 2 : 0;
  const totalCashM = baseResultM + cleanSheetBonusM + streakBonusM + goalFestBonusM;
  const xpEarned = won ? 45 + (nextWinStreak >= 2 ? 15 : 0) : draw ? 20 : 10;

  const headline = won
    ? nextWinStreak >= 2
      ? `Vitória em sequência (${nextWinStreak}x)!`
      : 'Vitória premiada em caixa!'
    : draw
    ? 'Empate rende prêmio de bilheteria'
    : 'Experiência tática acumulada (+10 XP)';

  return {
    baseResultM,
    cleanSheetBonusM,
    streakBonusM,
    goalFestBonusM,
    totalCashM,
    xpEarned,
    nextWinStreak,
    headline,
  };
}

export function buildBotDistinctTactics(index: number, teamSize: 5 | 11): TeamTactics {
  const formations = getFormationsForTeamSize(teamSize);
  const presets: Omit<TeamTactics, 'formation'>[] = [
    {
      playStyle: 'PRESSAO_ALTA',
      mentality: 'OFENSIVO',
      pressure: 'ALTA',
      defensiveLine: 'ADIANTADA',
      passingStyle: 'MISTO',
      attackFocus: 'BALANCED',
    },
    {
      playStyle: 'POSSE_DE_BOLA',
      mentality: 'EQUILIBRADO',
      pressure: 'MEDIA',
      defensiveLine: 'EQUILIBRADA',
      passingStyle: 'CURTO',
      attackFocus: 'CENTER',
    },
    {
      playStyle: 'CONTRA_ATAQUE_RAPIDO',
      mentality: 'DEFENSIVO',
      pressure: 'BAIXA',
      defensiveLine: 'RECUADA',
      passingStyle: 'LONGO',
      attackFocus: 'COUNTER',
    },
    {
      playStyle: 'ALAS_OFENSIVOS',
      mentality: 'OFENSIVO',
      pressure: 'MEDIA',
      defensiveLine: 'EQUILIBRADA',
      passingStyle: 'MISTO',
      attackFocus: 'LEFT',
    },
    {
      playStyle: 'TIKI_TAKA',
      mentality: 'OFENSIVO',
      pressure: 'ALTA',
      defensiveLine: 'ADIANTADA',
      passingStyle: 'CURTO',
      attackFocus: 'CENTER',
    },
    {
      playStyle: 'LINHA_BAIXA',
      mentality: 'RETRANCA',
      pressure: 'BAIXA',
      defensiveLine: 'RECUADA',
      passingStyle: 'LONGO',
      attackFocus: 'COUNTER',
    },
    {
      playStyle: 'TRANSICAO_RAPIDA',
      mentality: 'EQUILIBRADO',
      pressure: 'MEDIA',
      defensiveLine: 'EQUILIBRADA',
      passingStyle: 'MISTO',
      attackFocus: 'RIGHT',
    },
    {
      playStyle: 'JOGO_DIRETO',
      mentality: 'OFENSIVO',
      pressure: 'MEDIA',
      defensiveLine: 'EQUILIBRADA',
      passingStyle: 'LONGO',
      attackFocus: 'BALANCED',
    },
    {
      playStyle: 'CONTROLE_DE_RITMO',
      mentality: 'EQUILIBRADO',
      pressure: 'BAIXA',
      defensiveLine: 'RECUADA',
      passingStyle: 'CURTO',
      attackFocus: 'BALANCED',
    },
  ];
  const base = presets[index % presets.length];
  const formation = formations[index % formations.length];
  return {
    ...base,
    formation,
  };
}

export type PlayerPersonalityId =
  | 'BOMBARDEIRO'
  | 'DRIBLADOR'
  | 'MAESTRO'
  | 'VELOCISTA'
  | 'XERIFE'
  | 'ARTILHEIRO'
  | 'GUARDIAO'
  | 'EQUILIBRADO';

export interface PlayerPersonalityProfile {
  id: PlayerPersonalityId;
  label: string;
  shortTag: string;
  summary: string;
  accentColor: string;
  longShotBias: number;
  dribbleBias: number;
  passVisionBias: number;
  switchBias: number;
  sprintBias: number;
  foulBias: number;
  tackleAggression: number;
  finishingBias: number;
  boxPresenceBias: number;
}

export function getPlayerPersonality(player: Player): PlayerPersonalityProfile {
  if (player.position === 'GOL') {
    return {
      id: 'GUARDIAO',
      label: 'Guardião da Meta',
      shortTag: 'Guardião',
      summary: 'Reflexos apurados sob as traves e reposição segura na saída de jogo.',
      accentColor: '#f59e0b',
      longShotBias: 0,
      dribbleBias: 0.4,
      passVisionBias: 1.05,
      switchBias: 0.9,
      sprintBias: 1.0,
      foulBias: 0.5,
      tackleAggression: 1.0,
      finishingBias: 0.6,
      boxPresenceBias: 1.0,
    };
  }

  const { vel, fin, pas, dri, def, fis } = player.stats;
  const isDefenderOrHolding =
    player.position === 'ZAG' || player.position === 'VOL';
  const isAttackerOrMid =
    player.position === 'ATA' ||
    player.position === 'PE' ||
    player.position === 'PD' ||
    player.position === 'MEI' ||
    player.position === 'MC';

  // 1. Xerife / Marcador Implacável: high physicality & defense -> hard tackles, more fouls & cards
  if (
    (fis >= 80 && def >= 75) ||
    (isDefenderOrHolding && fis >= 76 && fis + def >= fin + dri + 12) ||
    (def >= 80 && fis >= 74 && def >= pas && def >= dri)
  ) {
    return {
      id: 'XERIFE',
      label: 'Xerife Implacável',
      shortTag: 'Xerife',
      summary: 'Chega firme nas divididas, encurta o espaço e comete mais faltas táticas.',
      accentColor: '#ef4444',
      longShotBias: 0.65,
      dribbleBias: 0.7,
      passVisionBias: 0.92,
      switchBias: 0.95,
      sprintBias: 1.0,
      foulBias: fis >= 84 ? 2.45 : 2.0,
      tackleAggression: 1.35,
      finishingBias: 0.85,
      boxPresenceBias: 1.15,
    };
  }

  // 2. Bombardeiro de Longe: high finishing + shot power (fis) -> shoots from outside the box
  if (
    isAttackerOrMid &&
    ((fin >= 80 && fis >= 77) ||
      (fin >= 78 && fis >= 80) ||
      (fin >= 76 && fis >= 75 && fin + fis >= dri + pas + 4))
  ) {
    return {
      id: 'BOMBARDEIRO',
      label: 'Bombardeiro de Longe',
      shortTag: 'Chute Forte',
      summary: 'Arrisca bombas potentes de fora da área assim que encontra espaço.',
      accentColor: '#f97316',
      longShotBias: 2.55,
      dribbleBias: 0.95,
      passVisionBias: 0.96,
      switchBias: 1.0,
      sprintBias: 1.02,
      foulBias: 1.05,
      tackleAggression: 1.0,
      finishingBias: 1.18,
      boxPresenceBias: 1.12,
    };
  }

  // 3. Driblador Liso: top dribbling -> weaves 1v1, draws fouls, carries aggressively
  if (
    (dri >= 81 && dri >= fin - 2 && dri >= def + 6) ||
    (dri >= 75 && dri >= vel && dri >= pas && dri >= fin && player.position !== 'ZAG')
  ) {
    return {
      id: 'DRIBLADOR',
      label: 'Driblador Liso',
      shortTag: 'Driblador',
      summary: 'Parte para cima no 1x1, entorta marcadores e cava faltas perto da área.',
      accentColor: '#10b981',
      longShotBias: 0.9,
      dribbleBias: 1.65,
      passVisionBias: 1.04,
      switchBias: 0.95,
      sprintBias: 1.12,
      foulBias: 0.85,
      tackleAggression: 0.92,
      finishingBias: 1.05,
      boxPresenceBias: 1.08,
    };
  }

  // 4. Maestro / Garçom: elite passing -> switches play, triangles, killer through-balls
  if (
    (pas >= 80 && pas >= fin - 2) ||
    (['MC', 'MEI', 'VOL'].includes(player.position) && pas >= 74 && pas >= dri && pas >= def)
  ) {
    return {
      id: 'MAESTRO',
      label: 'Maestro Garçom',
      shortTag: 'Maestro',
      summary: 'Dita o ritmo com passes de primeira, inversões e bolas enfiadas precisas.',
      accentColor: '#38bdf8',
      longShotBias: 0.95,
      dribbleBias: 0.92,
      passVisionBias: 1.38,
      switchBias: 1.48,
      sprintBias: 0.98,
      foulBias: 0.8,
      tackleAggression: 0.96,
      finishingBias: 1.02,
      boxPresenceBias: 0.95,
    };
  }

  // 5. Velocista: pace standout -> explosive bursts & runs behind high lines
  if (vel >= 81 && vel >= fin && vel >= pas) {
    return {
      id: 'VELOCISTA',
      label: 'Velocista Explosivo',
      shortTag: 'Velocista',
      summary: 'Dispara nas costas da zaga em transições rápidas e contra-ataques.',
      accentColor: '#eab308',
      longShotBias: 0.85,
      dribbleBias: 1.24,
      passVisionBias: 0.98,
      switchBias: 1.02,
      sprintBias: 1.32,
      foulBias: 0.95,
      tackleAggression: 0.95,
      finishingBias: 1.04,
      boxPresenceBias: 1.08,
    };
  }

  // 6. Artilheiro Nato: finishing standout -> clinical inside the box & headers
  if (fin >= 76 && fin >= def + 5 && isAttackerOrMid) {
    return {
      id: 'ARTILHEIRO',
      label: 'Artilheiro Nato',
      shortTag: 'Artilheiro',
      summary: 'Faro de gol dentro da área, ataca a primeira trave e finaliza de primeira.',
      accentColor: '#a855f7',
      longShotBias: 1.25,
      dribbleBias: 1.0,
      passVisionBias: 0.96,
      switchBias: 0.88,
      sprintBias: 1.08,
      foulBias: 0.95,
      tackleAggression: 0.95,
      finishingBias: 1.32,
      boxPresenceBias: 1.35,
    };
  }

  // 7. Fallback based on relative strongest trait so every player feels distinct
  if (player.position === 'ZAG') {
    return {
      id: 'XERIFE',
      label: 'Zagueiro Firme',
      shortTag: 'Firme',
      summary: 'Prioriza a proteção da área, cortes limpos e duelo físico com atacantes.',
      accentColor: '#ef4444',
      longShotBias: 0.4,
      dribbleBias: 0.65,
      passVisionBias: 0.94,
      switchBias: 0.95,
      sprintBias: 0.98,
      foulBias: 1.55,
      tackleAggression: 1.22,
      finishingBias: 0.8,
      boxPresenceBias: 1.1,
    };
  }

  return {
    id: 'EQUILIBRADO',
    label: 'Peça Tática Versátil',
    shortTag: 'Versátil',
    summary: 'Equilibra apoio, recomposição e circulação de bola conforme a tática.',
    accentColor: '#94a3b8',
    longShotBias: 1.0,
    dribbleBias: 1.0,
    passVisionBias: 1.0,
    switchBias: 1.0,
    sprintBias: 1.0,
    foulBias: 1.0,
    tackleAggression: 1.0,
    finishingBias: 1.0,
    boxPresenceBias: 1.0,
  };
}

export interface OpponentThreatReport {
  player: Player;
  personality: PlayerPersonalityProfile;
  threatScore: number;
  threatLevel: 'CRÍTICA' | 'ALTA' | 'MODERADA';
  dangerReason: string;
  recommendedMarker: Player | null;
  recommendedIntensity: ManMarkIntensity;
}

export interface OpponentScoutReport {
  opponentClub: Club;
  oppOvr: number;
  oppChemistry: SquadChemistryReport;
  formation: FormationId;
  styleName: string;
  preferredChannel: 'LEFT' | 'CENTER' | 'RIGHT';
  preferredChannelLabel: string;
  topThreats: OpponentThreatReport[];
  allOutfieldStarters: OpponentThreatReport[];
  weakestLink: {
    player: Player;
    slotLabel: string;
    reason: string;
  } | null;
  planImpact: {
    neutralizationPct: number;
    foulRiskLevel: 'BAIXO' | 'MODERADO' | 'ALTO';
    activeRulesCount: number;
    summaryBullets: string[];
  };
  suggestedPlan: OpponentTacticalPlan;
}

export function analyzeOpponentClub(
  own: Club,
  opp: Club,
  teamSize: 5 | 11 = 11
): OpponentScoutReport {
  const oppSlots = FORMATIONS[opp.tactics.formation] || [];
  const oppStarters = opp.starterIds
    .map((id) => opp.players.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));
  const starterPool =
    oppStarters.length >= Math.min(teamSize, 5)
      ? oppStarters
      : [...opp.players].sort((a, b) => b.ovr - a.ovr).slice(0, teamSize);

  const oppOvr =
    starterPool.length > 0
      ? Math.round(starterPool.reduce((s, p) => s + p.ovr, 0) / starterPool.length)
      : 76;
  const oppChemistry = evaluateSquadChemistry(opp);

  const ownOutfieldStarters = own.starterIds
    .map((id) => own.players.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p))
    .filter((p) => p.position !== 'GOL');

  const usedSuggestedMarkers = new Set<string>();

  const outfieldTargets = starterPool.filter((p) => p.position !== 'GOL');
  const scoredThreats: OpponentThreatReport[] = outfieldTargets
    .map((p) => {
      const pers = getPlayerPersonality(p);
      const peakStat = Math.max(p.stats.fin, p.stats.dri, p.stats.pas, p.stats.vel);
      const posMultiplier =
        p.position === 'ATA' || p.position === 'MEI'
          ? 1.08
          : p.position === 'PE' || p.position === 'PD'
          ? 1.05
          : p.position === 'MC'
          ? 1.0
          : 0.92;
      const rawThreat =
        (p.ovr * 0.9 + peakStat * 0.22 + p.goalsScored * 2.4 + p.assists * 1.4) *
        posMultiplier;
      const threatScore = Math.max(45, Math.min(99, Math.round(rawThreat)));
      const threatLevel: OpponentThreatReport['threatLevel'] =
        threatScore >= 88 ? 'CRÍTICA' : threatScore >= 80 ? 'ALTA' : 'MODERADA';

      const dangerParts: string[] = [];
      if (pers.id === 'BOMBARDEIRO') dangerParts.push(`Chute potente de fora (${p.stats.fin} FIN · ${p.stats.fis} FIS)`);
      else if (pers.id === 'DRIBLADOR') dangerParts.push(`Dribla no 1x1 (${p.stats.dri} DRI · ${p.stats.vel} VEL)`);
      else if (pers.id === 'MAESTRO') dangerParts.push(`Armador de passes decisivos (${p.stats.pas} PAS)`);
      else if (pers.id === 'VELOCISTA') dangerParts.push(`Arranca nas costas da defesa (${p.stats.vel} VEL)`);
      else if (pers.id === 'ARTILHEIRO') dangerParts.push(`Faro letal na área (${p.stats.fin} FIN)`);
      else if (pers.id === 'XERIFE') dangerParts.push(`Dono da marcação (${p.stats.def} DEF · ${p.stats.fis} FIS)`);
      else dangerParts.push(`Equilibrado (${p.stats.pas} PAS · ${p.stats.fin} FIN)`);

      if (p.goalsScored > 0 || p.assists > 0) {
        dangerParts.push(`${p.goalsScored}G · ${p.assists}A na temporada`);
      }

      const paceHeavy = pers.id === 'VELOCISTA' || p.stats.vel >= 84;
      const recommendedIntensity: ManMarkIntensity =
        pers.id === 'DRIBLADOR' || pers.id === 'MAESTRO' || pers.id === 'BOMBARDEIRO'
          ? 'HARD_TACKLE'
          : 'PRESS_ALL_GAME';

      const rankedMarkers = [...ownOutfieldStarters].sort((a, b) => {
        const scoreMarker = (m: Player) => {
          const rolePref =
            m.position === 'VOL'
              ? 14
              : m.position === 'ZAG'
              ? 10
              : m.position === 'LE' || m.position === 'LD'
              ? 8
              : m.position === 'MC'
              ? 6
              : -8;
          const dupPenalty = usedSuggestedMarkers.has(m.id) ? -22 : 0;
          const statScore = paceHeavy
            ? m.stats.def * 0.45 + m.stats.vel * 0.35 + m.stats.fis * 0.2
            : m.stats.def * 0.55 + m.stats.fis * 0.3 + m.stats.vel * 0.15;
          return statScore + rolePref + dupPenalty;
        };
        return scoreMarker(b) - scoreMarker(a);
      });

      const recommendedMarker = rankedMarkers[0] || null;
      if (recommendedMarker) {
        usedSuggestedMarkers.add(recommendedMarker.id);
      }

      return {
        player: p,
        personality: pers,
        threatScore,
        threatLevel,
        dangerReason: dangerParts.join(' · '),
        recommendedMarker,
        recommendedIntensity,
      };
    })
    .sort((a, b) => b.threatScore - a.threatScore);

  const topThreats = scoredThreats.slice(0, 4);

  // Determine preferred offensive channel of opponent
  const leftAvg = outfieldTargets
    .filter((p) => p.position === 'PE' || p.position === 'LE')
    .reduce((acc, p, _, arr) => acc + p.ovr / Math.max(1, arr.length), 0);
  const rightAvg = outfieldTargets
    .filter((p) => p.position === 'PD' || p.position === 'LD')
    .reduce((acc, p, _, arr) => acc + p.ovr / Math.max(1, arr.length), 0);
  const centerAvg = outfieldTargets
    .filter((p) => p.position === 'MEI' || p.position === 'MC' || p.position === 'ATA')
    .reduce((acc, p, _, arr) => acc + p.ovr / Math.max(1, arr.length), 0);

  let preferredChannel: 'LEFT' | 'CENTER' | 'RIGHT' = 'CENTER';
  if (opp.tactics.attackFocus === 'LEFT') preferredChannel = 'LEFT';
  else if (opp.tactics.attackFocus === 'RIGHT') preferredChannel = 'RIGHT';
  else if (opp.tactics.attackFocus === 'CENTER' || opp.tactics.playStyle === 'TIKI_TAKA') {
    preferredChannel = 'CENTER';
  } else if (leftAvg > rightAvg + 2 && leftAvg >= centerAvg - 1) {
    preferredChannel = 'LEFT';
  } else if (rightAvg > leftAvg + 2 && rightAvg >= centerAvg - 1) {
    preferredChannel = 'RIGHT';
  } else if (opp.tactics.playStyle === 'ALAS_OFENSIVOS') {
    preferredChannel = leftAvg >= rightAvg ? 'LEFT' : 'RIGHT';
  }

  const preferredChannelLabel =
    preferredChannel === 'LEFT'
      ? 'Corredor Esquerdo (PE/LE)'
      : preferredChannel === 'RIGHT'
      ? 'Corredor Direito (PD/LD)'
      : 'Funil Central (MEI/ATA)';

  // Identify weakest defensive link on opponent
  const oppDefEntries = opp.starterIds
    .map((id, idx) => ({
      player: opp.players.find((p) => p.id === id),
      slotLabel: String(oppSlots[idx]?.label || 'DEF'),
    }))
    .filter((e): e is { player: Player; slotLabel: string } => Boolean(e.player))
    .filter((e) => e.player.position !== 'GOL')
    .sort((a, b) => {
      const defScoreA = a.player.ovr + a.player.stats.def * 0.4 + a.player.energy * 0.15;
      const defScoreB = b.player.ovr + b.player.stats.def * 0.4 + b.player.energy * 0.15;
      return defScoreA - defScoreB;
    });

  const weakest = oppDefEntries[0]
    ? {
        player: oppDefEntries[0].player,
        slotLabel: oppDefEntries[0].slotLabel,
        reason:
          oppDefEntries[0].player.energy < 75
            ? `Cansado (${oppDefEntries[0].player.energy}% energia) e OVR ${oppDefEntries[0].player.ovr}`
            : `Menor nota do setor (${oppDefEntries[0].player.ovr} OVR · ${oppDefEntries[0].player.stats.def} DEF)`,
      }
    : null;

  // Build optimal suggested opponent plan
  const suggestedMarks: OpponentManMarkRule[] = [];
  const usedInSuggest = new Set<string>();
  for (const t of topThreats.slice(0, 2)) {
    const marker =
      t.recommendedMarker && !usedInSuggest.has(t.recommendedMarker.id)
        ? t.recommendedMarker
        : ownOutfieldStarters.find((p) => !usedInSuggest.has(p.id) && ['VOL', 'ZAG', 'LE', 'LD', 'MC'].includes(p.position));
    if (marker) {
      usedInSuggest.add(marker.id);
      suggestedMarks.push({
        targetPlayerId: t.player.id,
        markerPlayerId: marker.id,
        intensity: t.recommendedIntensity,
      });
    }
  }
  const suggestedHardIds = topThreats
    .filter((t) => t.recommendedIntensity === 'HARD_TACKLE')
    .slice(0, 2)
    .map((t) => t.player.id);

  const suggestedShot: ShotInstruction =
    opp.tactics.defensiveLine === 'RECUADA' || opp.tactics.playStyle === 'LINHA_BAIXA'
      ? 'LONG_SHOTS'
      : opp.tactics.defensiveLine === 'ADIANTADA'
      ? 'INSIDE_BOX'
      : 'BALANCED';

  const suggestedTackle: TeamTackleIntensity =
    opp.tactics.playStyle === 'TIKI_TAKA' || opp.tactics.playStyle === 'POSSE_DE_BOLA'
      ? 'HARD'
      : 'NORMAL';

  const suggestedPlan: OpponentTacticalPlan = {
    targetOpponentId: opp.id,
    manMarks: suggestedMarks,
    hardTacklePlayerIds: suggestedHardIds,
    lockChannel: preferredChannel as ChannelLock,
    shotInstruction: suggestedShot,
    tackleIntensity: suggestedTackle,
    offsideTrap: opp.tactics.playStyle === 'JOGO_DIRETO' || opp.tactics.mentality === 'OFENSIVO',
  };

  // Evaluate user's current plan impact against THIS opponent
  const curPlan = own.tactics.opponentPlan;
  const oppPlayerMap = new Map(opp.players.map((p) => [p.id, p]));
  const ownPlayerMap = new Map(own.players.map((p) => [p.id, p]));

  const activeMarks = (curPlan?.manMarks || []).filter(
    (m) => oppPlayerMap.has(m.targetPlayerId) && ownPlayerMap.has(m.markerPlayerId)
  );
  const activeHardIds = (curPlan?.hardTacklePlayerIds || []).filter((id) =>
    oppPlayerMap.has(id)
  );

  const summaryBullets: string[] = [];
  let neutralizationPct = 0;
  let riskScore = 0;

  activeMarks.forEach((m) => {
    const target = oppPlayerMap.get(m.targetPlayerId)!;
    const marker = ownPlayerMap.get(m.markerPlayerId)!;
    const bonus = m.intensity === 'HARD_TACKLE' ? 4 : 3;
    neutralizationPct += bonus;
    if (m.intensity === 'HARD_TACKLE') riskScore += 2;
    else riskScore += 1;
    summaryBullets.push(
      `${marker.shortName} persegue ${target.shortName} (${m.intensity === 'HARD_TACKLE' ? 'Entrada Forte' : 'Pressão o jogo todo'}).`
    );
  });

  activeHardIds.forEach((id) => {
    if (!activeMarks.some((m) => m.targetPlayerId === id && m.intensity === 'HARD_TACKLE')) {
      const target = oppPlayerMap.get(id)!;
      neutralizationPct += 2;
      riskScore += 1.5;
      summaryBullets.push(`Ordem de entrada mais dura sempre que ${target.shortName} pegar na bola.`);
    }
  });

  if (curPlan?.lockChannel && curPlan.lockChannel !== 'NONE') {
    const matched = curPlan.lockChannel === preferredChannel;
    neutralizationPct += matched ? 3 : 1;
    summaryBullets.push(
      matched
        ? `Canal ${curPlan.lockChannel} travado neutraliza a principal via de ataque rival.`
        : `Fechamento no setor ${curPlan.lockChannel} ativo.`
    );
  }

  if (curPlan?.shotInstruction && curPlan.shotInstruction !== 'BALANCED') {
    neutralizationPct += 2;
    summaryBullets.push(
      curPlan.shotInstruction === 'LONG_SHOTS'
        ? 'Time instruído a arriscar bombas de fora da área.'
        : 'Time instruído a trabalhar a bola até entrar na área.'
    );
  }

  if (curPlan?.tackleIntensity === 'HARD') {
    neutralizationPct += 2;
    riskScore += 2.5;
    summaryBullets.push('Pegada coletiva FORTE aumenta desarmes e faltas táticas.');
  } else if (curPlan?.tackleIntensity === 'CAUTIOUS') {
    riskScore = Math.max(0, riskScore - 2);
    summaryBullets.push('Pegada CAUTELOSA protege jogadores pendurados contra cartões.');
  }

  if (curPlan?.offsideTrap) {
    neutralizationPct += 2;
    summaryBullets.push('Armadilha de impedimento coordenada na última linha.');
  }

  const activeRulesCount =
    activeMarks.length +
    activeHardIds.filter((id) => !activeMarks.some((m) => m.targetPlayerId === id)).length +
    (curPlan?.lockChannel && curPlan.lockChannel !== 'NONE' ? 1 : 0) +
    (curPlan?.shotInstruction && curPlan.shotInstruction !== 'BALANCED' ? 1 : 0) +
    (curPlan?.tackleIntensity && curPlan.tackleIntensity !== 'NORMAL' ? 1 : 0) +
    (curPlan?.offsideTrap ? 1 : 0);

  const foulRiskLevel: 'BAIXO' | 'MODERADO' | 'ALTO' =
    riskScore >= 3.5 ? 'ALTO' : riskScore >= 1.5 ? 'MODERADO' : 'BAIXO';

  return {
    opponentClub: opp,
    oppOvr,
    oppChemistry,
    formation: opp.tactics.formation,
    styleName: PLAY_STYLES.find((s) => s.id === opp.tactics.playStyle)?.name || opp.tactics.playStyle,
    preferredChannel,
    preferredChannelLabel,
    topThreats,
    allOutfieldStarters: scoredThreats,
    weakestLink: weakest,
    planImpact: {
      neutralizationPct: Math.min(18, neutralizationPct),
      foulRiskLevel,
      activeRulesCount,
      summaryBullets,
    },
    suggestedPlan,
  };
}

