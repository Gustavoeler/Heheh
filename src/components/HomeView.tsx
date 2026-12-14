import React, { useState } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  Compass,
  FastForward,
  Flame,
  Gavel,
  MessageCircle,
  Pencil,
  Play,
  ShieldAlert,
  Sparkles,
  Store,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { PLAY_STYLES } from '../data/realPlayers';
import {
  AdminSettings,
  Club,
  MainTab,
  MatchFixture,
  Room,
  SubView,
  TeamTactics,
} from '../types/game';
import { calcClubOvr, getSortedStandings, isMarketOpenForRoom } from '../utils/engine';
import { formatMoneyM, formatTimerSeconds } from '../utils/formatters';
import {
  CoachMissionStatus,
  evaluateCoachMissions,
  evaluateSquadChemistry,
  evaluateTacticalMatchup,
  getCoachRankInfo,
} from '../utils/tacticsCoach';
import { ClubCrest } from './ClubCrest';

interface HomeViewProps {
  room: Room;
  userClub: Club;
  nextFixture: MatchFixture | undefined;
  countdownSeconds: number;
  adminSettings: AdminSettings;
  onNavigateTab: (tab: MainTab) => void;
  onOpenFutureMatches: () => void;
  onOpenSubView: (view: SubView) => void;
  onPlayMatch: (fixture: MatchFixture) => void;
  onAdvanceRound: () => void;
  onTriggerPrizeCelebration: () => void;
  onClaimMission: (mission: CoachMissionStatus) => void;
  onApplyCounterTactics: (patch: Partial<TeamTactics>) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  room,
  userClub,
  nextFixture,
  countdownSeconds,
  adminSettings,
  onNavigateTab,
  onOpenFutureMatches,
  onOpenSubView,
  onPlayMatch,
  onAdvanceRound,
  onTriggerPrizeCelebration,
  onClaimMission,
  onApplyCounterTactics,
}) => {
  const [counterToast, setCounterToast] = useState<string | null>(null);

  const standings = getSortedStandings(room.clubs);
  const userPos = standings.findIndex((c) => c.id === userClub.id) + 1;
  const leader = standings[0];
  const userOvr = calcClubOvr(userClub);
  const marketOpen = isMarketOpenForRoom(room);

  const homeClub = nextFixture
    ? room.clubs.find((c) => c.id === nextFixture.homeClubId)
    : undefined;
  const awayClub = nextFixture
    ? room.clubs.find((c) => c.id === nextFixture.awayClubId)
    : undefined;
  const opponentClub =
    nextFixture && homeClub && awayClub
      ? homeClub.id === userClub.id
        ? awayClub
        : homeClub
      : undefined;

  const teamSize: 5 | 11 = room.teamSize === 5 ? 5 : 11;
  const chemistry = evaluateSquadChemistry(userClub);
  const matchup = opponentClub
    ? evaluateTacticalMatchup(userClub.tactics, opponentClub.tactics, teamSize)
    : null;

  const opponentTopPlayer = opponentClub
    ? [...opponentClub.players].sort((a, b) => b.ovr - a.ovr)[0]
    : undefined;
  const opponentStyleName = opponentClub
    ? PLAY_STYLES.find((s) => s.id === opponentClub.tactics.playStyle)?.name ||
      opponentClub.tactics.playStyle
    : '';
  const userStyleName =
    PLAY_STYLES.find((s) => s.id === userClub.tactics.playStyle)?.name ||
    userClub.tactics.playStyle;

  const coachRank = getCoachRankInfo(userClub.managerXp ?? 0);
  const missions = evaluateCoachMissions(userClub, userPos);
  const claimableCount = missions.filter((m) => m.completed && !m.claimed).length;
  const winStreak = userClub.winStreak ?? 0;

  const waitingPreMatch =
    room.auction.finalized &&
    (room.scheduleMode === 'TRAINING_3MIN' || room.currentRound === 1) &&
    !room.matchAlertActive &&
    countdownSeconds > 0;

  const upcomingUserFixtures = room.fixtures
    .filter(
      (f) =>
        (f.homeClubId === userClub.id || f.awayClubId === userClub.id) &&
        f.round > room.currentRound &&
        f.status !== 'FINISHED'
    )
    .sort((a, b) => a.round - b.round)
    .slice(0, 4);

  const getUpcomingLabel = (fix: MatchFixture) => {
    if (room.scheduleMode === 'FIXED_TIMES') {
      return fix.scheduledTimeLabel || room.fixedTimes[0] || 'Agendado';
    }
    const roundsAhead = Math.max(1, fix.round - room.currentRound);
    const totalSec = waitingPreMatch
      ? countdownSeconds + roundsAhead * 180
      : Math.max(0, countdownSeconds) + (roundsAhead - 1) * 180;
    return `~+${Math.max(3, Math.ceil(totalSec / 60))} min`;
  };

  const handleApplyCounter = () => {
    if (!matchup) return;
    const rec = matchup.recommendedCounter;
    onApplyCounterTactics({
      playStyle: rec.playStyle,
      mentality: rec.mentality,
      defensiveLine: rec.defensiveLine,
      passingStyle: rec.passingStyle,
      attackFocus: rec.attackFocus,
    });
    setCounterToast(
      `Contra-tática aplicada: ${rec.playStyleName} · Linha ${rec.defensiveLine} · Passe ${rec.passingStyle}`
    );
    setTimeout(() => setCounterToast(null), 3200);
  };

  return (
    <div className="space-y-5">
      {/* Top Grid: Matchday Hero + Club Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Matchday Hero Card */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 flex flex-col justify-between shadow-xs">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-emerald-700">
                Próximo Jogo · Rodada {room.currentRound}/{room.totalRounds} ·{' '}
                {waitingPreMatch
                  ? `Partidas começam em ${formatTimerSeconds(countdownSeconds)}`
                  : room.scheduleMode === 'TRAINING_3MIN'
                  ? `Intervalo de 3 min (${formatTimerSeconds(countdownSeconds)})`
                  : `Horários ${room.fixedTimes.join(', ')}`}
              </p>
              {!room.auction.finalized && (
                <button
                  type="button"
                  onClick={() => onOpenSubView('LEILAO')}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
                >
                  <Gavel className="w-3.5 h-3.5" />
                  Leilão de Jogadores Obrigatório
                </button>
              )}
            </div>

            <h2 className="text-2xl font-extrabold text-slate-900 mt-1.5">
              Dia de Jogo no Estádio
            </h2>

            {/* Stadium Card */}
            {nextFixture && homeClub && awayClub ? (
              <div className="mt-4 rounded-2xl bg-gradient-to-br from-[#064E3B] via-[#065F46] to-[#022C22] text-white p-5 sm:p-6">
                <div className="grid grid-cols-3 items-center text-center gap-2">
                  <div className="flex flex-col items-center">
                    <ClubCrest identity={homeClub.identity} size={52} />
                    <span className="mt-2 font-bold text-sm tracking-wide uppercase truncate max-w-full">
                      {homeClub.identity.shortName}
                    </span>
                    <span className="text-xs text-emerald-200 tabular-nums">
                      Mandante · OVR {calcClubOvr(homeClub)}
                    </span>
                  </div>

                  <div className="flex flex-col items-center justify-center">
                    <span className="text-2xl sm:text-3xl font-extrabold font-display tracking-wider">
                      VS
                    </span>
                    <span className="text-xs font-semibold text-emerald-200 mt-1 tabular-nums">
                      {nextFixture.status === 'FINISHED'
                        ? `${nextFixture.homeGoals} x ${nextFixture.awayGoals}`
                        : waitingPreMatch
                        ? `Inicia em ${formatTimerSeconds(countdownSeconds)}`
                        : 'Pronto para Jogar'}
                    </span>
                  </div>

                  <div className="flex flex-col items-center">
                    <ClubCrest identity={awayClub.identity} size={52} />
                    <span className="mt-2 font-bold text-sm tracking-wide uppercase truncate max-w-full">
                      {awayClub.identity.shortName}
                    </span>
                    <span className="text-xs text-emerald-200 tabular-nums">
                      Visitante · OVR {calcClubOvr(awayClub)}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-2xl bg-slate-900 text-white p-6 text-center">
                <p className="text-lg font-bold">Temporada da Sala Concluída!</p>
                <p className="text-xs text-slate-300 mt-1">
                  Confira os classificados do G-4 na Copa Libertadores.
                </p>
              </div>
            )}
          </div>

          <div className="mt-4 space-y-2">
            {nextFixture && nextFixture.status !== 'FINISHED' ? (
              <button
                type="button"
                disabled={waitingPreMatch}
                onClick={() => onPlayMatch(nextFixture)}
                className="w-full py-3.5 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-600 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                {waitingPreMatch
                  ? `Partida inicia em ${formatTimerSeconds(countdownSeconds)} (Estude a tática!)`
                  : 'Entrar em Campo · Futebol de Botão 2D'}
              </button>
            ) : room.status !== 'FINISHED' ? (
              <button
                type="button"
                onClick={onAdvanceRound}
                className="w-full py-3.5 px-5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <FastForward className="w-4 h-4" />
                {room.currentRound < room.totalRounds
                  ? `Avançar para Rodada ${room.currentRound + 1}`
                  : `Concluir Temporada (Rodada ${room.currentRound})`}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenSubView('LIBERTADORES')}
                className="w-full py-3.5 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Trophy className="w-4 h-4" />
                Abrir Copa Libertadores (G-4)
              </button>
            )}
            <p className="text-[11px] text-slate-500 text-center">
              Prêmio de jogo: +R$ 5M vitória · +R$ 3M sem sofrer gols · +R$ 2M a 8M bônus de sequência
            </p>
          </div>
        </section>

        {/* Club Summary & Coach Progression Card */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 flex flex-col justify-between shadow-xs">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <ClubCrest identity={userClub.identity} size={46} />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-emerald-700 truncate">
                    {room.name}
                    {room.inviteCode ? ` · Código ${room.inviteCode}` : ''}
                    {teamSize === 5 ? ' · 5v5 (4+1)' : ' · 11v11'}
                  </p>
                  <h3 className="text-lg font-extrabold text-slate-900 truncate">
                    {userClub.identity.fullName}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {coachRank.rankTitle} · Nível {coachRank.level} · Entrosamento {chemistry.score}%
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenSubView('ESCUDO_UNIFORME')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Pencil className="w-3.5 h-3.5" />
                Editar
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-4">
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-3 text-center">
                <p className="text-xs font-medium text-slate-600">Posição</p>
                <p className="text-2xl font-extrabold text-emerald-700 font-display tabular-nums mt-0.5">
                  {userPos}°
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 text-center">
                <p className="text-xs font-medium text-slate-600">Força · Química</p>
                <p className="text-2xl font-extrabold text-slate-900 font-display tabular-nums mt-0.5">
                  {userOvr} · {chemistry.score}%
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-3 text-center">
                <p className="text-xs font-medium text-slate-600">Moral · Sequência</p>
                <p className="text-2xl font-extrabold text-emerald-700 font-display tabular-nums mt-0.5">
                  {userClub.morale}% · {winStreak}V
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-3 text-center">
                <p className="text-xs font-medium text-slate-600">Caixa</p>
                <p className="text-2xl font-extrabold text-emerald-700 font-mono tabular-nums mt-0.5">
                  {formatMoneyM(userClub.budgetM)}
                </p>
              </div>
            </div>

            {/* Coach XP progress bar */}
            <div className="mt-3.5 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                <span>Experiência do Técnico ({coachRank.xp} XP)</span>
                <span className="tabular-nums text-emerald-700">{coachRank.progressPct}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all duration-300"
                  style={{ width: `${coachRank.progressPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>
              Forma:{' '}
              <strong className="text-slate-900">
                {userClub.form.length > 0 ? userClub.form.join(' · ') : 'Estreia'}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => onOpenSubView('SALAS')}
              className="text-emerald-700 font-semibold hover:underline whitespace-nowrap"
            >
              Trocar Sala
            </button>
          </div>
        </section>
      </div>

      {/* Tactical Scouting Dossier + Coach Missions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Opponent Pre-Match Tactical Dossier */}
        {opponentClub && matchup ? (
          <section className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-emerald-700" />
                  <h3 className="text-base font-extrabold text-slate-900">
                    Dossiê Tático Pré-Jogo
                  </h3>
                </div>
                <span
                  className={`text-xs font-extrabold tabular-nums ${
                    matchup.verdict === 'VANTAGEM'
                      ? 'text-emerald-700'
                      : matchup.verdict === 'DESVANTAGEM'
                      ? 'text-rose-600'
                      : 'text-amber-700'
                  }`}
                >
                  {matchup.netAdvantagePct > 0
                    ? `Vantagem +${matchup.netAdvantagePct}%`
                    : matchup.netAdvantagePct < 0
                    ? `Alerta ${matchup.netAdvantagePct}%`
                    : 'Confronto Equilibrado'}
                </span>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ClubCrest identity={opponentClub.identity} size={32} />
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-slate-900 truncate">
                        Rival: {opponentClub.identity.shortName}
                      </p>
                      <p className="text-xs text-slate-600 truncate">
                        {opponentClub.tactics.formation} · {opponentStyleName} · Linha{' '}
                        {opponentClub.tactics.defensiveLine}
                      </p>
                    </div>
                  </div>
                  {opponentTopPlayer && (
                    <div className="text-right shrink-0">
                      <p className="text-[11px] font-semibold text-slate-500">Destaque</p>
                      <p className="text-xs font-extrabold text-slate-900 tabular-nums">
                        {opponentTopPlayer.shortName} ({opponentTopPlayer.ovr})
                      </p>
                    </div>
                  )}
                </div>
                <p className="text-xs text-slate-500 pt-1">
                  Seu plano atual: <strong className="text-slate-800">{userClub.tactics.formation}</strong> ·{' '}
                  <strong className="text-slate-800">{userStyleName}</strong> · Linha{' '}
                  {userClub.tactics.defensiveLine}
                </p>
              </div>

              <div className="space-y-1.5">
                <p
                  className={`text-xs font-bold inline-flex items-center gap-1.5 ${
                    matchup.verdict === 'DESVANTAGEM' ? 'text-rose-700' : 'text-slate-900'
                  }`}
                >
                  {matchup.verdict === 'DESVANTAGEM' && (
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  )}
                  {matchup.headline}
                </p>
                {matchup.reasons.slice(0, 2).map((reason, idx) => (
                  <p key={idx} className="text-xs text-slate-600 leading-relaxed">
                    • {reason}
                  </p>
                ))}
              </div>

              {matchup.verdict !== 'VANTAGEM' && (
                <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 p-3 space-y-1">
                  <p className="text-xs font-extrabold text-amber-950">
                    Contra-Tática Sugerida: {matchup.recommendedCounter.playStyleName}
                  </p>
                  <p className="text-xs text-amber-900">
                    {matchup.recommendedCounter.reason}
                  </p>
                </div>
              )}

              {counterToast && (
                <p className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                  {counterToast}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {matchup.verdict !== 'VANTAGEM' && (
                <button
                  type="button"
                  onClick={handleApplyCounter}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors whitespace-nowrap"
                >
                  <Zap className="w-3.5 h-3.5 text-amber-300" />
                  Aplicar Contra-Tática
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigateTab('MEU_TIME')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-bold transition-colors whitespace-nowrap"
              >
                Estudar Tática Completa →
              </button>
            </div>
          </section>
        ) : (
          <section className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col justify-center space-y-2">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-emerald-700" />
              <h3 className="text-base font-extrabold text-slate-900">
                Laboratório Tático do Elenco
              </h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Seu entrosamento tático está em <strong>{chemistry.score}% ({chemistry.label})</strong>.
              Ajuste formação, estilo e titulares para maximizar o rendimento na Libertadores.
            </p>
            <div>
              <button
                type="button"
                onClick={() => onNavigateTab('MEU_TIME')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors whitespace-nowrap"
              >
                Abrir Meu Time & Táticas →
              </button>
            </div>
          </section>
        )}

        {/* Coach Missions & Rewards Hub */}
        <section className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-600" />
              <h3 className="text-base font-extrabold text-slate-900">
                Desafios & Recompensas do Técnico
              </h3>
            </div>
            <span className="text-xs font-bold text-emerald-700 tabular-nums">
              {claimableCount > 0
                ? `${claimableCount} prêmio(s) pronto(s) para resgate!`
                : `${missions.filter((m) => m.claimed).length}/${missions.length} concluídos`}
            </span>
          </div>

          <div className="space-y-2 max-h-[268px] overflow-y-auto pr-1">
            {missions.map((mission) => (
              <div
                key={mission.id}
                className={`flex items-center justify-between gap-3 p-3 rounded-xl border transition-colors ${
                  mission.claimed
                    ? 'border-slate-100 bg-slate-50/70 opacity-75'
                    : mission.completed
                    ? 'border-emerald-300 bg-emerald-50/50'
                    : 'border-slate-200/80 bg-white'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-slate-900 truncate">
                    {mission.title}
                  </p>
                  <p className="text-[11px] text-slate-600 truncate">
                    {mission.description}
                  </p>
                  <p className="text-[11px] font-semibold text-slate-500 mt-0.5 tabular-nums">
                    {mission.progressText} · Prêmio: +{formatMoneyM(mission.rewardCashM)} · +{mission.rewardMorale}% moral
                  </p>
                </div>

                {mission.claimed ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 shrink-0 whitespace-nowrap">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Resgatado
                  </span>
                ) : mission.completed ? (
                  <button
                    type="button"
                    onClick={() => onClaimMission(mission)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors shrink-0 whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Resgatar +{formatMoneyM(mission.rewardCashM)}
                  </button>
                ) : (
                  <span className="text-[11px] font-bold text-slate-400 shrink-0 whitespace-nowrap">
                    Em progresso
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Upcoming Future Matches */}
      {upcomingUserFixtures.length > 0 && (
        <section className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Próximos Jogos Agendados
              </h3>
              <p className="text-xs text-slate-500">
                Planeje rodízio de elenco e estudo tático para os próximos adversários
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenFutureMatches}
              className="text-xs font-bold text-emerald-700 hover:underline whitespace-nowrap"
            >
              Ver Todos os Jogos Futuros →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {upcomingUserFixtures.map((fix) => {
              const isHome = fix.homeClubId === userClub.id;
              const opp = room.clubs.find(
                (c) => c.id === (isHome ? fix.awayClubId : fix.homeClubId)
              );
              if (!opp) return null;
              const oppStyle =
                PLAY_STYLES.find((s) => s.id === opp.tactics.playStyle)?.name ||
                opp.tactics.playStyle;
              return (
                <button
                  key={fix.id}
                  type="button"
                  onClick={onOpenFutureMatches}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 hover:border-emerald-300 hover:bg-emerald-50/30 p-3 text-left transition-colors"
                >
                  <div className="flex items-center justify-between text-[11px] font-bold mb-2">
                    <span className="text-emerald-700">Rodada {fix.round}</span>
                    <span className="text-slate-500 font-mono">{getUpcomingLabel(fix)}</span>
                  </div>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ClubCrest identity={opp.identity} size={30} />
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-900 truncate">
                        vs {opp.identity.shortName}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {isHome ? 'Casa' : 'Fora'} · {opp.tactics.formation} · {oppStyle}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Quick Access */}
      <section className="space-y-3">
        <h3 className="text-lg font-extrabold text-slate-900">Acesso Rápido</h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <button
            type="button"
            onClick={() => onNavigateTab('MEU_TIME')}
            className="bg-white rounded-2xl border border-slate-200/80 p-4 text-left hover:border-emerald-300 transition-colors"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-3">
              <Users className="w-5 h-5" />
            </div>
            <p className="text-sm font-bold text-slate-900">Escalação & Tática</p>
            <p className="text-xs text-slate-500 mt-0.5">Entrosamento {chemistry.score}% e estilos</p>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('JOGOS')}
            className="bg-white rounded-2xl border border-slate-200/80 p-4 text-left hover:border-emerald-300 transition-colors"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-3">
              <Calendar className="w-5 h-5" />
            </div>
            <p className="text-sm font-bold text-slate-900">
              Jogos ({room.scheduleMode === 'TRAINING_3MIN' ? '3 em 3 min' : 'Rodadas'})
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              Rodada {room.currentRound}/{room.totalRounds}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onOpenSubView('LIBERTADORES')}
            className="bg-white rounded-2xl border border-slate-200/80 p-4 text-left hover:border-amber-300 transition-colors"
          >
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-3">
              <Trophy className="w-5 h-5" />
            </div>
            <p className="text-sm font-bold text-slate-900">Libertadores (G-4)</p>
            <p className="text-xs text-slate-500 mt-0.5">6 Grupos + Mata-Mata</p>
          </button>

          <button
            type="button"
            onClick={() => onOpenSubView('MERCADO')}
            className="bg-white rounded-2xl border border-slate-200/80 p-4 text-left hover:border-emerald-300 transition-colors"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-3">
              <Store className="w-5 h-5" />
            </div>
            <p className="text-sm font-bold text-slate-900">Mercado da Bola</p>
            <p className="text-xs text-slate-500 mt-0.5">
              {marketOpen ? 'Aberto agora' : 'Abre a cada 3 rodadas'}
            </p>
          </button>
        </div>
      </section>

      {/* Leader Bar + Prize CTA */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {leader && (
          <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/80 px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <Flame className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">
                  Líder atual: {leader.identity.shortName} ({leader.points} pts)
                </p>
                <p className="text-xs text-slate-500 truncate">
                  Top 4 garante vaga na Libertadores e bônus de até R$ 80M
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('TABELA')}
              className="text-xs font-bold text-emerald-700 hover:underline whitespace-nowrap shrink-0"
            >
              Ver Tabela →
            </button>
          </div>
        )}

        <div className="lg:col-span-6 bg-slate-900 text-white rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-amber-300 truncate">
              {adminSettings.prizeHeadline}
            </p>
            <p className="text-xs text-slate-300 truncate">
              Prêmio oficial do ciclo · VALOR: {adminSettings.prizeButtonValueText}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {adminSettings.whatsappGroupUrl && (
              <a
                href={adminSettings.whatsappGroupUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2 rounded-lg bg-[#25D366] hover:bg-[#20BD5A] text-slate-950 font-extrabold text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5 fill-current" />
                WhatsApp
              </a>
            )}
            <button
              type="button"
              onClick={onTriggerPrizeCelebration}
              className="px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs whitespace-nowrap transition-colors"
            >
              {adminSettings.prizeButtonValueText}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
