import React from 'react';
import {
  Calendar,
  Flame,
  Gavel,
  MessageCircle,
  Pencil,
  Play,
  Store,
  Trophy,
  Users,
} from 'lucide-react';
import {
  AdminSettings,
  Club,
  MainTab,
  MatchFixture,
  Room,
  SubView,
} from '../types/game';
import { calcClubOvr, getSortedStandings, isMarketOpenForRoom } from '../utils/engine';
import { formatMoneyM, formatTimerSeconds } from '../utils/formatters';
import { ClubCrest } from './ClubCrest';

interface HomeViewProps {
  room: Room;
  userClub: Club;
  nextFixture: MatchFixture | undefined;
  countdownSeconds: number;
  adminSettings: AdminSettings;
  onNavigateTab: (tab: MainTab) => void;
  onOpenSubView: (view: SubView) => void;
  onPlayMatch: (fixture: MatchFixture) => void;
  onTriggerPrizeCelebration: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  room,
  userClub,
  nextFixture,
  countdownSeconds,
  adminSettings,
  onNavigateTab,
  onOpenSubView,
  onPlayMatch,
  onTriggerPrizeCelebration,
}) => {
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
                {room.scheduleMode === 'TRAINING_3MIN'
                  ? `Intervalo de 3 min (${formatTimerSeconds(countdownSeconds)})`
                  : `Horários ${room.fixedTimes.join(', ')}`}
              </p>
              {room.auction.isOpen && !room.auction.finalized && (
                <button
                  type="button"
                  onClick={() => onOpenSubView('LEILAO')}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
                >
                  <Gavel className="w-3.5 h-3.5" />
                  Leilão · Montar Elenco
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
                    <span className="text-xs text-emerald-200">Mandante</span>
                  </div>

                  <div className="flex flex-col items-center justify-center">
                    <span className="text-2xl sm:text-3xl font-extrabold font-display tracking-wider">
                      VS
                    </span>
                    <span className="text-xs font-semibold text-emerald-200 mt-1">
                      {nextFixture.status === 'FINISHED'
                        ? `${nextFixture.homeGoals} x ${nextFixture.awayGoals}`
                        : 'Ao Vivo'}
                    </span>
                  </div>

                  <div className="flex flex-col items-center">
                    <ClubCrest identity={awayClub.identity} size={52} />
                    <span className="mt-2 font-bold text-sm tracking-wide uppercase truncate max-w-full">
                      {awayClub.identity.shortName}
                    </span>
                    <span className="text-xs text-emerald-200">Visitante</span>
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

          <div className="mt-4">
            {nextFixture && nextFixture.status !== 'FINISHED' ? (
              <button
                type="button"
                onClick={() => onPlayMatch(nextFixture)}
                className="w-full py-3.5 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                Assistir / Jogar Partida ao Vivo (Futebol de Botão)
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
          </div>
        </section>

        {/* Club Summary Card */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 flex flex-col justify-between shadow-xs">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <ClubCrest identity={userClub.identity} size={46} />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-emerald-700 truncate">
                    {room.name}
                    {room.inviteCode ? ` · Código ${room.inviteCode}` : ' · Campo 11v11'}
                  </p>
                  <h3 className="text-lg font-extrabold text-slate-900 truncate">
                    {userClub.identity.fullName}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {userClub.identity.shortName} · {userClub.identity.sigla}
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

            <div className="grid grid-cols-2 gap-3 mt-5">
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-3.5 text-center">
                <p className="text-xs font-medium text-slate-600">Posição</p>
                <p className="text-2xl font-extrabold text-emerald-700 font-display tabular-nums mt-0.5">
                  {userPos}°
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5 text-center">
                <p className="text-xs font-medium text-slate-600">Força OVR</p>
                <p className="text-2xl font-extrabold text-slate-900 font-display tabular-nums mt-0.5">
                  {userOvr}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-3.5 text-center">
                <p className="text-xs font-medium text-slate-600">Moral</p>
                <p className="text-2xl font-extrabold text-emerald-700 font-display tabular-nums mt-0.5">
                  {userClub.morale}%
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-3.5 text-center">
                <p className="text-xs font-medium text-slate-600">Caixa</p>
                <p className="text-2xl font-extrabold text-emerald-700 font-mono tabular-nums mt-0.5">
                  {formatMoneyM(userClub.budgetM)}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>
              Últimos Resultados:{' '}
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
            <p className="text-xs text-slate-500 mt-0.5">10 estilos e olheiros</p>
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
