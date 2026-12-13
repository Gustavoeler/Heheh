import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Binoculars,
  Dumbbell,
  Shield,
  Sliders,
  Sparkles,
  Tag,
  Wand2,
} from 'lucide-react';
import { FORMATIONS, PLAY_STYLES } from '../data/realPlayers';
import {
  Club,
  DefensiveLine,
  FormationId,
  Mentality,
  PassingStyle,
  Player,
  PositionGroup,
  PressureLevel,
  TeamTactics,
} from '../types/game';
import { autoSetLineup, calcClubOvr } from '../utils/engine';
import { formatMoneyM, getPositionBadgeColor } from '../utils/formatters';

interface SquadTacticsViewProps {
  club: Club;
  onUpdateClub: (updater: (c: Club) => Club) => void;
  onListPlayerForSale: (player: Player, priceM: number) => void;
}

type InnerTab = 'LINEUP' | 'TACTICS' | 'TRAINING_SCOUTS' | 'SQUAD';

export const SquadTacticsView: React.FC<SquadTacticsViewProps> = ({
  club,
  onUpdateClub,
  onListPlayerForSale,
}) => {
  const [innerTab, setInnerTab] = useState<InnerTab>('LINEUP');
  const [selectedPitchIndex, setSelectedPitchIndex] = useState<number | null>(null);
  const [scoutPos, setScoutPos] = useState<PositionGroup | 'ALL'>('ALL');
  const [feedback, setFeedback] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 2600);
  };

  const formationSlots = FORMATIONS[club.tactics.formation];
  const starters = club.starterIds.map((id) => club.players.find((p) => p.id === id));
  const bench = club.benchIds
    .map((id) => club.players.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));
  const reserves = club.reserveIds
    .map((id) => club.players.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));

  const clubOvr = calcClubOvr(club);

  const handleSwapWithPitch = (targetPlayerId: string, sourceList: 'BENCH' | 'RESERVE') => {
    if (selectedPitchIndex === null) return;
    const starterId = club.starterIds[selectedPitchIndex];
    if (!starterId) return;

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
          <p className="text-xs font-semibold text-emerald-700">
            Força Titular OVR {clubOvr} · {club.players.length} jogadores no elenco
          </p>
          <h2 className="text-2xl font-extrabold text-slate-900">Meu Time & Táticas</h2>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
          {(
            [
              { id: 'LINEUP', label: 'Escalação 11v11' },
              { id: 'TACTICS', label: '10 Estilos & Tática' },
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
                  {(Object.keys(FORMATIONS) as FormationId[]).map((f) => (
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
              {selectedPitchIndex !== null
                ? `Titular selecionado (${starters[selectedPitchIndex]?.shortName || 'Posição'}). Toque em um reserva abaixo para trocar.`
                : 'Toque em qualquer titular no campo e depois em um reserva abaixo para trocar.'}
            </p>

            <div className="space-y-2.5">
              {bench.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSwapWithPitch(p.id, 'BENCH')}
                  className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-colors ${
                    selectedPitchIndex !== null
                      ? 'border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50 cursor-pointer'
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
                      <p className="text-xs text-slate-500">Energia {p.energy}%</p>
                    </div>
                  </div>
                  <ArrowLeftRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>

            {reserves.length > 0 && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <p className="text-xs font-bold text-slate-500">
                  Suplentes ({reserves.length})
                </p>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {reserves.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSwapWithPitch(p.id, 'RESERVE')}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200/70 hover:bg-slate-50 text-left"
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
                      </div>
                      <ArrowLeftRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </button>
                  ))}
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
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => {
                      handleUpdateTactics({ playStyle: style.id });
                      showToast(`Estilo alterado para ${style.name}`);
                    }}
                    className={`p-3.5 rounded-xl border text-left transition-colors ${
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
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      {style.summary}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Tactical Sliders */}
          <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-5">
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
          </section>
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
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-extrabold text-slate-900">
              Elenco Completo ({club.players.length})
            </h3>
            <span className="text-xs text-slate-500">
              Venda jogadores excedentes para reforçar o caixa
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {club.players
              .slice()
              .sort((a, b) => b.ovr - a.ovr)
              .map((p) => {
                const sellPrice = Math.max(10, Math.round(p.valueM * 0.9));
                const canSell = club.players.length > 13;
                return (
                  <div
                    key={p.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-3"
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
                        <p className="text-sm font-bold text-slate-900 truncate">{p.name}</p>
                        <p className="text-xs text-slate-500">
                          {p.realClub} · {p.age} anos · Gols {p.goalsScored} · Assist. {p.assists}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!canSell}
                      onClick={() => {
                        onListPlayerForSale(p, sellPrice);
                        showToast(`${p.shortName} vendido por ${formatMoneyM(sellPrice)}!`);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                        canSell
                          ? 'bg-slate-900 hover:bg-slate-800 text-white'
                          : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <Tag className="w-3.5 h-3.5" />
                      Vender {formatMoneyM(sellPrice)}
                    </button>
                  </div>
                );
              })}
          </div>
        </section>
      )}
    </div>
  );
};
