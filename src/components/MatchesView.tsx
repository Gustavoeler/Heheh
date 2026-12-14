import React, { useEffect, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  FastForward,
  Play,
  SkipForward,
} from 'lucide-react';
import { Club, MainTab, MatchFixture, Room } from '../types/game';
import { formatTimerSeconds } from '../utils/formatters';
import { ClubCrest } from './ClubCrest';

export type MatchesFilterMode = 'ATUAL' | 'FUTUROS' | 'PASSADOS' | 'POR_RODADA';

interface MatchesViewProps {
  room: Room;
  userClub: Club;
  countdownSeconds: number;
  initialFilter?: MatchesFilterMode;
  onAdvanceRound: () => void;
  onSimulateToEnd: () => void;
  onPlayMatch: (fixture: MatchFixture) => void;
  onNavigateTab: (tab: MainTab) => void;
}

export const MatchesView: React.FC<MatchesViewProps> = ({
  room,
  userClub,
  countdownSeconds,
  initialFilter = 'ATUAL',
  onAdvanceRound,
  onSimulateToEnd,
  onPlayMatch,
  onNavigateTab,
}) => {
  const [filterMode, setFilterMode] = useState<MatchesFilterMode>(initialFilter);
  const [selectedRound, setSelectedRound] = useState<number>(room.currentRound);
  const [onlyMyGames, setOnlyMyGames] = useState<boolean>(true);

  useEffect(() => {
    setFilterMode(initialFilter);
  }, [initialFilter]);

  useEffect(() => {
    setSelectedRound(room.currentRound);
  }, [room.id, room.currentRound]);

  const waitingPreMatch =
    room.auction.finalized &&
    (room.scheduleMode === 'TRAINING_3MIN' || room.currentRound === 1) &&
    !room.matchAlertActive &&
    countdownSeconds > 0;

  const getFutureEstimateLabel = (fix: MatchFixture): string => {
    if (room.scheduleMode === 'FIXED_TIMES') {
      return fix.scheduledTimeLabel || room.fixedTimes[0] || 'Agendado';
    }
    const roundsAhead = Math.max(1, fix.round - room.currentRound);
    const totalSeconds = waitingPreMatch
      ? countdownSeconds + roundsAhead * 180
      : Math.max(0, countdownSeconds) + (roundsAhead - 1) * 180;
    const mins = Math.max(3, Math.ceil(totalSeconds / 60));
    return `Previsto ~+${mins} min`;
  };

  const baseFixtures = room.fixtures.filter((f) => {
    if (filterMode === 'ATUAL') return f.round === room.currentRound;
    if (filterMode === 'FUTUROS') return f.round > room.currentRound && f.status !== 'FINISHED';
    if (filterMode === 'PASSADOS') return f.round < room.currentRound || f.status === 'FINISHED';
    return f.round === selectedRound;
  });

  const filteredFixtures =
    (filterMode === 'FUTUROS' || filterMode === 'PASSADOS') && onlyMyGames
      ? baseFixtures.filter((f) => f.homeClubId === userClub.id || f.awayClubId === userClub.id)
      : baseFixtures;

  const sortedFixtures = [...filteredFixtures].sort((a, b) => {
    if (a.round !== b.round) return a.round - b.round;
    const aIsUser = a.homeClubId === userClub.id || a.awayClubId === userClub.id;
    const bIsUser = b.homeClubId === userClub.id || b.awayClubId === userClub.id;
    if (aIsUser && !bIsUser) return -1;
    if (!aIsUser && bIsUser) return 1;
    return 0;
  });

  const futureCount = room.fixtures.filter(
    (f) =>
      f.round > room.currentRound &&
      f.status !== 'FINISHED' &&
      (!onlyMyGames || f.homeClubId === userClub.id || f.awayClubId === userClub.id)
  ).length;

  const rounds = Array.from({ length: room.totalRounds }, (_, i) => i + 1);

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold text-emerald-700">
          {room.name} ·{' '}
          {room.scheduleMode === 'TRAINING_3MIN'
            ? 'Jogos de 3 em 3 min'
            : `Horários ${room.fixedTimes.join(', ')}`}{' '}
          · {room.marketRule === 'ALWAYS_OPEN' ? 'Mercado sempre aberto' : 'Mercado a cada 3 rodadas'} · G-4 vai para Libertadores
        </p>
        <h2 className="text-2xl font-extrabold text-slate-900 mt-1">
          Calendário & Jogos da Sala
        </h2>
      </div>

      {/* Segmented Switch + Countdown */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
          <button
            type="button"
            onClick={() => onNavigateTab('TABELA')}
            className="px-4 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:text-slate-900 whitespace-nowrap"
          >
            Classificação
          </button>
          <button
            type="button"
            className="px-4 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 text-white whitespace-nowrap"
          >
            Jogos (R{room.currentRound}/{room.totalRounds})
          </button>
        </div>

        <div className="text-xs font-mono font-semibold text-slate-600">
          {waitingPreMatch
            ? `Partidas começam em ${formatTimerSeconds(countdownSeconds)}`
            : room.scheduleMode === 'TRAINING_3MIN' && room.status !== 'FINISHED'
            ? `Próxima automática em ${formatTimerSeconds(countdownSeconds)}`
            : room.status === 'FINISHED'
            ? 'Rodadas concluídas'
            : ''}
        </div>
      </div>

      {/* Round Control Card */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <Clock className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            Rodada atual <strong className="text-slate-900">{room.currentRound}/{room.totalRounds}</strong> · Critérios: Pontos, Vitórias, Saldo de Gols, Gols Pró.
          </span>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={room.status === 'FINISHED'}
            onClick={() => {
              onAdvanceRound();
              const nextR = Math.min(room.totalRounds, room.currentRound + 1);
              setSelectedRound(nextR);
              if (filterMode === 'POR_RODADA') setSelectedRound(nextR);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
              room.status === 'FINISHED'
                ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
          >
            <FastForward className="w-4 h-4" />
            Avançar Rodada {room.currentRound}
          </button>
          <button
            type="button"
            disabled={room.status === 'FINISHED'}
            onClick={() => {
              onSimulateToEnd();
              setSelectedRound(room.totalRounds);
              setFilterMode('PASSADOS');
            }}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
              room.status === 'FINISHED'
                ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                : 'bg-slate-900 hover:bg-slate-800 text-white'
            }`}
          >
            <SkipForward className="w-4 h-4" />
            Simular até Fim (G-4)
          </button>
        </div>
      </section>

      {/* Filter Tabs + Round Selector Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:px-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'ATUAL', label: `Rodada Atual (R${room.currentRound})` },
                { id: 'FUTUROS', label: `Jogos Futuros (${futureCount})` },
                { id: 'PASSADOS', label: 'Anteriores' },
                { id: 'POR_RODADA', label: 'Escolher Rodada' },
              ] as { id: MatchesFilterMode; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  filterMode === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {(filterMode === 'FUTUROS' || filterMode === 'PASSADOS') && (
            <button
              type="button"
              onClick={() => setOnlyMyGames((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap ${
                onlyMyGames
                  ? 'border-emerald-400 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {onlyMyGames ? 'Só Meus Jogos' : 'Todos os Confrontos'}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Calendar className="w-4 h-4 text-emerald-700" />
            <span>
              {filterMode === 'FUTUROS'
                ? 'Próximas Rodadas Agendadas'
                : filterMode === 'PASSADOS'
                ? 'Resultados Anteriores'
                : filterMode === 'ATUAL'
                ? `Jogos · Rodada ${room.currentRound} (Atual)`
                : `Jogos · Rodada ${selectedRound}${
                    selectedRound > room.currentRound
                      ? ' (Futura)'
                      : selectedRound < room.currentRound
                      ? ' (Passada)'
                      : ' (Atual)'
                  }`}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Rodada anterior"
              disabled={selectedRound <= 1}
              onClick={() => {
                const prevR = Math.max(1, selectedRound - 1);
                setSelectedRound(prevR);
                setFilterMode('POR_RODADA');
              }}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <select
              aria-label="Selecionar rodada"
              value={selectedRound}
              onChange={(e) => {
                setSelectedRound(Number(e.target.value));
                setFilterMode('POR_RODADA');
              }}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-800 bg-white"
            >
              {rounds.map((r) => (
                <option key={r} value={r}>
                  Rodada {r}
                  {r === room.currentRound
                    ? ' (Atual)'
                    : r > room.currentRound
                    ? ' (Futura)'
                    : ' (Passada)'}
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-label="Próxima rodada"
              disabled={selectedRound >= room.totalRounds}
              onClick={() => {
                const nextR = Math.min(room.totalRounds, selectedRound + 1);
                setSelectedRound(nextR);
                setFilterMode('POR_RODADA');
              }}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Match Cards */}
      {sortedFixtures.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center">
          <p className="text-sm font-bold text-slate-800">
            {filterMode === 'FUTUROS'
              ? 'Nenhum jogo futuro restante nesta temporada.'
              : filterMode === 'PASSADOS'
              ? 'Nenhuma partida foi concluída ainda.'
              : 'Nenhuma partida encontrada para este filtro.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {sortedFixtures.map((fix) => {
            const home = room.clubs.find((c) => c.id === fix.homeClubId);
            const away = room.clubs.find((c) => c.id === fix.awayClubId);
            if (!home || !away) return null;

            const isUser = home.id === userClub.id || away.id === userClub.id;
            const isFinished = fix.status === 'FINISHED';
            const isFutureRound = fix.round > room.currentRound && !isFinished;
            const isCurrentRound = fix.round === room.currentRound && !isFinished;
            const futureLabel = getFutureEstimateLabel(fix);

            return (
              <article
                key={fix.id}
                className={`bg-white rounded-2xl p-4 sm:p-5 border transition-colors ${
                  isUser && isCurrentRound
                    ? 'border-emerald-400 ring-1 ring-emerald-400/40'
                    : isUser && isFutureRound
                    ? 'border-amber-300 bg-amber-50/15'
                    : 'border-slate-200/80'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold mb-4">
                  <span
                    className={
                      isFinished
                        ? 'text-slate-500'
                        : isFutureRound
                        ? 'text-amber-700'
                        : isUser
                        ? 'text-emerald-700'
                        : 'text-slate-500'
                    }
                  >
                    {isFinished
                      ? 'ENCERRADO'
                      : isFutureRound
                      ? `AGENDADO · ${futureLabel.toUpperCase()}`
                      : isUser
                      ? 'PRONTO PARA JOGAR'
                      : `RODADA ATUAL (${fix.scheduledTimeLabel})`}
                  </span>
                  <span className="text-slate-400">Rodada {fix.round}</span>
                </div>

                <div className="grid grid-cols-3 items-center gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ClubCrest identity={home.identity} size={36} />
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-slate-900 truncate">
                        {home.identity.shortName}
                      </p>
                      <p className="text-xs text-slate-400">{home.identity.sigla}</p>
                    </div>
                  </div>

                  <div className="flex flex-col items-center">
                    <span className="px-3 py-1 rounded-lg bg-slate-100 font-mono font-extrabold text-sm text-slate-900 tabular-nums">
                      {isFinished ? `${fix.homeGoals} x ${fix.awayGoals}` : 'VS'}
                    </span>
                    {isFinished &&
                      fix.penaltyHomeGoals != null &&
                      fix.penaltyAwayGoals != null && (
                        <span className="text-[10px] font-mono font-bold text-amber-700 mt-1 tabular-nums">
                          Pên: {fix.penaltyHomeGoals} x {fix.penaltyAwayGoals}
                        </span>
                      )}
                  </div>

                  <div className="flex items-center justify-end gap-2.5 min-w-0 text-right">
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-slate-900 truncate">
                        {away.identity.shortName}
                      </p>
                      <p className="text-xs text-slate-400">{away.identity.sigla}</p>
                    </div>
                    <ClubCrest identity={away.identity} size={36} />
                  </div>
                </div>

                {!isFinished && isFutureRound && (
                  <button
                    type="button"
                    disabled
                    className="mt-4 w-full py-2.5 px-4 rounded-xl bg-slate-100 text-slate-500 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-not-allowed whitespace-nowrap"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    Disponível na Rodada {fix.round} ({futureLabel})
                  </button>
                )}

                {!isFinished && !isFutureRound && (
                  <button
                    type="button"
                    disabled={waitingPreMatch && fix.round === room.currentRound}
                    onClick={() => onPlayMatch(fix)}
                    className="mt-4 w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-600 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    {waitingPreMatch && fix.round === room.currentRound
                      ? `Inicia em ${formatTimerSeconds(countdownSeconds)}`
                      : isUser
                      ? 'JOGAR AO VIVO (FUTEBOL DE BOTÃO)'
                      : 'ASSISTIR SIMULAÇÃO'}
                  </button>
                )}

                {isFinished && fix.events.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-slate-100 text-xs text-slate-500 truncate">
                    {fix.events
                      .filter((e) => e.type === 'GOAL')
                      .map((e) => `${e.minute}' ${e.playerName}`)
                      .join(' · ') || 'Sem gols na partida'}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

