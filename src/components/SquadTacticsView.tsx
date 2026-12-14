import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Binoculars,
  Compass,
  Crosshair,
  Dumbbell,
  Flame,
  Shield,
  Sliders,
  Sparkles,
  Tag,
  Wand2,
  Zap,
} from 'lucide-react';
import {
  FORMATIONS,
  PLAY_STYLES,
  canPlayerPlaySlot,
  getFormationsForTeamSize,
  getPlayerPlayablePositions,
} from '../data/realPlayers';
import {
  AttackFocus,
  ChannelLock,
  Club,
  DefensiveLine,
  FormationId,
  ManMarkIntensity,
  MarketListing,
  Mentality,
  OpponentTacticalPlan,
  PassingStyle,
  Player,
  PositionGroup,
  PressureLevel,
  ShotInstruction,
  TeamTackleIntensity,
  TeamTactics,
} from '../types/game';
import { autoSetLineup, calcClubOvr } from '../utils/engine';
import { formatMoneyM, getPositionBadgeColor } from '../utils/formatters';
import {
  PLAY_STYLE_INTEL,
  analyzeOpponentClub,
  evaluateSquadChemistry,
  evaluateTacticalMatchup,
} from '../utils/tacticsCoach';

interface SquadTacticsViewProps {
  club: Club;
  allClubs?: Club[];
  marketListings: MarketListing[];
  nextOpponent?: Club;
  onUpdateClub: (updater: (c: Club) => Club) => void;
  onListPlayerForSale: (player: Player, priceM: number) => void;
  onCancelMarketListing: (listingId: string) => void;
}

type InnerTab = 'LINEUP' | 'TACTICS' | 'SCOUT_RIVAL' | 'TRAINING_SCOUTS' | 'SQUAD';

export const SquadTacticsView: React.FC<SquadTacticsViewProps> = ({
  club,
  allClubs,
  marketListings,
  nextOpponent,
  onUpdateClub,
  onListPlayerForSale,
  onCancelMarketListing,
}) => {
  const [innerTab, setInnerTab] = useState<InnerTab>('LINEUP');
  const [selectedPitchIndex, setSelectedPitchIndex] = useState<number | null>(null);
  const [studiedClubId, setStudiedClubId] = useState<string>(nextOpponent?.id || '');
  const [scoutPos, setScoutPos] = useState<PositionGroup | 'ALL'>('ALL');
  const [sellingPlayerId, setSellingPlayerId] = useState<string | null>(null);
  const [customPriceInput, setCustomPriceInput] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 2600);
  };

  const teamSize: 5 | 11 =
    FORMATIONS[club.tactics.formation]?.length === 5 || club.starterIds.length === 5
      ? 5
      : 11;
  const availableFormations = getFormationsForTeamSize(teamSize);
  const formationSlots =
    FORMATIONS[club.tactics.formation] || FORMATIONS[availableFormations[0]];
  const starters = club.starterIds.map((id) => club.players.find((p) => p.id === id));
  const bench = club.benchIds
    .map((id) => club.players.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));
  const reserves = club.reserveIds
    .map((id) => club.players.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));

  const clubOvr = calcClubOvr(club);
  const chemistry = evaluateSquadChemistry(club);
  const opponentPool = (allClubs || []).filter((c) => c.id !== club.id);
  const studiedOpponent =
    opponentPool.find((c) => c.id === studiedClubId) ||
    nextOpponent ||
    opponentPool[0];
  const matchup = nextOpponent
    ? evaluateTacticalMatchup(club.tactics, nextOpponent.tactics, teamSize, club, nextOpponent)
    : null;
  const studiedMatchup = studiedOpponent
    ? evaluateTacticalMatchup(
        club.tactics,
        studiedOpponent.tactics,
        teamSize,
        club,
        studiedOpponent
      )
    : null;
  const scoutReport = studiedOpponent
    ? analyzeOpponentClub(club, studiedOpponent, teamSize)
    : null;

  const activeOppPlan: OpponentTacticalPlan = club.tactics.opponentPlan || {};
  const ownOutfieldStarters = starters
    .filter((p): p is Player => Boolean(p))
    .filter((p) => p.position !== 'GOL');

  const handleSwapWithPitch = (targetPlayerId: string, sourceList: 'BENCH' | 'RESERVE') => {
    if (selectedPitchIndex === null) return;
    const starterId = club.starterIds[selectedPitchIndex];
    if (!starterId) return;
    const targetPlayer = club.players.find((p) => p.id === targetPlayerId);
    if (!targetPlayer) return;

    const targetSlot = formationSlots[selectedPitchIndex];
    if (!targetSlot) return;

    if (!canPlayerPlaySlot(targetPlayer, targetSlot, selectedPitchIndex)) {
      if (selectedPitchIndex === 0 || targetSlot.label === 'GOL') {
        showToast('Goleiro só joga de Goleiro (GOL)!');
      } else if (targetPlayer.position === 'GOL') {
        showToast('Goleiro reserva só pode entrar na vaga GOL!');
      } else if (targetSlot.label === 'ZAG') {
        showToast(`A posição ZAG aceita apenas zagueiros (${targetPlayer.shortName} é ${targetPlayer.position})!`);
      } else if (targetPlayer.position === 'ZAG') {
        showToast(`Zagueiro só joga de Zagueiro (ZAG)! Não pode atuar como ${targetSlot.label}.`);
      } else {
        const playable = getPlayerPlayablePositions(targetPlayer).join('/');
        showToast(`${targetPlayer.shortName} (${playable}) não atua na posição ${targetSlot.label}!`);
      }
      return;
    }

    onUpdateClub((prev) => {
      const nextStarters = [...prev.starterIds];
      nextStarters[selectedPitchIndex] = targetPlayerId;

      const nextBench =
        sourceList === 'BENCH'
          ? prev.benchIds.map((id) => (id === targetPlayerId ? starterId : id))
          : [...prev.benchIds];

      const nextReserves =
        sourceList === 'RESERVE'
          ? prev.reserveIds.map((id) => (id === targetPlayerId ? starterId : id))
          : [...prev.reserveIds];

      return {
        ...prev,
        starterIds: nextStarters,
        benchIds: nextBench,
        reserveIds: nextReserves,
      };
    });

    setSelectedPitchIndex(null);
    showToast('Substituição aplicada na escalação!');
  };

  const handleAutoLineup = (formation?: FormationId) => {
    const targetFormation = formation ?? club.tactics.formation;
    const lineup = autoSetLineup(club.players, targetFormation);
    onUpdateClub((prev) => ({
      ...prev,
      ...lineup,
      tactics: { ...prev.tactics, formation: targetFormation },
    }));
    setSelectedPitchIndex(null);
    showToast(`Escalação otimizada para ${targetFormation}!`);
  };

  const handleUpdateTactics = (patch: Partial<TeamTactics>) => {
    onUpdateClub((prev) => ({
      ...prev,
      tactics: { ...prev.tactics, ...patch },
    }));
  };

  const handleUpdateOpponentPlan = (patch: Partial<OpponentTacticalPlan>) => {
    onUpdateClub((prev) => ({
      ...prev,
      tactics: {
        ...prev.tactics,
        opponentPlan: {
          ...(prev.tactics.opponentPlan || {}),
          ...patch,
        },
      },
    }));
  };

  const handleSetTargetRule = (
    targetPlayerId: string,
    mode: 'FREE' | 'PRESS' | 'HARD',
    preferredMarkerId?: string | null
  ) => {
    onUpdateClub((prev) => {
      const currentPlan = prev.tactics.opponentPlan || {};
      const existingMarks = [...(currentPlan.manMarks || [])];
      const existingHardIds = new Set(currentPlan.hardTacklePlayerIds || []);
      const existingRule = existingMarks.find((m) => m.targetPlayerId === targetPlayerId);

      if (mode === 'FREE') {
        existingHardIds.delete(targetPlayerId);
        return {
          ...prev,
          tactics: {
            ...prev.tactics,
            opponentPlan: {
              ...currentPlan,
              manMarks: existingMarks.filter((m) => m.targetPlayerId !== targetPlayerId),
              hardTacklePlayerIds: Array.from(existingHardIds),
            },
          },
        };
      }

      const markerId =
        preferredMarkerId ||
        existingRule?.markerPlayerId ||
        ownOutfieldStarters.find((p) => !existingMarks.some((m) => m.markerPlayerId === p.id))?.id ||
        ownOutfieldStarters[0]?.id;

      const intensity: ManMarkIntensity = mode === 'HARD' ? 'HARD_TACKLE' : 'PRESS_ALL_GAME';

      if (mode === 'HARD') {
        existingHardIds.add(targetPlayerId);
      } else {
        existingHardIds.delete(targetPlayerId);
      }

      let nextMarks = existingMarks.filter((m) => m.targetPlayerId !== targetPlayerId);
      if (markerId) {
        // Ensure a single player isn't assigned to double-mark two different opponents at once
        nextMarks = nextMarks.filter((m) => m.markerPlayerId !== markerId);
        nextMarks.push({
          markerPlayerId: markerId,
          targetPlayerId,
          intensity,
        });
      }

      return {
        ...prev,
        tactics: {
          ...prev.tactics,
          opponentPlan: {
            ...currentPlan,
            manMarks: nextMarks,
            hardTacklePlayerIds: Array.from(existingHardIds),
          },
        },
      };
    });
  };

  const handleTrainPlayer = (player: Player) => {
    const cost = Math.max(8, Math.round((player.ovr - 65) * 0.8));
    if (club.trainedThisRound >= 3) {
      showToast('Limite de 3 treinos por rodada atingido.');
      return;
    }
    if (club.budgetM < cost) {
      showToast(`Caixa insuficiente (precisa de ${formatMoneyM(cost)}).`);
      return;
    }

    onUpdateClub((prev) => ({
      ...prev,
      budgetM: prev.budgetM - cost,
      trainedThisRound: prev.trainedThisRound + 1,
      players: prev.players.map((p) => {
        if (p.id !== player.id) return p;
        const boost = p.age <= 23 || p.isYouthProspect ? 2 : 1;
        return {
          ...p,
          ovr: Math.min(96, p.ovr + boost),
          energy: Math.max(70, p.energy - 5),
          stats: {
            vel: Math.min(97, p.stats.vel + boost),
            fin: Math.min(97, p.stats.fin + boost),
            pas: Math.min(97, p.stats.pas + boost),
            dri: Math.min(97, p.stats.dri + boost),
            def: Math.min(97, p.stats.def + boost),
            fis: Math.min(97, p.stats.fis + boost),
          },
        };
      }),
    }));
    showToast(`${player.shortName} evoluiu no treino (-${formatMoneyM(cost)})!`);
  };

  const handleHireScout = (tier: 'REGIONAL' | 'NACIONAL' | 'INTERNACIONAL') => {
    const costM = tier === 'INTERNACIONAL' ? 28 : tier === 'NACIONAL' ? 18 : 10;
    const rounds = tier === 'INTERNACIONAL' ? 3 : tier === 'NACIONAL' ? 2 : 1;
    const names = {
      REGIONAL: 'Olheiro Regional Brasil',
      NACIONAL: 'Olheiro Série A Nacional',
      INTERNACIONAL: 'Olheiro Elite Sul-Americano',
    };

    if (club.budgetM < costM) {
      showToast(`Caixa insuficiente para contratar olheiro (${formatMoneyM(costM)}).`);
      return;
    }

    onUpdateClub((prev) => ({
      ...prev,
      budgetM: prev.budgetM - costM,
      scouts: [
        ...prev.scouts,
        {
          id: `sc_${Date.now()}`,
          scoutName: names[tier],
          tier,
          costM,
          roundsRemaining: rounds,
          totalRounds: rounds,
          targetPosition: scoutPos,
          completed: false,
        },
      ],
    }));
    showToast(`${names[tier]} enviado! Retorno em ${rounds} rodada(s).`);
  };

  return (
    <div className="space-y-5">
      {/* Header & Sub-tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-emerald-700 tabular-nums">
            Força OVR {clubOvr} · Entrosamento {chemistry.score}% ({chemistry.label}) ·{' '}
            {club.players.length} atletas
          </p>
          <h2 className="text-2xl font-extrabold text-slate-900">Meu Time & Táticas</h2>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
          {(
            [
              {
                id: 'LINEUP',
                label: teamSize === 5 ? 'Escalação 5v5 (4+1)' : 'Escalação 11v11',
              },
              { id: 'TACTICS', label: '10 Estilos & Tática' },
              { id: 'SCOUT_RIVAL', label: 'Estudo do Rival' },
              { id: 'TRAINING_SCOUTS', label: 'Treino & Olheiros' },
              { id: 'SQUAD', label: 'Elenco Completo' },
            ] as { id: InnerTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setInnerTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                innerTab === t.id
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm font-semibold text-emerald-800">
          {feedback}
        </div>
      )}

      {innerTab === 'LINEUP' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Pitch */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label htmlFor="formation-select" className="text-xs font-semibold text-slate-500">
                  Formação:
                </label>
                <select
                  id="formation-select"
                  value={club.tactics.formation}
                  onChange={(e) => handleAutoLineup(e.target.value as FormationId)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-900 bg-white"
                >
                  {availableFormations.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => handleAutoLineup()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold hover:bg-emerald-100 transition-colors whitespace-nowrap shrink-0"
              >
                <Wand2 className="w-3.5 h-3.5" />
                Auto Escalar
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200/70 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-800 tabular-nums">
                Química Tática: <strong className="text-emerald-700">{chemistry.score}%</strong> ·{' '}
                {chemistry.label}
              </span>
              <span className="text-slate-600 truncate">
                {chemistry.issues[0] || chemistry.strengths[0] || 'Elenco pronto para entrar em campo'}
              </span>
            </div>

            {/* Tactical Pitch Visual */}
            <div className="relative w-full aspect-[4/5] sm:aspect-[10/11] rounded-2xl overflow-hidden bg-gradient-to-b from-[#047857] via-[#065F46] to-[#064E3B] border-4 border-emerald-900/40 select-none">
              {/* Pitch markings */}
              <div className="absolute inset-3 border border-white/25 rounded-lg pointer-events-none" />
              <div className="absolute top-1/2 left-3 right-3 h-px bg-white/25 pointer-events-none" />
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full border border-white/25 pointer-events-none" />
              <div className="absolute top-3 left-1/2 -translate-x-1/2 w-40 h-14 border border-t-0 border-white/25 pointer-events-none" />
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-40 h-14 border border-b-0 border-white/25 pointer-events-none" />

              {formationSlots.map((slot, idx) => {
                const player = starters[idx];
                const isSelected = selectedPitchIndex === idx;
                return (
                  <button
                    key={`${slot.label}-${idx}`}
                    type="button"
                    onClick={() =>
                      setSelectedPitchIndex(isSelected ? null : idx)
                    }
                    style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group focus:outline-none`}
                  >
                    <div
                      className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full flex flex-col items-center justify-center border-2 transition-transform shadow-md ${
                        isSelected
                          ? 'bg-amber-400 text-slate-950 border-white scale-110 ring-4 ring-amber-300/40'
                          : 'bg-[#064E3B]/90 text-white border-white/90 group-hover:scale-105'
                      }`}
                    >
                      <span className="text-sm font-extrabold font-mono leading-none tabular-nums">
                        {player ? player.ovr : '--'}
                      </span>
                      <span className="text-[10px] font-bold opacity-90 leading-none mt-0.5">
                        {player ? player.position : slot.label}
                      </span>
                    </div>
                    <span className="mt-1 px-2 py-0.5 rounded bg-slate-950/85 text-white text-[11px] font-bold whitespace-nowrap max-w-[84px] truncate">
                      {player ? player.shortName : 'Vago'}
                    </span>
                    {player && (
                      <div className="w-10 h-1 rounded-full bg-slate-900/70 mt-0.5 overflow-hidden">
                        <div
                          className="h-full bg-emerald-400"
                          style={{ width: `${player.energy}%` }}
                        />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bench & Reserves */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">Banco de Reservas</h3>
              <span className="text-xs font-bold text-emerald-700">
                {bench.length} disponíveis
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {selectedPitchIndex !== null && formationSlots[selectedPitchIndex]
                ? `Vaga selecionada: ${formationSlots[selectedPitchIndex].label} (${starters[selectedPitchIndex]?.shortName || 'Vago'}). Toque em um jogador compatível abaixo:`
                : 'Toque em qualquer titular no campo e depois em um reserva compatível para trocar.'}
            </p>

            <div className="space-y-2.5">
              {bench.map((p) => {
                const selectedSlot =
                  selectedPitchIndex !== null ? formationSlots[selectedPitchIndex] : undefined;
                const isCompatible =
                  selectedSlot && selectedPitchIndex !== null
                    ? canPlayerPlaySlot(p, selectedSlot, selectedPitchIndex)
                    : true;
                const playable = getPlayerPlayablePositions(p);

                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSwapWithPitch(p.id, 'BENCH')}
                    className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-colors ${
                      selectedPitchIndex !== null
                        ? isCompatible
                          ? 'border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50 cursor-pointer'
                          : 'border-slate-200 bg-slate-50/80 opacity-60 cursor-not-allowed'
                        : 'border-slate-200/80 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center shrink-0 ${getPositionBadgeColor(
                          p.position
                        )}`}
                      >
                        <span className="text-sm font-extrabold font-mono leading-none tabular-nums">
                          {p.ovr}
                        </span>
                        <span className="text-[10px] font-bold leading-none mt-0.5">
                          {p.position}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{p.name}</p>
                        <p className="text-xs text-slate-500 truncate">
                          Energia {p.energy}%
                          {playable.length > 1 ? ` · Faz ${playable.slice(1).join('/')}` : ''}
                        </p>
                      </div>
                    </div>
                    {selectedPitchIndex !== null && !isCompatible ? (
                      <span className="text-[10px] font-bold text-rose-600 shrink-0">
                        {p.position === 'ZAG'
                          ? 'Só ZAG'
                          : p.position === 'GOL'
                          ? 'Só GOL'
                          : 'Incompatível'}
                      </span>
                    ) : (
                      <ArrowLeftRight className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {reserves.length > 0 && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <p className="text-xs font-bold text-slate-500">
                  Suplentes ({reserves.length})
                </p>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {reserves.map((p) => {
                    const selectedSlot =
                      selectedPitchIndex !== null ? formationSlots[selectedPitchIndex] : undefined;
                    const isCompatible =
                      selectedSlot && selectedPitchIndex !== null
                        ? canPlayerPlaySlot(p, selectedSlot, selectedPitchIndex)
                        : true;
                    const playable = getPlayerPlayablePositions(p);

                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSwapWithPitch(p.id, 'RESERVE')}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left transition-colors ${
                          selectedPitchIndex !== null
                            ? isCompatible
                              ? 'border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50'
                              : 'border-slate-200/70 bg-slate-50 opacity-55 cursor-not-allowed'
                            : 'border-slate-200/70 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="font-mono text-xs font-bold text-slate-700 w-6">
                            {p.ovr}
                          </span>
                          <span className="text-xs font-semibold text-slate-500 w-8">
                            {p.position}
                          </span>
                          <span className="text-xs font-bold text-slate-900 truncate">
                            {p.name}
                          </span>
                          {playable.length > 1 && (
                            <span className="text-[10px] font-semibold text-emerald-700 shrink-0">
                              ({playable.slice(1).join('/')})
                            </span>
                          )}
                        </div>
                        <ArrowLeftRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {innerTab === 'TACTICS' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* 10 Play Styles */}
          <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-emerald-700" />
              <h3 className="text-lg font-extrabold text-slate-900">10 Estilos de Jogo</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PLAY_STYLES.map((style) => {
                const active = club.tactics.playStyle === style.id;
                const intel = PLAY_STYLE_INTEL[style.id];
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => {
                      handleUpdateTactics({ playStyle: style.id });
                      showToast(`Estilo alterado para ${style.name}`);
                    }}
                    className={`p-3.5 rounded-xl border text-left transition-colors space-y-1.5 ${
                      active
                        ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500'
                        : 'bg-white border-slate-200/80 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">{style.name}</span>
                      {active && (
                        <span className="text-[11px] font-bold text-emerald-700">Ativo</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {style.summary}
                    </p>
                    {intel && (
                      <div className="pt-1 border-t border-slate-200/70 space-y-0.5 text-[11px]">
                        <p className="text-emerald-800 font-semibold">
                          Vence: {intel.strongLabel}
                        </p>
                        <p className="text-rose-700 font-semibold">
                          Sofre: {intel.weakLabel}
                        </p>
                        <p className="text-slate-500">
                          Pede: {intel.keyAttributes}
                        </p>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Tactical Sliders & Live Opponent Matchup Lab */}
          <div className="lg:col-span-5 space-y-4">
            {nextOpponent && matchup && (
              <section className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-emerald-300 inline-flex items-center gap-1.5">
                    <Compass className="w-4 h-4" />
                    Simulador vs {nextOpponent.identity.shortName}
                  </span>
                  <span
                    className={`text-xs font-mono font-extrabold tabular-nums ${
                      matchup.netAdvantagePct >= 3
                        ? 'text-emerald-400'
                        : matchup.netAdvantagePct <= -3
                        ? 'text-rose-400'
                        : 'text-amber-300'
                    }`}
                  >
                    {matchup.netAdvantagePct > 0
                      ? `+${matchup.netAdvantagePct}% Vantagem`
                      : matchup.netAdvantagePct < 0
                      ? `${matchup.netAdvantagePct}% Risco`
                      : 'Equilibrado'}
                  </span>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  Rival joga em <strong className="text-white">{nextOpponent.tactics.formation}</strong> ·{' '}
                  {PLAY_STYLES.find((s) => s.id === nextOpponent.tactics.playStyle)?.name} · Linha{' '}
                  {nextOpponent.tactics.defensiveLine}.
                </p>

                <div className="space-y-1 text-[11px] text-slate-200">
                  {matchup.reasons.slice(0, 2).map((r, i) => (
                    <p key={i}>• {r}</p>
                  ))}
                </div>

                {matchup.verdict !== 'VANTAGEM' && (
                  <button
                    type="button"
                    onClick={() => {
                      const rec = matchup.recommendedCounter;
                      handleUpdateTactics({
                        playStyle: rec.playStyle,
                        mentality: rec.mentality,
                        defensiveLine: rec.defensiveLine,
                        passingStyle: rec.passingStyle,
                        attackFocus: rec.attackFocus,
                      });
                      showToast(`Contra-tática aplicada: ${rec.playStyleName}!`);
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    Aplicar Sugestão ({matchup.recommendedCounter.playStyleName})
                  </button>
                )}
              </section>
            )}

            <section className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-5">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-emerald-700" />
                <h3 className="text-lg font-extrabold text-slate-900">Ajustes Finos</h3>
              </div>

            <div>
              <p className="text-xs font-semibold text-slate-600 mb-2">Mentalidade</p>
              <div className="flex flex-wrap gap-1.5">
                {(
                  ['RETRANCA', 'DEFENSIVO', 'EQUILIBRADO', 'OFENSIVO', 'ULTRAOFENSIVO'] as Mentality[]
                ).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleUpdateTactics({ mentality: m })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      club.tactics.mentality === m
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-600 mb-2">Pressão na Saída</p>
              <div className="grid grid-cols-3 gap-2">
                {(['BAIXA', 'MEDIA', 'ALTA'] as PressureLevel[]).map((pr) => (
                  <button
                    key={pr}
                    type="button"
                    onClick={() => handleUpdateTactics({ pressure: pr })}
                    className={`py-2 rounded-lg text-xs font-bold ${
                      club.tactics.pressure === pr
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {pr}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-600 mb-2">Linha Defensiva</p>
              <div className="grid grid-cols-3 gap-2">
                {(['RECUADA', 'EQUILIBRADA', 'ADIANTADA'] as DefensiveLine[]).map((dl) => (
                  <button
                    key={dl}
                    type="button"
                    onClick={() => handleUpdateTactics({ defensiveLine: dl })}
                    className={`py-2 rounded-lg text-xs font-bold ${
                      club.tactics.defensiveLine === dl
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {dl}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-600 mb-2">Estilo de Passe</p>
              <div className="grid grid-cols-3 gap-2">
                {(['CURTO', 'MISTO', 'LONGO'] as PassingStyle[]).map((ps) => (
                  <button
                    key={ps}
                    type="button"
                    onClick={() => handleUpdateTactics({ passingStyle: ps })}
                    className={`py-2 rounded-lg text-xs font-bold ${
                      club.tactics.passingStyle === ps
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {ps}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="squad-attack-focus"
                className="block text-xs font-semibold text-slate-600 mb-2"
              >
                Prioridade Ofensiva
              </label>
              <select
                id="squad-attack-focus"
                value={club.tactics.attackFocus || 'BALANCED'}
                onChange={(e) =>
                  handleUpdateTactics({ attackFocus: e.target.value as AttackFocus })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 bg-white"
              >
                <option value="BALANCED">Equilibrado</option>
                <option value="LEFT">Ponta Esquerda</option>
                <option value="RIGHT">Ponta Direita</option>
                <option value="CENTER">Pelo Centro</option>
                <option value="COUNTER">Contra-Ataque Direto</option>
              </select>
            </div>
          </section>
          </div>
        </div>
      )}

      {innerTab === 'SCOUT_RIVAL' && (
        <div className="space-y-5">
          {!studiedOpponent || !scoutReport ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 text-sm text-slate-600">
              Nenhum adversário disponível para análise nesta competição.
            </div>
          ) : (
            <>
              {/* Top Scout Selector + Tactical Matchup Summary */}
              <div className="bg-slate-900 text-white rounded-2xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-400 inline-flex items-center gap-1.5">
                      <Crosshair className="w-3.5 h-3.5" />
                      Centro de Inteligência & Plano Anti-Rival
                    </p>
                    <h3 className="text-xl font-extrabold mt-0.5">
                      Raio-X: {studiedOpponent.identity.shortName} ({studiedOpponent.identity.sigla})
                      {nextOpponent?.id === studiedOpponent.id ? ' · Próximo Jogo' : ''}
                    </h3>
                  </div>

                  {opponentPool.length > 1 && (
                    <div className="flex items-center gap-2 shrink-0">
                      <label
                        htmlFor="scout-club-select"
                        className="text-xs font-semibold text-slate-300"
                      >
                        Estudar:
                      </label>
                      <select
                        id="scout-club-select"
                        value={studiedOpponent.id}
                        onChange={(e) => setStudiedClubId(e.target.value)}
                        className="px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-white"
                      >
                        {opponentPool.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.identity.shortName}
                            {nextOpponent?.id === c.id ? ' (Próximo)' : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {/* Key Scout Metrics Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl bg-slate-800/80 border border-slate-700/70 p-3">
                    <p className="text-[11px] font-semibold text-slate-400">Força & Química</p>
                    <p className="text-base font-extrabold font-mono tabular-nums text-white mt-0.5">
                      OVR {scoutReport.oppOvr} · {scoutReport.oppChemistry.score}%
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-800/80 border border-slate-700/70 p-3">
                    <p className="text-[11px] font-semibold text-slate-400">Esquema do Rival</p>
                    <p className="text-sm font-extrabold text-white mt-0.5 truncate">
                      {scoutReport.formation} · {scoutReport.styleName}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-800/80 border border-slate-700/70 p-3">
                    <p className="text-[11px] font-semibold text-slate-400">Canal Preferido</p>
                    <p className="text-sm font-extrabold text-amber-300 mt-0.5">
                      {scoutReport.preferredChannelLabel}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-800/80 border border-slate-700/70 p-3">
                    <p className="text-[11px] font-semibold text-slate-400">Impacto do Seu Plano</p>
                    <p className="text-base font-extrabold font-mono tabular-nums text-emerald-400 mt-0.5">
                      +{scoutReport.planImpact.neutralizationPct}% Neutralização
                    </p>
                    <p className="text-[11px] text-slate-300">
                      Risco de falta: {scoutReport.planImpact.foulRiskLevel}
                    </p>
                  </div>
                </div>

                {scoutReport.weakestLink && (
                  <div className="rounded-xl bg-slate-800/60 border border-slate-700/80 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-extrabold text-amber-300">Ponto Fraco Explorável: </span>
                      <span className="font-bold text-white">
                        {scoutReport.weakestLink.player.name} ({scoutReport.weakestLink.slotLabel} · OVR{' '}
                        {scoutReport.weakestLink.player.ovr})
                      </span>
                      <span className="text-slate-300"> — {scoutReport.weakestLink.reason}</span>
                    </div>
                    {studiedMatchup && (
                      <span
                        className={`font-mono font-extrabold tabular-nums whitespace-nowrap shrink-0 ${
                          studiedMatchup.netAdvantagePct >= 2
                            ? 'text-emerald-400'
                            : studiedMatchup.netAdvantagePct <= -2
                            ? 'text-rose-400'
                            : 'text-amber-300'
                        }`}
                      >
                        Confronto: {studiedMatchup.netAdvantagePct > 0 ? '+' : ''}
                        {studiedMatchup.netAdvantagePct}%
                      </span>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        handleUpdateTactics({ opponentPlan: scoutReport.suggestedPlan });
                        showToast(
                          `Plano anti-${studiedOpponent.identity.sigla} aplicado (${scoutReport.suggestedPlan.manMarks?.length || 0} marcações)!`
                        );
                      }}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Zap className="w-4 h-4" />
                      Aplicar Plano Recomendado pelo Scout
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleUpdateTactics({ opponentPlan: undefined });
                        showToast('Instruções específicas contra o rival limpas.');
                      }}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs transition-colors whitespace-nowrap shrink-0"
                    >
                      Limpar Plano
                    </button>
                  </div>
                  <p className="text-xs text-slate-300">
                    {scoutReport.planImpact.summaryBullets[0]}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Opponent Players & Individual Marking */}
                <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
                  <div>
                    <h4 className="text-lg font-extrabold text-slate-900">
                      Melhores Jogadores do Rival & Marcação Individual
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Escolha quem vai colar no craque adversário o jogo todo e se deve entrar mais forte nas divididas.
                    </p>
                  </div>

                  <div className="space-y-3">
                    {scoutReport.allOutfieldStarters.map((rep, idx) => {
                      const oppPlayer = rep.player;
                      const currentRule = activeOppPlan.manMarks?.find(
                        (m) => m.targetPlayerId === oppPlayer.id
                      );
                      const isHardListed = Boolean(
                        activeOppPlan.hardTacklePlayerIds?.includes(oppPlayer.id)
                      );
                      const activeMode: 'FREE' | 'PRESS' | 'HARD' =
                        currentRule?.intensity === 'HARD_TACKLE' || isHardListed
                          ? 'HARD'
                          : currentRule
                          ? 'PRESS'
                          : 'FREE';

                      return (
                        <div
                          key={oppPlayer.id}
                          className={`rounded-xl border p-3.5 space-y-3 transition-colors ${
                            activeMode === 'HARD'
                              ? 'border-rose-300 bg-rose-50/40'
                              : activeMode === 'PRESS'
                              ? 'border-emerald-300 bg-emerald-50/40'
                              : 'border-slate-200/90 bg-white'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center shrink-0 ${getPositionBadgeColor(
                                  oppPlayer.position
                                )}`}
                              >
                                <span className="text-sm font-extrabold font-mono leading-none tabular-nums">
                                  {oppPlayer.ovr}
                                </span>
                                <span className="text-[10px] font-bold leading-none mt-0.5">
                                  {oppPlayer.position}
                                </span>
                              </div>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-xs font-mono font-extrabold text-slate-400 tabular-nums">
                                    #{idx + 1}
                                  </span>
                                  <p className="text-sm font-extrabold text-slate-900 truncate">
                                    {oppPlayer.name}
                                  </p>
                                  <span
                                    className={`text-[11px] font-extrabold ${
                                      rep.threatLevel === 'CRÍTICA'
                                        ? 'text-rose-700'
                                        : rep.threatLevel === 'ALTA'
                                        ? 'text-amber-700'
                                        : 'text-slate-500'
                                    }`}
                                  >
                                    · Ameaça {rep.threatLevel} ({rep.threatScore})
                                  </span>
                                </div>
                                <p className="text-xs text-slate-600 mt-0.5">
                                  <strong className="text-slate-800">{rep.personality.label}</strong> ·{' '}
                                  {rep.dangerReason}
                                </p>
                              </div>
                            </div>

                            <div className="text-right text-[11px] font-mono text-slate-600 tabular-nums shrink-0">
                              <p className="font-bold text-slate-800">
                                {oppPlayer.goalsScored}G · {oppPlayer.assists}A
                              </p>
                              <p>
                                VEL {oppPlayer.stats.vel} · FIN {oppPlayer.stats.fin} · DRI{' '}
                                {oppPlayer.stats.dri}
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center pt-2 border-t border-slate-200/70">
                            <div className="sm:col-span-5">
                              <label
                                htmlFor={`marker-select-${oppPlayer.id}`}
                                className="block text-[11px] font-semibold text-slate-500 mb-1"
                              >
                                Quem pressiona o jogo todo?
                              </label>
                              <select
                                id={`marker-select-${oppPlayer.id}`}
                                value={currentRule?.markerPlayerId || ''}
                                onChange={(e) => {
                                  const nextMarker = e.target.value;
                                  if (!nextMarker) {
                                    handleSetTargetRule(oppPlayer.id, 'FREE');
                                  } else {
                                    handleSetTargetRule(
                                      oppPlayer.id,
                                      activeMode === 'HARD' ? 'HARD' : 'PRESS',
                                      nextMarker
                                    );
                                  }
                                }}
                                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 text-xs font-bold text-slate-900 bg-white"
                              >
                                <option value="">Sem marcador fixo</option>
                                {ownOutfieldStarters.map((ownP) => (
                                  <option key={ownP.id} value={ownP.id}>
                                    {rep.recommendedMarker?.id === ownP.id ? '★ ' : ''}
                                    {ownP.shortName} ({ownP.position} · DEF {ownP.stats.def} · FIS{' '}
                                    {ownP.stats.fis})
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="sm:col-span-7">
                              <p className="text-[11px] font-semibold text-slate-500 mb-1">
                                Ordem de Combate no Alvo
                              </p>
                              <div className="grid grid-cols-3 gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleSetTargetRule(oppPlayer.id, 'FREE')}
                                  className={`min-h-[38px] px-2 py-1.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                                    activeMode === 'FREE'
                                      ? 'bg-slate-900 text-white'
                                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                  }`}
                                >
                                  Livre
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleSetTargetRule(
                                      oppPlayer.id,
                                      'PRESS',
                                      currentRule?.markerPlayerId || rep.recommendedMarker?.id
                                    )
                                  }
                                  className={`min-h-[38px] px-2 py-1.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                                    activeMode === 'PRESS'
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                  }`}
                                >
                                  Pressionar Jogo
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleSetTargetRule(
                                      oppPlayer.id,
                                      'HARD',
                                      currentRule?.markerPlayerId || rep.recommendedMarker?.id
                                    )
                                  }
                                  className={`min-h-[38px] px-2 py-1.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1 ${
                                    activeMode === 'HARD'
                                      ? 'bg-rose-600 text-white'
                                      : 'bg-slate-100 text-slate-700 hover:bg-rose-50 hover:text-rose-700'
                                  }`}
                                >
                                  <Flame className="w-3 h-3 shrink-0" />
                                  Entrada Forte
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Additional Match Directives */}
                <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-5">
                  <div>
                    <h4 className="text-lg font-extrabold text-slate-900">
                      Mais Opções Anti-Rival
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Ajustes coletivos para fechar o lado forte do adversário, definir como finalizar e ditar o rigor dos desarmes.
                    </p>
                  </div>

                  {/* Lock Channel */}
                  <div>
                    <p className="text-xs font-bold text-slate-700 mb-2">
                      Fechar Setor / Corredor do Rival
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {(
                        [
                          { id: 'NONE', label: 'Livre' },
                          { id: 'LEFT', label: 'Esquerda' },
                          { id: 'CENTER', label: 'Centro' },
                          { id: 'RIGHT', label: 'Direita' },
                        ] as { id: ChannelLock; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleUpdateOpponentPlan({ lockChannel: opt.id })}
                          className={`min-h-[40px] px-2.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                            (activeOppPlan.lockChannel || 'NONE') === opt.id
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Shot Instruction */}
                  <div>
                    <p className="text-xs font-bold text-slate-700 mb-2">
                      Ordem de Finalização
                    </p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'BALANCED', label: 'Equilibrado' },
                          { id: 'LONG_SHOTS', label: 'Chutar de Longe' },
                          { id: 'INSIDE_BOX', label: 'Entrar na Área' },
                        ] as { id: ShotInstruction; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleUpdateOpponentPlan({ shotInstruction: opt.id })}
                          className={`min-h-[40px] px-2 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                            (activeOppPlan.shotInstruction || 'BALANCED') === opt.id
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Team Tackle Intensity */}
                  <div>
                    <p className="text-xs font-bold text-slate-700 mb-2">
                      Pegada nos Desarmes (Time Todo)
                    </p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'CAUTIOUS', label: 'Cautelosa' },
                          { id: 'NORMAL', label: 'Normal' },
                          { id: 'HARD', label: 'Forte / Carrinhos' },
                        ] as { id: TeamTackleIntensity; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleUpdateOpponentPlan({ tackleIntensity: opt.id })}
                          className={`min-h-[40px] px-2 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                            (activeOppPlan.tackleIntensity || 'NORMAL') === opt.id
                              ? opt.id === 'HARD'
                                ? 'bg-rose-600 text-white'
                                : 'bg-emerald-600 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Offside Trap */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        Armadilha de Impedimento
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Zaga avança junto para flagrar atacantes rivais, mas abre risco contra velocistas.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateOpponentPlan({ offsideTrap: !activeOppPlan.offsideTrap })
                      }
                      className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 ${
                        activeOppPlan.offsideTrap
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {activeOppPlan.offsideTrap ? 'Ativa' : 'Desligada'}
                    </button>
                  </div>

                  {/* Active Plan Readout */}
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-1.5">
                    <p className="text-xs font-extrabold text-slate-800">
                      Resumo do Plano Ativo ({scoutReport.planImpact.activeRulesCount} ordem(ns))
                    </p>
                    {scoutReport.planImpact.summaryBullets.map((b, i) => (
                      <p key={i} className="text-xs text-slate-600 leading-relaxed">
                        • {b}
                      </p>
                    ))}
                  </div>
                </section>
              </div>
            </>
          )}
        </div>
      )}

      {innerTab === 'TRAINING_SCOUTS' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Training */}
          <section className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Dumbbell className="w-4 h-4 text-emerald-700" />
                <h3 className="text-lg font-extrabold text-slate-900">Centro de Treinamento</h3>
              </div>
              <span className="text-xs font-semibold text-slate-500 tabular-nums">
                {club.trainedThisRound}/3 nesta rodada
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Invista do caixa do clube ({formatMoneyM(club.budgetM)}) para evoluir titulares ou acelerar promessas da base.
            </p>

            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {club.players
                .slice()
                .sort((a, b) => b.ovr - a.ovr)
                .map((p) => {
                  const cost = Math.max(8, Math.round((p.ovr - 65) * 0.8));
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200/80"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-lg flex flex-col items-center justify-center shrink-0 ${getPositionBadgeColor(
                            p.position
                          )}`}
                        >
                          <span className="text-xs font-extrabold font-mono leading-none">
                            {p.ovr}
                          </span>
                          <span className="text-[9px] font-bold leading-none mt-0.5">
                            {p.position}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">
                            {p.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {p.age} anos · Energia {p.energy}%
                            {p.isYouthProspect
                              ? ` · Base (${p.prospectRoundsLeft ?? 0} rod. para OVR ${p.prospectTargetOvr})`
                              : ''}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleTrainPlayer(p)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
                      >
                        Treinar {formatMoneyM(cost)}
                      </button>
                    </div>
                  );
                })}
            </div>
          </section>

          {/* Scouts */}
          <section className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Binoculars className="w-4 h-4 text-emerald-700" />
              <h3 className="text-lg font-extrabold text-slate-900">Olheiros & Base</h3>
            </div>
            <p className="text-xs text-slate-500">
              Envie olheiros para descobrir jovens promessas que evoluem automaticamente por 15–20 rodadas.
            </p>

            <div>
              <p className="text-xs font-semibold text-slate-600 mb-2">Posição Alvo</p>
              <div className="flex flex-wrap gap-1.5">
                {(['ALL', 'GOL', 'DEF', 'MEI', 'ATA'] as (PositionGroup | 'ALL')[]).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => setScoutPos(pos)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                      scoutPos === pos
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {pos === 'ALL' ? 'Qualquer' : pos}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(
                [
                  { tier: 'REGIONAL', title: 'Regional', cost: 10, rounds: 1, ovr: 'Até 80' },
                  { tier: 'NACIONAL', title: 'Nacional', cost: 18, rounds: 2, ovr: 'Até 84' },
                  { tier: 'INTERNACIONAL', title: 'Elite Sul-Am.', cost: 28, rounds: 3, ovr: 'Até 88' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.tier}
                  type="button"
                  onClick={() => handleHireScout(opt.tier)}
                  className="p-3.5 rounded-xl border border-slate-200 hover:border-emerald-400 text-left transition-colors"
                >
                  <p className="text-sm font-bold text-slate-900">{opt.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {opt.rounds} rod. · {opt.ovr}
                  </p>
                  <p className="text-sm font-mono font-extrabold text-emerald-700 mt-2">
                    {formatMoneyM(opt.cost)}
                  </p>
                </button>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-2">
              <p className="text-xs font-bold text-slate-600">
                Missões Ativas ({club.scouts.length})
              </p>
              {club.scouts.length === 0 ? (
                <p className="text-xs text-slate-400">Nenhum olheiro em campo no momento.</p>
              ) : (
                club.scouts.map((sc) => (
                  <div
                    key={sc.id}
                    className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-900">{sc.scoutName}</span>
                      <span className="text-slate-500"> · Alvo {sc.targetPosition}</span>
                    </div>
                    <span className="font-bold text-emerald-700">
                      {sc.completed ? (
                        <span className="inline-flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5" /> Concluído!
                        </span>
                      ) : (
                        `${sc.roundsRemaining} rod. restante(s)`
                      )}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {innerTab === 'SQUAD' && (
        <section className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-extrabold text-slate-900">
              Elenco Completo ({club.players.length})
            </h3>
            <span className="text-xs text-slate-500">
              Escolha o preço no mercado · O dinheiro cai no caixa somente após a venda
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {(() => {
              const myClubListings = marketListings.filter(
                (l) => l.sellerClubId === club.id
              );
              const listedIds = new Set(myClubListings.map((l) => l.player.id));
              const unlistedPlayers = club.players.filter((pl) => !listedIds.has(pl.id));
              const unlistedGkCount = unlistedPlayers.filter(
                (pl) => pl.position === 'GOL'
              ).length;

              return club.players
                .slice()
                .sort((a, b) => b.ovr - a.ovr)
                .map((p) => {
                  const activeListing = myClubListings.find(
                    (l) => l.player.id === p.id
                  );
                  const canListForSale =
                    !activeListing &&
                    unlistedPlayers.length > teamSize &&
                    (p.position !== 'GOL' || unlistedGkCount > 1);
                  const isEditingPrice = sellingPlayerId === p.id;
                  const parsedPrice = Math.max(
                    1,
                    Math.min(999, Math.round(Number(customPriceInput) || p.valueM))
                  );

                  return (
                    <div key={p.id} className="py-3 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-10 h-10 rounded-lg flex flex-col items-center justify-center shrink-0 ${getPositionBadgeColor(
                              p.position
                            )}`}
                          >
                            <span className="text-xs font-extrabold font-mono leading-none">
                              {p.ovr}
                            </span>
                            <span className="text-[9px] font-bold leading-none mt-0.5">
                              {p.position}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900 truncate">
                              {p.name}
                            </p>
                            <p className="text-xs text-slate-500">
                              {p.realClub} · {p.age} anos · Valor ref. {formatMoneyM(p.valueM)} · Gols{' '}
                              {p.goalsScored}
                            </p>
                          </div>
                        </div>

                        {activeListing ? (
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
                              À venda: {formatMoneyM(activeListing.priceM)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                onCancelMarketListing(activeListing.id);
                                showToast(`${p.shortName} retirado do mercado.`);
                              }}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold whitespace-nowrap"
                            >
                              Cancelar Venda
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={!canListForSale}
                            onClick={() => {
                              if (isEditingPrice) {
                                setSellingPlayerId(null);
                              } else {
                                setSellingPlayerId(p.id);
                                setCustomPriceInput(String(Math.max(5, p.valueM)));
                              }
                            }}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                              canListForSale
                                ? isEditingPrice
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-900 hover:bg-slate-800 text-white'
                                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            <Tag className="w-3.5 h-3.5" />
                            {isEditingPrice ? 'Fechar' : 'Colocar à Venda'}
                          </button>
                        )}
                      </div>

                      {isEditingPrice && !activeListing && (
                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-1">
                            <p className="text-xs font-bold text-slate-800">
                              Definir preço de venda para {p.shortName}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Você só recebe os {formatMoneyM(parsedPrice)} depois que alguém comprar.
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <div className="flex items-center gap-1">
                              {[
                                { label: '-15%', val: Math.max(2, Math.round(p.valueM * 0.85)) },
                                { label: 'Ref.', val: Math.max(2, p.valueM) },
                                { label: '+25%', val: Math.max(2, Math.round(p.valueM * 1.25)) },
                              ].map((preset) => (
                                <button
                                  key={preset.label}
                                  type="button"
                                  onClick={() => setCustomPriceInput(String(preset.val))}
                                  className="px-2 py-1 rounded-md border border-slate-200 bg-white text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                                >
                                  {preset.label} ({preset.val}M)
                                </button>
                              ))}
                            </div>

                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-slate-600">R$</span>
                              <input
                                type="number"
                                min={1}
                                max={999}
                                aria-label={`Preço de venda para ${p.name}`}
                                value={customPriceInput}
                                onChange={(e) => setCustomPriceInput(e.target.value)}
                                className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono font-extrabold text-slate-900 text-right"
                              />
                              <span className="text-xs font-bold text-slate-600">M</span>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                onListPlayerForSale(p, parsedPrice);
                                setSellingPlayerId(null);
                                showToast(
                                  `${p.shortName} anunciado por ${formatMoneyM(parsedPrice)}! Receberá após a venda.`
                                );
                              }}
                              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold whitespace-nowrap"
                            >
                              Anunciar por {formatMoneyM(parsedPrice)}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                });
            })()}
          </div>
        </section>
      )}
    </div>
  );
};
