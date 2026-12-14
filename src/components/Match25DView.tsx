import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  Cpu,
  FastForward,
  Flag,
  Pause,
  Play,
  Shield,
  Sliders,
  Target,
  Volume2,
  VolumeX,
  X,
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
  MatchEvent,
  MatchFixture,
  Mentality,
  OpponentTacticalPlan,
  PassingStyle,
  Player,
  PlayStyleId,
  PressureLevel,
  SetPieceMode,
  ShotInstruction,
  TeamTackleIntensity,
  TeamTactics,
} from '../types/game';
import { calcClubOvr } from '../utils/engine';
import { formatMoneyM } from '../utils/formatters';
import {
  InspectedPlayerInfo,
  Match2DController,
} from '../utils/match2DCanvas';
import {
  createInitialMatchState,
  describeTeamTactics,
  effStat,
  performTacticalSubstitution,
  resolveNextShootoutKick,
  stepTacticalMatchTick,
  TacticalMatchState,
} from '../utils/matchEngine25D';
import { playButtonClickFx, playGoalFx, playWhistleFx } from '../utils/sound';
import {
  calculateMatchPayout,
  evaluateTacticalMatchup,
  getPlayerPersonality,
} from '../utils/tacticsCoach';
import { ClubCrest } from './ClubCrest';

interface Match25DViewProps {
  fixture: MatchFixture;
  homeClub: Club;
  awayClub: Club;
  durationMinutes: number; // 3, 5, or 10
  userClubId: string;
  isKnockout?: boolean;
  onFinishMatch: (result: {
    fixtureId: string;
    homeGoals: number;
    awayGoals: number;
    penaltyHomeGoals?: number | null;
    penaltyAwayGoals?: number | null;
    events: MatchEvent[];
    scorers: { clubId: string; playerId: string; assistId?: string }[];
    yellows: { clubId: string; playerId: string }[];
    reds?: { clubId: string; playerId: string }[];
    injuries?: { clubId: string; playerId: string }[];
  }) => void;
  onExitWithoutSave: () => void;
}

type TacticalPanelTab = 'TACTICS' | 'SET_PIECES' | 'SUBS';

export const Match25DView: React.FC<Match25DViewProps> = ({
  fixture,
  homeClub,
  awayClub,
  durationMinutes,
  userClubId,
  isKnockout = false,
  onFinishMatch,
  onExitWithoutSave,
}) => {
  const userIsHome = homeClub.id === userClubId;
  const userIsAway = awayClub.id === userClubId;
  const userPlays = userIsHome || userIsAway;

  const knockoutActive = Boolean(isKnockout || fixture.isKnockout);

  const [matchState, setMatchState] = useState<TacticalMatchState>(() =>
    createInitialMatchState(homeClub, awayClub, knockoutActive)
  );
  const matchRef = useRef<TacticalMatchState>(matchState);
  matchRef.current = matchState;

  const [paused, setPaused] = useState(false);
  const [homeAgreed2x, setHomeAgreed2x] = useState(false);
  const [awayAgreed2x, setAwayAgreed2x] = useState(false);
  const [botAutoEval2x, setBotAutoEval2x] = useState(true);
  const [speedNotice, setSpeedNotice] = useState<string | null>(null);
  const [activeDuration, setActiveDuration] = useState<number>(durationMinutes);
  const [muted, setMuted] = useState(false);
  const [panelTab, setPanelTab] = useState<TacticalPanelTab>('TACTICS');
  const [selectedSubOutIdx, setSelectedSubOutIdx] = useState<number | null>(null);
  const [inspectedPlayer, setInspectedPlayer] = useState<InspectedPlayerInfo | null>(null);
  const [goalBanner, setGoalBanner] = useState<string | null>(null);

  const effectiveSpeed: 1 | 2 = homeAgreed2x && awayAgreed2x ? 2 : 1;

  const mount2DRef = useRef<HTMLDivElement | null>(null);
  const controller2DRef = useRef<Match2DController | null>(null);

  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const speedRef = useRef<1 | 2>(effectiveSpeed);
  speedRef.current = effectiveSpeed;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const activeDurationRef = useRef(activeDuration);
  activeDurationRef.current = activeDuration;

  useEffect(() => {
    playWhistleFx(muted);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Bot evaluation of pending 2x agreement when opponent is AI and auto-eval is enabled
  const userAgreed2x = userIsAway ? awayAgreed2x : homeAgreed2x;
  const oppAgreed2x = userIsAway ? homeAgreed2x : awayAgreed2x;
  const oppClub = userIsAway ? homeClub : awayClub;
  const oppIsBot = !oppClub.isUser;

  useEffect(() => {
    if (!userPlays || !oppIsBot || !botAutoEval2x) return;
    if (userAgreed2x && !oppAgreed2x) {
      const timer = setTimeout(() => {
        const cur = matchRef.current;
        const oppGoals = userIsAway ? cur.homeGoals : cur.awayGoals;
        const userGoals = userIsAway ? cur.awayGoals : cur.homeGoals;
        const holdingTightLeadLate =
          cur.minuteFloat >= 75 && oppGoals - userGoals === 1;

        if (holdingTightLeadLate) {
          setSpeedNotice(
            `${oppClub.identity.shortName} (IA) recusou o 2x para manter concentração na reta final. Partida segue em 1x.`
          );
        } else {
          if (userIsAway) setHomeAgreed2x(true);
          else setAwayAgreed2x(true);
          setSpeedNotice(
            `Acordo mútuo confirmado! ${oppClub.identity.shortName} aceitou 2x para ambos.`
          );
        }
      }, 1100);
      return () => clearTimeout(timer);
    }
  }, [
    botAutoEval2x,
    oppAgreed2x,
    oppClub.identity.shortName,
    oppIsBot,
    userAgreed2x,
    userIsAway,
    userPlays,
  ]);

  // Mount Fluid 60 FPS 2D Futebol de Botão Canvas Engine
  useEffect(() => {
    const mountEl = mount2DRef.current;
    if (!mountEl) return;

    const controller = new Match2DController(
      mountEl,
      homeClub,
      awayClub,
      matchRef.current,
      {
        getState: () => matchRef.current,
        isPaused: () => pausedRef.current,
        getSpeed: () => speedRef.current,
        getDurationMinutes: () => activeDurationRef.current,
        onStepMatch: (syncedCur, matchDelta) => {
          const next = stepTacticalMatchTick(syncedCur, matchDelta, false);

          if (next.homeGoals > syncedCur.homeGoals || next.awayGoals > syncedCur.awayGoals) {
            playGoalFx(mutedRef.current);
            const lastGoal = next.events.find((e) => e.type === 'GOAL');
            if (lastGoal) {
              setGoalBanner(lastGoal.description);
              setTimeout(() => setGoalBanner(null), 2600);
            }
          } else if (
            next.phase !== syncedCur.phase &&
            (next.phase === 'PENALTY_KICK' ||
              next.phase === 'OFFSIDE' ||
              next.phase === 'SET_PIECE_FREEKICK' ||
              next.phase === 'FULLTIME' ||
              next.phase === 'PENALTY_SHOOTOUT')
          ) {
            playWhistleFx(mutedRef.current);
          } else if (
            next.motionKind === 'PASS_FLIGHT' ||
            next.motionKind === 'SHOT_FLIGHT' ||
            next.motionKind === 'TACKLE_CLASH'
          ) {
            playButtonClickFx(mutedRef.current);
          }

          matchRef.current = next;
          setMatchState(next);
        },
        onStepShootout: (cur) => {
          const next = resolveNextShootoutKick(cur);
          const lastAttempt =
            next.shootout.turnSide === 'AWAY'
              ? next.shootout.homeAttempts[next.shootout.homeAttempts.length - 1]
              : next.shootout.awayAttempts[next.shootout.awayAttempts.length - 1];
          if (lastAttempt?.scored) playGoalFx(mutedRef.current);
          else playButtonClickFx(mutedRef.current);
          if (next.shootout.finished) {
            playWhistleFx(mutedRef.current);
          }
          matchRef.current = next;
          setMatchState(next);
        },
        onInspectPlayer: (info) => {
          setInspectedPlayer(info);
        },
      }
    );

    controller2DRef.current = controller;
    return () => {
      controller.dispose();
      controller2DRef.current = null;
    };
  }, [awayClub, homeClub]);

  const userTeamKey: 'home' | 'away' = userIsAway ? 'away' : 'home';
  const oppTeamKey: 'home' | 'away' = userIsAway ? 'home' : 'away';
  const userTeamState = matchState[userTeamKey];
  const oppTeamState = matchState[oppTeamKey];

  const updateUserTactics = (patch: Partial<TeamTactics>) => {
    if (!userPlays) return;
    setMatchState((prev) => {
      const currentTeam = prev[userTeamKey];
      const nextTactics = { ...currentTeam.tactics, ...patch };
      const nextEvents = [...prev.events];
      const min = Math.max(1, Math.floor(prev.minuteFloat));
      const sigla = currentTeam.club.identity.sigla;

      const changes: string[] = [];
      if (patch.formation && patch.formation !== currentTeam.tactics.formation) {
        changes.push(`formação ${patch.formation}`);
      }
      if (patch.playStyle && patch.playStyle !== currentTeam.tactics.playStyle) {
        const stName = PLAY_STYLES.find((s) => s.id === patch.playStyle)?.name || patch.playStyle;
        changes.push(`estilo ${stName}`);
      }
      if (patch.mentality && patch.mentality !== currentTeam.tactics.mentality) {
        changes.push(`mentalidade ${patch.mentality}`);
      }
      if (patch.pressure && patch.pressure !== currentTeam.tactics.pressure) {
        changes.push(`pressão ${patch.pressure}`);
      }
      if (patch.defensiveLine && patch.defensiveLine !== currentTeam.tactics.defensiveLine) {
        changes.push(`linha ${patch.defensiveLine}`);
      }
      if (patch.passingStyle && patch.passingStyle !== currentTeam.tactics.passingStyle) {
        changes.push(`passe ${patch.passingStyle}`);
      }
      if (patch.attackFocus && patch.attackFocus !== currentTeam.tactics.attackFocus) {
        const focusLabel = describeTeamTactics(nextTactics).focusLabel;
        changes.push(`foco ${focusLabel}`);
      }

      if (changes.length > 0) {
        nextEvents.unshift({
          minute: min,
          type: 'SUBSTITUTION',
          teamId: currentTeam.club.id,
          description: `Comando tático (${sigla}): ${changes.join(' · ')}.`,
        });
      }

      const nextState: TacticalMatchState = {
        ...prev,
        events: nextEvents,
        [userTeamKey]: {
          ...currentTeam,
          tactics: nextTactics,
        },
      };
      matchRef.current = nextState;
      return nextState;
    });
  };

  const handleUserSub = (benchPlayerId: string) => {
    if (selectedSubOutIdx === null || !userPlays) return;
    const min = Math.max(1, Math.floor(matchState.minuteFloat));
    setMatchState((prev) => {
      const curTeam = prev[userTeamKey];
      const res = performTacticalSubstitution(curTeam, selectedSubOutIdx, benchPlayerId, min);
      if (!res.event) return prev;
      return {
        ...prev,
        events: [res.event, ...prev.events],
        [userTeamKey]: res.team,
      };
    });
    setSelectedSubOutIdx(null);
  };

  const handleCompleteAndSave = () => {
    const st = matchRef.current;
    onFinishMatch({
      fixtureId: fixture.id,
      homeGoals: st.homeGoals,
      awayGoals: st.awayGoals,
      penaltyHomeGoals: st.shootout.active ? st.shootout.homeScore : null,
      penaltyAwayGoals: st.shootout.active ? st.shootout.awayScore : null,
      events: st.events,
      scorers: st.scorers,
      yellows: st.yellows,
      reds: st.reds,
      injuries: st.injuries,
    });
  };

  const handleSimulateToEndNow = () => {
    let working = matchRef.current;
    let guard = 0;
    while (working.phase !== 'FULLTIME' && working.phase !== 'PENALTY_SHOOTOUT' && guard < 180) {
      working = stepTacticalMatchTick(working, 1, true);
      guard++;
    }
    while (working.phase === 'PENALTY_SHOOTOUT' && !working.shootout.finished && guard < 220) {
      working = resolveNextShootoutKick(working);
      guard++;
    }
    playWhistleFx(muted);
    matchRef.current = working;
    controller2DRef.current?.snapToState(working);
    setMatchState(working);
  };

  const minuteDisplay = Math.floor(matchState.minuteFloat);
  const isFinished =
    matchState.phase === 'FULLTIME' ||
    (matchState.phase === 'PENALTY_SHOOTOUT' && matchState.shootout.finished);

  const totalPoss = Math.max(
    1,
    matchState.home.stats.possessionTicks + matchState.away.stats.possessionTicks
  );
  const homePossPct = Math.round(
    (matchState.home.stats.possessionTicks / totalPoss) * 100
  );
  const awayPossPct = 100 - homePossPct;

  const phaseLabels: Record<string, string> = {
    KICKOFF: 'Saída de Bola',
    BUILD_UP: 'Construção',
    TRANSITION: 'Transição',
    ATTACK_BOX: 'Ataque Perigoso',
    CROSS_IN_BOX: 'Cruzamento na Área!',
    SET_PIECE_FREEKICK: 'Falta em Campo',
    SET_PIECE_CORNER: 'Escanteio',
    SET_PIECE_THROWIN: 'Cobrança de Lateral',
    OFFSIDE: 'Impedimento!',
    GOAL_SCORED: 'GOOOOL!',
    PENALTY_KICK: 'Pênalti!',
    FULLTIME: 'Encerrado',
    PENALTY_SHOOTOUT: 'Disputa de Pênaltis',
  };

  const homeOvr = calcClubOvr(homeClub);
  const awayOvr = calcClubOvr(awayClub);

  // Live Momentum Pressure Gauge derived from possession, shots on target, and tactical matchup
  const teamSizeForMatch: 5 | 11 = userTeamState.onPitchIds.length === 5 ? 5 : 11;
  const liveMatchup = userPlays
    ? evaluateTacticalMatchup(
        userTeamState.tactics,
        oppTeamState.tactics,
        teamSizeForMatch,
        userTeamState.club,
        oppTeamState.club
      )
    : null;

  const homeMomentumRaw =
    50 +
    (homePossPct - 50) * 0.45 +
    (matchState.home.stats.shotsOnTarget - matchState.away.stats.shotsOnTarget) * 4 +
    (matchState.possessionSide === 'HOME' ? 6 : -6);
  const homeMomentumPct = Math.max(18, Math.min(82, Math.round(homeMomentumRaw)));
  const awayMomentumPct = 100 - homeMomentumPct;

  // Assistant Tactical Hint when user has an actionable edge or tired player
  const tiredStarterIdx = userPlays
    ? userTeamState.onPitchIds.findIndex((pid, idx) => {
        if (!pid || idx === 0) return false;
        const en = userTeamState.liveEnergy[pid] ?? 90;
        return en < 56;
      })
    : -1;

  const assistantHint: {
    title: string;
    detail: string;
    actionLabel: string;
    onApply: () => void;
  } | null = !isFinished && userPlays
    ? liveMatchup && liveMatchup.netAdvantagePct <= -3
      ? {
          title: `Auxiliar Técnico · Alerta Tático (${liveMatchup.netAdvantagePct}%)`,
          detail: liveMatchup.recommendedCounter.reason,
          actionLabel: `Aplicar ${liveMatchup.recommendedCounter.playStyleName}`,
          onApply: () =>
            updateUserTactics({
              playStyle: liveMatchup.recommendedCounter.playStyle,
              mentality: liveMatchup.recommendedCounter.mentality,
              defensiveLine: liveMatchup.recommendedCounter.defensiveLine,
              passingStyle: liveMatchup.recommendedCounter.passingStyle,
              attackFocus: liveMatchup.recommendedCounter.attackFocus,
            }),
        }
      : tiredStarterIdx !== -1 &&
        userTeamState.subsUsed < 5 &&
        userTeamState.benchIds.length > 0
      ? {
          title: 'Auxiliar Técnico · Jogador Cansado',
          detail: 'Um titular caiu abaixo de 56% de energia — hora de colocar sangue novo.',
          actionLabel: 'Abrir Trocas',
          onApply: () => {
            setPanelTab('SUBS');
            setSelectedSubOutIdx(tiredStarterIdx);
          },
        }
      : null
    : null;

  // Fulltime MVP + Reward Breakdown calculation
  const fulltimeSummary = isFinished
    ? (() => {
        const playerImpact = new Map<string, { player: Player; clubShort: string; score: number; notes: string[] }>();
        const allStarters = [
          ...matchState.home.onPitchIds.map((id) => ({
            id,
            club: matchState.home.club,
            stats: matchState.home.stats,
          })),
          ...matchState.away.onPitchIds.map((id) => ({
            id,
            club: matchState.away.club,
            stats: matchState.away.stats,
          })),
        ];

        allStarters.forEach(({ id, club, stats }) => {
          if (!id) return;
          const p = club.players.find((pl) => pl.id === id);
          if (!p) return;
          const g = matchState.scorers.filter((s) => s.playerId === id).length;
          const a = matchState.scorers.filter((s) => s.assistId === id).length;
          const gkSaves = p.position === 'GOL' ? stats.saves : 0;
          const score = g * 35 + a * 18 + gkSaves * 8 + p.ovr * 0.4;
          const notes: string[] = [];
          if (g > 0) notes.push(`${g} gol(s)`);
          if (a > 0) notes.push(`${a} assistência(s)`);
          if (gkSaves >= 3) notes.push(`${gkSaves} defesas`);
          playerImpact.set(id, {
            player: p,
            clubShort: club.identity.shortName,
            score,
            notes,
          });
        });

        const mvp = [...playerImpact.values()].sort((a, b) => b.score - a.score)[0];
        const userGf = userIsHome ? matchState.homeGoals : matchState.awayGoals;
        const userGa = userIsHome ? matchState.awayGoals : matchState.homeGoals;
        const userWon =
          userPlays &&
          (userGf > userGa ||
            (userGf === userGa &&
              matchState.shootout.active &&
              matchState.shootout.winnerSide === (userIsHome ? 'HOME' : 'AWAY')));
        const userDraw = userPlays && !userWon && userGf === userGa;
        const userClubRef = userIsHome ? homeClub : awayClub;
        const payout = userPlays
          ? calculateMatchPayout({
              goalsFor: userGf,
              goalsAgainst: userGa,
              won: userWon,
              draw: userDraw,
              prevWinStreak: userClubRef.winStreak ?? 0,
            })
          : null;

        return { mvp, payout, userWon, userDraw };
      })()
    : null;

  return (
    <div className="space-y-4 pb-10">
      {/* Top Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onExitWithoutSave}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMuted(!muted)}
            aria-label={muted ? 'Ativar som' : 'Silenciar'}
            className="p-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          {!isFinished && (
            <>
              <button
                type="button"
                onClick={() => setPaused(!paused)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 hover:bg-slate-50"
              >
                {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                {paused ? 'Retomar' : 'Pausar'}
              </button>

              {/* Mutual 2x Speed Agreement Control */}
              <div className="inline-flex items-center gap-1 p-1 bg-slate-200/80 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    if (userPlays) {
                      if (userIsAway) setAwayAgreed2x(false);
                      else setHomeAgreed2x(false);
                    } else {
                      setHomeAgreed2x(false);
                      setAwayAgreed2x(false);
                    }
                    setSpeedNotice('Velocidade definida em 1x para ambos os times.');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-colors ${
                    effectiveSpeed === 1 ? 'bg-slate-900 text-white' : 'text-slate-600'
                  }`}
                >
                  1x
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!userPlays) {
                      const bothOn = homeAgreed2x && awayAgreed2x;
                      setHomeAgreed2x(!bothOn);
                      setAwayAgreed2x(!bothOn);
                      setSpeedNotice(
                        !bothOn
                          ? 'Ambos os lados confirmaram 2x.'
                          : '2x desmarcado. Ritmo voltou para 1x.'
                      );
                      return;
                    }
                    const nextUserVal = !userAgreed2x;
                    if (userIsAway) setAwayAgreed2x(nextUserVal);
                    else setHomeAgreed2x(nextUserVal);

                    if (!nextUserVal) {
                      setSpeedNotice(
                        effectiveSpeed === 2
                          ? 'Você desmarcou o 2x. Partida voltou imediatamente para 1x para os dois.'
                          : 'Pedido de 2x cancelado. Ritmo permanece em 1x.'
                      );
                    } else if (!oppAgreed2x) {
                      setSpeedNotice(
                        `Solicitação de 2x enviada para ${oppClub.identity.shortName}. Aguardando confirmação (ritmo segue em 1x).`
                      );
                    } else {
                      setSpeedNotice('Acordo mútuo confirmado! Partida em 2x para ambos.');
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    effectiveSpeed === 2
                      ? 'bg-emerald-600 text-white'
                      : userAgreed2x && !oppAgreed2x
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-700 hover:bg-slate-300/60'
                  }`}
                >
                  {effectiveSpeed === 2 ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      2x Ativo (Mútuo)
                    </>
                  ) : userAgreed2x && !oppAgreed2x ? (
                    <>
                      <Clock className="w-3.5 h-3.5" />
                      Aguardando adversário (2x)
                    </>
                  ) : (
                    'Pedir 2x'
                  )}
                </button>
              </div>

              <div className="inline-flex p-1 bg-slate-200/80 rounded-xl" title="Duração real da partida">
                {([3, 5, 10] as const).map((dur) => (
                  <button
                    key={dur}
                    type="button"
                    onClick={() => setActiveDuration(dur)}
                    className={`px-2 py-1 rounded-lg text-xs font-mono font-bold ${
                      activeDuration === dur ? 'bg-emerald-600 text-white' : 'text-slate-600'
                    }`}
                  >
                    {dur}m
                  </button>
                ))}
              </div>
            </>
          )}

          {isFinished ? (
            <button
              type="button"
              onClick={handleCompleteAndSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold whitespace-nowrap"
            >
              Salvar Placar & Continuar
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSimulateToEndNow}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold whitespace-nowrap"
            >
              <FastForward className="w-4 h-4" />
              Simular até o Fim
            </button>
          )}
        </div>
      </div>

      {/* Mutual 2x Speed Agreement Status & Offline Test / Bot Evaluation Strip */}
      {!isFinished && (
        <section className="bg-white rounded-2xl border border-slate-200/80 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`px-2.5 py-1 rounded-lg font-mono font-extrabold ${
                effectiveSpeed === 2
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-100 text-slate-800'
              }`}
            >
              Ritmo Atual: {effectiveSpeed}x
            </span>
            <span className="text-slate-600 font-medium">
              Casa ({homeClub.identity.sigla}):{' '}
              <strong className={homeAgreed2x ? 'text-emerald-700' : 'text-slate-500'}>
                {homeAgreed2x ? 'Aceitou 2x' : '1x'}
              </strong>{' '}
              · Visitante ({awayClub.identity.sigla}):{' '}
              <strong className={awayAgreed2x ? 'text-emerald-700' : 'text-slate-500'}>
                {awayAgreed2x ? 'Aceitou 2x' : '1x'}
              </strong>
            </span>
            {speedNotice && (
              <span className="text-amber-800 font-semibold">{speedNotice}</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Incoming request if opponent asked for 2x and user hasn't accepted yet */}
            {userPlays && oppAgreed2x && !userAgreed2x && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-300">
                <span className="font-bold text-amber-900">
                  {oppClub.identity.sigla} pediu 2x:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (userIsAway) setAwayAgreed2x(true);
                    else setHomeAgreed2x(true);
                    setSpeedNotice('Você aceitou! Velocidade 2x ativada para os dois.');
                  }}
                  className="px-2 py-0.5 rounded-md bg-emerald-600 text-white font-bold"
                >
                  Aceitar 2x
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (userIsAway) setHomeAgreed2x(false);
                    else setAwayAgreed2x(false);
                    setSpeedNotice('Você recusou o pedido de 2x. Partida segue em 1x.');
                  }}
                  className="px-2 py-0.5 rounded-md bg-rose-600 text-white font-bold"
                >
                  Recusar
                </button>
              </div>
            )}

            {/* Bot Auto-Eval toggle + Offline Simulator controls for opponent response */}
            {oppIsBot && (
              <label className="inline-flex items-center gap-1.5 text-slate-600 font-semibold cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={botAutoEval2x}
                  onChange={(e) => setBotAutoEval2x(e.target.checked)}
                  className="rounded border-slate-300 accent-emerald-600"
                />
                Bot avalia 2x
              </label>
            )}

            {userPlays && userAgreed2x && !oppAgreed2x && (
              <button
                type="button"
                onClick={() => {
                  setHomeAgreed2x(false);
                  setAwayAgreed2x(false);
                  setSpeedNotice(
                    `${oppClub.identity.sigla} recusou o pedido de 2x. Partida permanece em 1x.`
                  );
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold whitespace-nowrap"
              >
                <X className="w-3 h-3" />
                Simular Recusa ({oppClub.identity.sigla})
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                const nextOpp = !oppAgreed2x;
                if (userIsAway) setHomeAgreed2x(nextOpp);
                else setAwayAgreed2x(nextOpp);
                if (nextOpp) {
                  setSpeedNotice(
                    userAgreed2x
                      ? `Adversário (${oppClub.identity.sigla}) aceitou! Partida em 2x para ambos.`
                      : `Adversário (${oppClub.identity.sigla}) pediu 2x e aguarda sua confirmação (segue em 1x).`
                  );
                } else {
                  setSpeedNotice(
                    `Adversário (${oppClub.identity.sigla}) desmarcou o 2x. Partida voltou imediatamente para 1x.`
                  );
                }
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold whitespace-nowrap"
              title="Chave de teste offline para simular aceitar ou cancelar 2x pelo adversário"
            >
              {oppAgreed2x ? (
                <>
                  <X className="w-3 h-3 text-rose-600" />
                  Simular Adversário Desmarcar 2x
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  Simular Adversário Aceitar 2x
                </>
              )}
            </button>
          </div>
        </section>
      )}

      {/* Scoreboard */}
      <section className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5">
        <div className="grid grid-cols-3 items-center gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <ClubCrest identity={homeClub.identity} size={44} />
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-extrabold truncate">
                {homeClub.identity.shortName}
                {matchState.home.stats.redCards > 0 && (
                  <span className="ml-1.5 text-xs text-rose-400">
                    ({matchState.home.onPitchIds.filter(Boolean).length} em campo)
                  </span>
                )}
              </p>
              <p className="text-xs text-slate-400">
                Mandante · OVR {homeOvr} · {matchState.home.tactics.formation}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-center">
            <span className="text-xs font-mono font-bold text-emerald-400 tabular-nums">
              {isFinished
                ? 'ENCERRADO'
                : matchState.phase === 'PENALTY_SHOOTOUT'
                ? 'PÊNALTIS'
                : `${minuteDisplay}'`}
            </span>
            <div className="text-3xl sm:text-4xl font-extrabold font-display tracking-wider tabular-nums">
              {matchState.homeGoals} <span className="text-slate-500">x</span>{' '}
              {matchState.awayGoals}
            </div>
            {matchState.shootout.active && (
              <span className="text-xs font-mono font-bold text-amber-300 tabular-nums">
                Pênaltis: {matchState.shootout.homeScore} x {matchState.shootout.awayScore}
              </span>
            )}
            <span className="text-[11px] text-slate-300 mt-0.5">
              {phaseLabels[matchState.phase] || 'Ao Vivo'}
              {knockoutActive ? ' · Mata-Mata' : ''}
            </span>
          </div>

          <div className="flex items-center justify-end gap-3 min-w-0 text-right">
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-extrabold truncate">
                {awayClub.identity.shortName}
                {matchState.away.stats.redCards > 0 && (
                  <span className="ml-1.5 text-xs text-rose-400">
                    ({matchState.away.onPitchIds.filter(Boolean).length} em campo)
                  </span>
                )}
              </p>
              <p className="text-xs text-slate-400">
                Visitante · OVR {awayOvr} · {matchState.away.tactics.formation}
              </p>
            </div>
            <ClubCrest identity={awayClub.identity} size={44} />
          </div>
        </div>

        {/* Live Momentum Bar + Action Ticker */}
        <div className="mt-3 pt-2.5 border-t border-slate-800 space-y-2">
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-400">
            <span className="tabular-nums text-emerald-400">Pressão {homeClub.identity.sigla} {homeMomentumPct}%</span>
            <span className="text-slate-400">Termômetro da Partida</span>
            <span className="tabular-nums text-sky-400">{awayMomentumPct}% {awayClub.identity.sigla}</span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden flex">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${homeMomentumPct}%` }}
            />
            <div
              className="h-full bg-sky-500 transition-all duration-300"
              style={{ width: `${awayMomentumPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-slate-300 pt-0.5">
            <span className="truncate font-medium">{matchState.lastActionLabel}</span>
            <span className="font-mono text-[11px] text-slate-400 shrink-0 ml-3">
              Duração {activeDuration}m · {effectiveSpeed}x
            </span>
          </div>
        </div>
      </section>

      {/* Fulltime Post-Match Celebration, MVP & Payout Breakdown */}
      {isFinished && fulltimeSummary && (
        <section className="bg-white rounded-2xl border border-emerald-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div className="space-y-1.5 min-w-0">
            <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
              {fulltimeSummary.userWon
                ? 'Vitória Confirmada · Resumo da Partida'
                : fulltimeSummary.userDraw
                ? 'Empate Encerrado · Resumo da Partida'
                : 'Fim de Jogo · Análise Pós-Partida'}
            </p>
            {fulltimeSummary.mvp && (
              <p className="text-base font-extrabold text-slate-900">
                Craque da Partida: {fulltimeSummary.mvp.player.name} ({fulltimeSummary.mvp.clubShort})
                {fulltimeSummary.mvp.notes.length > 0
                  ? ` · ${fulltimeSummary.mvp.notes.join(' · ')}`
                  : ''}
              </p>
            )}
            <p className="text-xs text-slate-600">
              {liveMatchup ? `${liveMatchup.headline}. ` : ''}
              Finalizações no gol: {matchState.home.stats.shotsOnTarget} x{' '}
              {matchState.away.stats.shotsOnTarget} · Posse: {homePossPct}% x {awayPossPct}%.
            </p>
            {fulltimeSummary.payout && (
              <p className="text-xs font-bold text-emerald-800 tabular-nums">
                Recompensa: +{formatMoneyM(fulltimeSummary.payout.totalCashM)} em caixa · +
                {fulltimeSummary.payout.xpEarned} XP
                {fulltimeSummary.payout.nextWinStreak >= 2
                  ? ` · Sequência ${fulltimeSummary.payout.nextWinStreak}V`
                  : ''}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleCompleteAndSave}
            className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold whitespace-nowrap shrink-0 transition-colors"
          >
            Salvar Placar & Receber
          </button>
        </section>
      )}

      {/* Penalty Shootout Overlay Card when in Mata-Mata tie */}
      {matchState.shootout.active && (
        <section className="bg-[#0B1524] border border-amber-400/50 text-white rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                Decisão por Pênaltis · Mata-Mata
              </p>
              <h3 className="text-xl font-extrabold mt-0.5">
                {homeClub.identity.shortName} {matchState.shootout.homeScore} x{' '}
                {matchState.shootout.awayScore} {awayClub.identity.shortName}
              </h3>
            </div>
            {matchState.shootout.finished && matchState.shootout.winnerSide && (
              <span className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-extrabold text-xs">
                Classificado:{' '}
                {matchState.shootout.winnerSide === 'HOME'
                  ? homeClub.identity.shortName
                  : awayClub.identity.shortName}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-slate-800/70 rounded-xl p-3.5 space-y-2">
              <p className="text-xs font-bold text-slate-300">{homeClub.identity.shortName}</p>
              <div className="flex flex-wrap gap-2">
                {matchState.shootout.homeAttempts.map((a, i) => (
                  <span
                    key={i}
                    title={`${a.kickerName}: ${a.scored ? 'Gol' : a.saved ? 'Defendido' : 'Fora'}`}
                    className={`px-2 py-1 rounded text-[11px] font-mono font-bold ${
                      a.scored
                        ? 'bg-emerald-600 text-white'
                        : 'bg-rose-600 text-white'
                    }`}
                  >
                    {a.scored ? 'GOL' : 'X'} · {a.kickerName}
                  </span>
                ))}
              </div>
            </div>

            <div className="bg-slate-800/70 rounded-xl p-3.5 space-y-2">
              <p className="text-xs font-bold text-slate-300">{awayClub.identity.shortName}</p>
              <div className="flex flex-wrap gap-2">
                {matchState.shootout.awayAttempts.map((a, i) => (
                  <span
                    key={i}
                    title={`${a.kickerName}: ${a.scored ? 'Gol' : a.saved ? 'Defendido' : 'Fora'}`}
                    className={`px-2 py-1 rounded text-[11px] font-mono font-bold ${
                      a.scored
                        ? 'bg-emerald-600 text-white'
                        : 'bg-rose-600 text-white'
                    }`}
                  >
                    {a.scored ? 'GOL' : 'X'} · {a.kickerName}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Main Split: 3D Stadium Pitch (Left) + Pure Tactical Command Deck (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* 3D Stadium Pitch Container */}
        <div className="xl:col-span-7 space-y-4">
          <section className="relative bg-slate-900 rounded-2xl p-3 sm:p-4 overflow-hidden">
            {goalBanner && (
              <div className="absolute top-5 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-extrabold text-xs sm:text-sm shadow-xl max-w-[90%] text-center">
                {goalBanner}
              </div>
            )}

            {/* Dedicated Fluid 60 FPS 2D Futebol de Botão Canvas Mount */}
            <div
              ref={mount2DRef}
              className="w-full aspect-[5/3] max-h-[500px] rounded-xl overflow-hidden bg-emerald-950 border border-slate-800"
            />

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
              <span>
                Futebol de Botão 2D Contínuo: passes no companheiro, condução, desarmes e finalizações segundo atributos e tática.
              </span>
              <span>Clique em um botão para inspecionar</span>
            </div>

            {inspectedPlayer && (() => {
              const pers = getPlayerPersonality(inspectedPlayer.player);
              return (
                <div className="mt-3 p-3 rounded-xl bg-slate-950 border border-slate-700 text-white flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <p className="font-extrabold flex flex-wrap items-center gap-2">
                      <span>
                        {inspectedPlayer.player.name} ({inspectedPlayer.player.position}) ·{' '}
                        <span className="text-emerald-400">{inspectedPlayer.teamName}</span>
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-md text-[10px] font-extrabold text-slate-950"
                        style={{ backgroundColor: pers.accentColor }}
                      >
                        {pers.label}
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-300">{pers.summary}</p>
                    <p className="text-slate-400 font-mono text-[11px]">
                      OVR {inspectedPlayer.player.ovr} · Efetivo: FIN{' '}
                      {Math.round(effStat(inspectedPlayer.player, 'fin', inspectedPlayer.energy, 85))} · DRI{' '}
                      {Math.round(effStat(inspectedPlayer.player, 'dri', inspectedPlayer.energy, 85))} · PAS{' '}
                      {Math.round(effStat(inspectedPlayer.player, 'pas', inspectedPlayer.energy, 85))} · DEF{' '}
                      {Math.round(effStat(inspectedPlayer.player, 'def', inspectedPlayer.energy, 85))} · FIS{' '}
                      {Math.round(effStat(inspectedPlayer.player, 'fis', inspectedPlayer.energy, 85))}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 font-mono font-bold">
                    <span className="text-emerald-400">Energia {inspectedPlayer.energy}%</span>
                    {inspectedPlayer.yellows > 0 && (
                      <span className="text-amber-300">1 Amarelo</span>
                    )}
                  </div>
                </div>
              );
            })()}
          </section>

          {/* Real-Time Match Stats */}
          <section className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900 inline-flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-emerald-700" />
              Estatísticas em Tempo Real
            </h3>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between font-bold text-slate-700 tabular-nums">
                <span>{homePossPct}%</span>
                <span className="text-slate-400">Posse de Bola</span>
                <span>{awayPossPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden flex">
                <div className="bg-emerald-600 h-full" style={{ width: `${homePossPct}%` }} />
                <div className="bg-slate-800 h-full" style={{ width: `${awayPossPct}%` }} />
              </div>

              <div className="grid grid-cols-3 gap-y-2 pt-2 text-center font-mono tabular-nums">
                <span className="font-bold text-slate-900">
                  {matchState.home.stats.shots} ({matchState.home.stats.shotsOnTarget})
                </span>
                <span className="font-sans text-slate-500">Chutes (No Gol)</span>
                <span className="font-bold text-slate-900">
                  {matchState.away.stats.shots} ({matchState.away.stats.shotsOnTarget})
                </span>

                <span className="font-bold text-slate-900">{matchState.home.stats.saves}</span>
                <span className="font-sans text-slate-500">Defesas do Goleiro</span>
                <span className="font-bold text-slate-900">{matchState.away.stats.saves}</span>

                <span className="font-bold text-slate-900">
                  {matchState.home.stats.passesAttempted > 0
                    ? Math.round(
                        (matchState.home.stats.passesCompleted /
                          matchState.home.stats.passesAttempted) *
                          100
                      )
                    : 100}
                  %
                </span>
                <span className="font-sans text-slate-500">Precisão de Passes</span>
                <span className="font-bold text-slate-900">
                  {matchState.away.stats.passesAttempted > 0
                    ? Math.round(
                        (matchState.away.stats.passesCompleted /
                          matchState.away.stats.passesAttempted) *
                          100
                      )
                    : 100}
                  %
                </span>

                <span className="font-bold text-slate-900">
                  {matchState.home.stats.foulsCommitted}
                </span>
                <span className="font-sans text-slate-500">Faltas Cometidas</span>
                <span className="font-bold text-slate-900">
                  {matchState.away.stats.foulsCommitted}
                </span>

                <span className="font-bold text-slate-900">
                  {matchState.home.stats.offsides}
                </span>
                <span className="font-sans text-slate-500">Impedimentos</span>
                <span className="font-bold text-slate-900">
                  {matchState.away.stats.offsides}
                </span>

                <span className="font-bold text-slate-900">
                  {matchState.home.stats.yellowCards} / {matchState.home.stats.redCards}
                </span>
                <span className="font-sans text-slate-500">Amarelos / Vermelhos</span>
                <span className="font-bold text-slate-900">
                  {matchState.away.stats.yellowCards} / {matchState.away.stats.redCards}
                </span>
              </div>
            </div>
          </section>
        </div>

        {/* Right: Manager Tactical Deck + Opponent AI + Play-by-Play */}
        <div className="xl:col-span-5 space-y-4">
          {/* User Tactical Controls */}
          {userPlays ? (
            <section className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-slate-900 inline-flex items-center gap-1.5">
                  <Sliders className="w-4 h-4 text-emerald-700" />
                  Comando Tático ({userTeamState.club.identity.sigla})
                </h3>

                <div className="inline-flex p-1 bg-slate-100 rounded-xl">
                  {(
                    [
                      { id: 'TACTICS', label: 'Tática' },
                      { id: 'SET_PIECES', label: 'Bola Parada' },
                      { id: 'SUBS', label: `Trocas (${userTeamState.subsUsed}/5)` },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setPanelTab(t.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                        panelTab === t.id
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {assistantHint && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-extrabold text-amber-950">{assistantHint.title}</p>
                    <p className="text-amber-900 text-[11px]">{assistantHint.detail}</p>
                  </div>
                  <button
                    type="button"
                    onClick={assistantHint.onApply}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] whitespace-nowrap shrink-0"
                  >
                    {assistantHint.actionLabel}
                  </button>
                </div>
              )}

              {panelTab === 'TACTICS' && (
                <div className="space-y-3.5 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-500 mb-1">
                        Formação
                      </label>
                      <select
                        value={userTeamState.tactics.formation}
                        onChange={(e) =>
                          updateUserTactics({ formation: e.target.value as FormationId })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold text-slate-900 bg-white"
                      >
                        {getFormationsForTeamSize(
                          userTeamState.onPitchIds.length === 5 ? 5 : 11
                        ).map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-500 mb-1">
                        Estilo de Jogo
                      </label>
                      <select
                        value={userTeamState.tactics.playStyle}
                        onChange={(e) =>
                          updateUserTactics({ playStyle: e.target.value as PlayStyleId })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold text-slate-900 bg-white"
                      >
                        {PLAY_STYLES.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <p className="font-semibold text-slate-500 mb-1.5">Mentalidade</p>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          'RETRANCA',
                          'DEFENSIVO',
                          'EQUILIBRADO',
                          'OFENSIVO',
                          'ULTRAOFENSIVO',
                        ] as Mentality[]
                      ).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => updateUserTactics({ mentality: m })}
                          className={`px-2.5 py-1.5 rounded-lg font-bold transition-colors ${
                            userTeamState.tactics.mentality === m
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="font-semibold text-slate-500 mb-1.5">Pressão / Marcação</p>
                      <div className="grid grid-cols-3 gap-1">
                        {(['BAIXA', 'MEDIA', 'ALTA'] as PressureLevel[]).map((pr) => (
                          <button
                            key={pr}
                            type="button"
                            onClick={() => updateUserTactics({ pressure: pr })}
                            className={`py-1.5 rounded-lg font-bold ${
                              userTeamState.tactics.pressure === pr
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
                      <p className="font-semibold text-slate-500 mb-1.5">Linha Defensiva</p>
                      <div className="grid grid-cols-3 gap-1">
                        {(['RECUADA', 'EQUILIBRADA', 'ADIANTADA'] as DefensiveLine[]).map(
                          (dl) => (
                            <button
                              key={dl}
                              type="button"
                              onClick={() => updateUserTactics({ defensiveLine: dl })}
                              className={`py-1.5 rounded-lg font-bold text-[10px] ${
                                userTeamState.tactics.defensiveLine === dl
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {dl}
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <p className="font-semibold text-slate-500 mb-1.5">Passe</p>
                      <div className="grid grid-cols-3 gap-1">
                        {(['CURTO', 'MISTO', 'LONGO'] as PassingStyle[]).map((ps) => (
                          <button
                            key={ps}
                            type="button"
                            onClick={() => updateUserTactics({ passingStyle: ps })}
                            className={`py-1.5 rounded-lg font-bold ${
                              userTeamState.tactics.passingStyle === ps
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {ps}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="font-semibold text-slate-500 mb-1.5">Prioridade Ofensiva</p>
                      <select
                        value={userTeamState.tactics.attackFocus || 'BALANCED'}
                        onChange={(e) =>
                          updateUserTactics({ attackFocus: e.target.value as AttackFocus })
                        }
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 font-bold text-slate-900 bg-white"
                      >
                        <option value="BALANCED">Equilibrado</option>
                        <option value="LEFT">Ponta Esquerda</option>
                        <option value="RIGHT">Ponta Direita</option>
                        <option value="CENTER">Pelo Centro</option>
                        <option value="COUNTER">Contra-Ataque Direto</option>
                      </select>
                    </div>
                  </div>

                  {/* Live Anti-Opponent Controls */}
                  {(() => {
                    const livePlan: OpponentTacticalPlan = userTeamState.tactics.opponentPlan || {};
                    const oppOnPitch = oppTeamState.onPitchIds
                      .map((id) =>
                        id ? oppTeamState.club.players.find((p) => p.id === id) : undefined
                      )
                      .filter((p): p is Player => Boolean(p))
                      .filter((p) => p.position !== 'GOL')
                      .sort((a, b) => b.ovr - a.ovr)
                      .slice(0, 3);
                    const userOutfield = userTeamState.onPitchIds
                      .map((id) =>
                        id ? userTeamState.club.players.find((p) => p.id === id) : undefined
                      )
                      .filter((p): p is Player => Boolean(p))
                      .filter((p) => p.position !== 'GOL');

                    const updatePlan = (patch: Partial<OpponentTacticalPlan>) => {
                      updateUserTactics({
                        opponentPlan: {
                          ...livePlan,
                          ...patch,
                        },
                      });
                    };

                    const toggleLiveMark = (targetId: string, mode: 'FREE' | 'PRESS' | 'HARD') => {
                      const marks = [...(livePlan.manMarks || [])];
                      const hardSet = new Set(livePlan.hardTacklePlayerIds || []);
                      const existing = marks.find((m) => m.targetPlayerId === targetId);

                      if (mode === 'FREE') {
                        hardSet.delete(targetId);
                        updatePlan({
                          manMarks: marks.filter((m) => m.targetPlayerId !== targetId),
                          hardTacklePlayerIds: Array.from(hardSet),
                        });
                        return;
                      }

                      const fallbackMarker = [...userOutfield].sort(
                        (a, b) => b.stats.def + b.stats.fis - (a.stats.def + a.stats.fis)
                      )[0];
                      const markerId =
                        existing?.markerPlayerId ||
                        userOutfield.find((u) => !marks.some((m) => m.markerPlayerId === u.id))?.id ||
                        fallbackMarker?.id;

                      if (mode === 'HARD') hardSet.add(targetId);
                      else hardSet.delete(targetId);

                      let nextMarks = marks.filter((m) => m.targetPlayerId !== targetId);
                      if (markerId) {
                        nextMarks = nextMarks.filter((m) => m.markerPlayerId !== markerId);
                        nextMarks.push({
                          markerPlayerId: markerId,
                          targetPlayerId: targetId,
                          intensity: mode === 'HARD' ? 'HARD_TACKLE' : 'PRESS_ALL_GAME',
                        });
                      }
                      updatePlan({
                        manMarks: nextMarks,
                        hardTacklePlayerIds: Array.from(hardSet),
                      });
                    };

                    return (
                      <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3.5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-extrabold text-slate-900">
                            Plano vs {oppTeamState.club.identity.shortName} (Ao Vivo)
                          </p>
                          <span className="text-[11px] font-bold text-slate-500">
                            {oppTeamState.tactics.formation}
                          </span>
                        </div>

                        {oppOnPitch.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-[11px] font-semibold text-slate-500">
                              Principais Ameaças do Rival
                            </p>
                            {oppOnPitch.map((op) => {
                              const rule = livePlan.manMarks?.find(
                                (m) => m.targetPlayerId === op.id
                              );
                              const isHard =
                                rule?.intensity === 'HARD_TACKLE' ||
                                Boolean(livePlan.hardTacklePlayerIds?.includes(op.id));
                              const mode: 'FREE' | 'PRESS' | 'HARD' = isHard
                                ? 'HARD'
                                : rule
                                ? 'PRESS'
                                : 'FREE';
                              const markerName = rule
                                ? userOutfield.find((u) => u.id === rule.markerPlayerId)?.shortName
                                : null;
                              return (
                                <div
                                  key={op.id}
                                  className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-lg border border-slate-200/80 px-2.5 py-2"
                                >
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold text-slate-900 truncate">
                                      {op.shortName} ({op.position} · {op.ovr})
                                    </p>
                                    {markerName && (
                                      <p className="text-[10px] font-semibold text-emerald-700">
                                        Marcado por {markerName}
                                      </p>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => toggleLiveMark(op.id, 'FREE')}
                                      className={`px-2 py-1 rounded-md text-[10px] font-bold whitespace-nowrap ${
                                        mode === 'FREE'
                                          ? 'bg-slate-900 text-white'
                                          : 'bg-slate-100 text-slate-700'
                                      }`}
                                    >
                                      Livre
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => toggleLiveMark(op.id, 'PRESS')}
                                      className={`px-2 py-1 rounded-md text-[10px] font-bold whitespace-nowrap ${
                                        mode === 'PRESS'
                                          ? 'bg-emerald-600 text-white'
                                          : 'bg-slate-100 text-slate-700'
                                      }`}
                                    >
                                      Pressionar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => toggleLiveMark(op.id, 'HARD')}
                                      className={`px-2 py-1 rounded-md text-[10px] font-bold whitespace-nowrap ${
                                        mode === 'HARD'
                                          ? 'bg-rose-600 text-white'
                                          : 'bg-slate-100 text-slate-700'
                                      }`}
                                    >
                                      Entrada Forte
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label
                              htmlFor="live-lock-channel"
                              className="block text-[11px] font-semibold text-slate-500 mb-1"
                            >
                              Fechar Setor
                            </label>
                            <select
                              id="live-lock-channel"
                              value={livePlan.lockChannel || 'NONE'}
                              onChange={(e) =>
                                updatePlan({ lockChannel: e.target.value as ChannelLock })
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-900 bg-white"
                            >
                              <option value="NONE">Setores Livres</option>
                              <option value="LEFT">Fechar Esquerda</option>
                              <option value="CENTER">Fechar Centro</option>
                              <option value="RIGHT">Fechar Direita</option>
                            </select>
                          </div>

                          <div>
                            <label
                              htmlFor="live-shot-instruction"
                              className="block text-[11px] font-semibold text-slate-500 mb-1"
                            >
                              Finalização
                            </label>
                            <select
                              id="live-shot-instruction"
                              value={livePlan.shotInstruction || 'BALANCED'}
                              onChange={(e) =>
                                updatePlan({
                                  shotInstruction: e.target.value as ShotInstruction,
                                })
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-900 bg-white"
                            >
                              <option value="BALANCED">Equilibrado</option>
                              <option value="LONG_SHOTS">Chutar de Longe</option>
                              <option value="INSIDE_BOX">Entrar na Área</option>
                            </select>
                          </div>

                          <div>
                            <label
                              htmlFor="live-tackle-intensity"
                              className="block text-[11px] font-semibold text-slate-500 mb-1"
                            >
                              Pegada Coletiva
                            </label>
                            <select
                              id="live-tackle-intensity"
                              value={livePlan.tackleIntensity || 'NORMAL'}
                              onChange={(e) =>
                                updatePlan({
                                  tackleIntensity: e.target.value as TeamTackleIntensity,
                                })
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-900 bg-white"
                            >
                              <option value="CAUTIOUS">Cautelosa</option>
                              <option value="NORMAL">Normal</option>
                              <option value="HARD">Forte / Carrinhos</option>
                            </select>
                          </div>

                          <div className="flex items-end">
                            <button
                              type="button"
                              onClick={() => updatePlan({ offsideTrap: !livePlan.offsideTrap })}
                              className={`w-full py-1.5 px-2.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                                livePlan.offsideTrap
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-white border border-slate-200 text-slate-700'
                              }`}
                            >
                              Impedimento: {livePlan.offsideTrap ? 'Ativa' : 'Desligada'}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {(() => {
                    const readout = describeTeamTactics(userTeamState.tactics);
                    return (
                      <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1 text-[11px] text-slate-600 leading-relaxed">
                        <p>
                          <strong className="text-slate-800">{userTeamState.tactics.formation}:</strong>{' '}
                          {readout.formationSummary}
                        </p>
                        <p>
                          <strong className="text-slate-800">
                            {PLAY_STYLES.find((s) => s.id === userTeamState.tactics.playStyle)?.name}:
                          </strong>{' '}
                          {readout.playStyleSummary}
                        </p>
                      </div>
                    );
                  })()}
                </div>
              )}

              {panelTab === 'SET_PIECES' && (
                <div className="space-y-4 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-500 mb-1.5 inline-flex items-center gap-1">
                      <Target className="w-3.5 h-3.5 text-emerald-700" />
                      Cobrador Oficial (Faltas, Escanteios & Pênaltis)
                    </label>
                    <select
                      value={userTeamState.tactics.setPieceTakerId || ''}
                      onChange={(e) =>
                        updateUserTactics({ setPieceTakerId: e.target.value || undefined })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold text-slate-900 bg-white"
                    >
                      <option value="">Automático (Melhor FIN + PAS em campo)</option>
                      {userTeamState.onPitchIds
                        .map((id) =>
                          id ? userTeamState.club.players.find((p) => p.id === id) : undefined
                        )
                        .filter((p): p is Player => Boolean(p))
                        .filter((p) => p.position !== 'GOL')
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.shortName} ({p.position}) · FIN {p.stats.fin} · PAS {p.stats.pas}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <p className="font-semibold text-slate-500 mb-1.5 inline-flex items-center gap-1">
                      <Flag className="w-3.5 h-3.5 text-emerald-700" />
                      Estratégia em Escanteios & Faltas Laterais
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'NORMAL', label: 'Padrão' },
                          { id: 'AERIAL', label: 'Bola Aérea' },
                          { id: 'SHORT', label: 'Passe Curto' },
                        ] as { id: SetPieceMode; label: string }[]
                      ).map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => updateUserTactics({ setPieceMode: mode.id })}
                          className={`py-2 rounded-xl font-bold ${
                            (userTeamState.tactics.setPieceMode || 'NORMAL') === mode.id
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {mode.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {panelTab === 'SUBS' && (
                <div className="space-y-3 text-xs">
                  <p className="text-slate-500">
                    {selectedSubOutIdx === null
                      ? 'Toque em um jogador em campo que deseja substituir (fique atento a fadiga e amarelos).'
                      : 'Agora toque no jogador do banco para entrar em campo:'}
                  </p>

                  {selectedSubOutIdx === null ? (
                    <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                      {userTeamState.onPitchIds.map((pid, idx) => {
                        if (!pid) {
                          return (
                            <div
                              key={`empty-${idx}`}
                              className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-bold"
                            >
                              Posição {idx + 1} · Jogador Expulso
                            </div>
                          );
                        }
                        const p = userTeamState.club.players.find((pl) => pl.id === pid);
                        if (!p) return null;
                        const en = Math.round(userTeamState.liveEnergy[pid] ?? 85);
                        const ylw = userTeamState.yellowCards[pid] ?? 0;
                        const inj = userTeamState.injuredIds[pid];
                        return (
                          <button
                            key={pid}
                            type="button"
                            disabled={userTeamState.subsUsed >= 5}
                            onClick={() => setSelectedSubOutIdx(idx)}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-left disabled:opacity-50"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono font-bold text-slate-500 w-7">
                                {p.position}
                              </span>
                              <span className="font-bold text-slate-900 truncate">
                                {p.shortName}
                              </span>
                              {ylw > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-300 text-slate-950 text-[10px] font-extrabold">
                                  CA
                                </span>
                              )}
                              {inj && (
                                <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                              )}
                            </div>
                            <span
                              className={`font-mono font-bold ${
                                en > 65
                                  ? 'text-emerald-700'
                                  : en > 42
                                  ? 'text-amber-600'
                                  : 'text-rose-600'
                              }`}
                            >
                              {en}%
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => setSelectedSubOutIdx(null)}
                        className="text-emerald-700 font-bold hover:underline"
                      >
                        ← Cancelar seleção
                      </button>
                      <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                        {(() => {
                          const targetSlot =
                            FORMATIONS[userTeamState.tactics.formation]?.[selectedSubOutIdx];
                          const benchPlayers = userTeamState.benchIds
                            .map((bid) => userTeamState.club.players.find((pl) => pl.id === bid))
                            .filter((bp): bp is Player => Boolean(bp));
                          const eligibleBench = benchPlayers.filter((bp) =>
                            targetSlot
                              ? canPlayerPlaySlot(bp, targetSlot, selectedSubOutIdx)
                              : selectedSubOutIdx === 0
                              ? bp.position === 'GOL'
                              : bp.position !== 'GOL'
                          );
                          const incompatibleBench = benchPlayers.filter(
                            (bp) => !eligibleBench.includes(bp)
                          );

                          if (benchPlayers.length === 0) {
                            return (
                              <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                                Nenhum reserva disponível no banco.
                              </p>
                            );
                          }

                          return (
                            <>
                              {eligibleBench.length === 0 && (
                                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                                  Nenhum reserva compatível com a vaga{' '}
                                  <strong>{targetSlot?.label ?? 'selecionada'}</strong> disponível no banco.
                                </p>
                              )}
                              {eligibleBench.map((bp) => {
                                const playable = getPlayerPlayablePositions(bp);
                                return (
                                  <button
                                    key={bp.id}
                                    type="button"
                                    onClick={() => handleUserSub(bp.id)}
                                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50 text-left"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="font-mono font-extrabold text-emerald-800">
                                        {bp.ovr}
                                      </span>
                                      <span className="font-bold text-slate-500">{bp.position}</span>
                                      <span className="font-bold text-slate-900 truncate">
                                        {bp.name}
                                      </span>
                                      {playable.length > 1 && (
                                        <span className="text-[10px] font-semibold text-emerald-700 shrink-0">
                                          ({playable.slice(1).join('/')})
                                        </span>
                                      )}
                                    </div>
                                    <ArrowLeftRight className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                                  </button>
                                );
                              })}
                              {incompatibleBench.map((bp) => (
                                <div
                                  key={bp.id}
                                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 opacity-55 text-left"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="font-mono font-bold text-slate-500">
                                      {bp.ovr}
                                    </span>
                                    <span className="font-bold text-slate-400">{bp.position}</span>
                                    <span className="font-semibold text-slate-600 truncate">
                                      {bp.name}
                                    </span>
                                  </div>
                                  <span className="text-[10px] font-bold text-rose-600 shrink-0">
                                    {bp.position === 'ZAG'
                                      ? 'Só ZAG'
                                      : bp.position === 'GOL'
                                      ? 'Só GOL'
                                      : `Não faz ${targetSlot?.label ?? 'vaga'}`}
                                  </span>
                                </div>
                              ))}
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          ) : null}

          {/* Opponent AI Manager Live Readout */}
          <section className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-extrabold text-slate-900 inline-flex items-center gap-1.5">
                <Cpu className="w-4 h-4 text-slate-600" />
                Leitura Tática do Adversário ({oppTeamState.club.identity.sigla})
              </h4>
              <span className="text-[11px] font-mono text-slate-500">
                Trocas: {oppTeamState.subsUsed}/5
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {oppTeamState.tactics.formation} ·{' '}
              {PLAY_STYLES.find((s) => s.id === oppTeamState.tactics.playStyle)?.name ||
                oppTeamState.tactics.playStyle}{' '}
              · {oppTeamState.tactics.mentality} · Pressão {oppTeamState.tactics.pressure} · Linha{' '}
              {oppTeamState.tactics.defensiveLine} · Passe {oppTeamState.tactics.passingStyle} ·{' '}
              {describeTeamTactics(oppTeamState.tactics).focusLabel}
            </p>
            {oppTeamState.lastAiDecision && (
              <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                {oppTeamState.lastAiDecision}
              </p>
            )}
          </section>

          {/* Live Match Log */}
          <section className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900 inline-flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-emerald-700" />
              Narração Lance a Lance
            </h3>
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {matchState.events.map((ev, idx) => {
                const styleClass =
                  ev.type === 'GOAL'
                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-950 font-bold'
                    : ev.type === 'RED' || ev.type === 'INJURY'
                    ? 'bg-rose-50 border border-rose-200 text-rose-900 font-semibold'
                    : ev.type === 'YELLOW' ||
                      ev.type === 'PENALTY' ||
                      ev.type === 'SHOOTOUT' ||
                      ev.type === 'OFFSIDE' ||
                      ev.type === 'FOUL'
                    ? 'bg-amber-50 border border-amber-200 text-amber-950 font-semibold'
                    : ev.type === 'CROSS' || ev.type === 'THROWIN'
                    ? 'bg-sky-50 border border-sky-200 text-sky-950 font-medium'
                    : 'bg-slate-50 text-slate-700';
                return (
                  <div
                    key={idx}
                    className={`flex items-start gap-2.5 text-xs p-2.5 rounded-xl ${styleClass}`}
                  >
                    <span className="font-mono font-bold text-slate-500 w-8 shrink-0 tabular-nums">
                      {ev.minute}'
                    </span>
                    <span>{ev.description}</span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
