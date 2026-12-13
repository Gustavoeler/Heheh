import React from 'react';
import { Clock, FastForward, SkipForward } from 'lucide-react';
import { AdminSettings, Club, MainTab, Room } from '../types/game';
import { getLibertadoresBonuses, getSortedStandings } from '../utils/engine';
import { getGoalDiff } from '../utils/formatters';
import { ClubCrest } from './ClubCrest';

interface TableViewProps {
  room: Room;
  userClub: Club;
  adminSettings: AdminSettings;
  onAdvanceRound: () => void;
  onSimulateToEnd: () => void;
  onNavigateTab: (tab: MainTab) => void;
}

export const TableView: React.FC<TableViewProps> = ({
  room,
  userClub,
  adminSettings,
  onAdvanceRound,
  onSimulateToEnd,
  onNavigateTab,
}) => {
  const standings = getSortedStandings(room.clubs);
  const bonuses = getLibertadoresBonuses(adminSettings);

  const topScorers = room.clubs
    .flatMap((c) =>
      c.players.map((p) => ({
        player: p,
        clubShort: c.identity.shortName,
        identity: c.identity,
      }))
    )
    .filter((item) => item.player.goalsScored > 0)
    .sort((a, b) => b.player.goalsScored - a.player.goalsScored)
    .slice(0, 8);

  return (
    <div className="space-y-5">
      {/* Header Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-emerald-700">
            {room.name} · G-4 avança para a Libertadores
          </p>
          <h2 className="text-2xl font-extrabold text-slate-900">Classificação & Artilharia</h2>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
          <button
            type="button"
            className="px-4 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 text-white whitespace-nowrap"
          >
            Classificação
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('JOGOS')}
            className="px-4 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:text-slate-900 whitespace-nowrap"
          >
            Jogos (R{room.currentRound})
          </button>
        </div>
      </div>

      {/* Round Controls */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <Clock className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            Rodada atual <strong className="text-slate-900">{room.currentRound}/{room.totalRounds}</strong> · Critérios: Pontos, Vitórias, Saldo de Gols, Gols Pró.
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={room.status === 'FINISHED'}
            onClick={onAdvanceRound}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap ${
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
            onClick={onSimulateToEnd}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap ${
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

      {/* Standings Card */}
      <section className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
        <div className="bg-gradient-to-r from-[#065F46] to-[#047857] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold">
              Classificação · {room.name}
            </h3>
            <p className="text-xs text-emerald-100 mt-0.5">
              1º (+{bonuses[0]}M), 2º (+{bonuses[1]}M), 3º (+{bonuses[2]}M) e 4º (+{bonuses[3]}M) avançam para a Libertadores
            </p>
          </div>
          <span className="px-3 py-1.5 rounded-lg bg-white/15 text-xs font-bold tabular-nums whitespace-nowrap">
            Rodada {room.currentRound}/{room.totalRounds}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <th className="py-3 pl-4 pr-2 w-12 text-center">#</th>
                <th className="py-3 px-2">Clube</th>
                <th className="py-3 px-2 text-center">P</th>
                <th className="py-3 px-2 text-center">J</th>
                <th className="py-3 px-2 text-center">V</th>
                <th className="py-3 px-2 hidden sm:table-cell text-center">E</th>
                <th className="py-3 px-2 hidden sm:table-cell text-center">D</th>
                <th className="py-3 px-2 hidden md:table-cell text-center">GP</th>
                <th className="py-3 pl-2 pr-4 text-center">SG</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {standings.map((club, index) => {
                const rank = index + 1;
                const isUser = club.id === userClub.id;
                const rankBadgeClass =
                  rank === 1
                    ? 'bg-amber-400 text-slate-950'
                    : rank <= 4
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600';

                return (
                  <tr
                    key={club.id}
                    className={isUser ? 'bg-emerald-50/70 font-semibold' : 'hover:bg-slate-50/70'}
                  >
                    <td className="py-3 pl-4 pr-2 text-center">
                      <span
                        className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-extrabold tabular-nums ${rankBadgeClass}`}
                      >
                        {rank}
                      </span>
                    </td>
                    <td className="py-3 px-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <ClubCrest identity={club.identity} size={30} />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">
                            {club.identity.shortName}
                            {isUser ? ' · Você' : ''}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {club.identity.sigla}
                            {club.form.length > 0 ? ` · ${club.form.slice(-3).join(' ')}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-2 text-center font-extrabold text-slate-900 font-mono tabular-nums">
                      {club.points}
                    </td>
                    <td className="py-3 px-2 text-center text-slate-600 font-mono tabular-nums">
                      {club.played}
                    </td>
                    <td className="py-3 px-2 text-center text-slate-600 font-mono tabular-nums">
                      {club.wins}
                    </td>
                    <td className="py-3 px-2 hidden sm:table-cell text-center text-slate-600 font-mono tabular-nums">
                      {club.draws}
                    </td>
                    <td className="py-3 px-2 hidden sm:table-cell text-center text-slate-600 font-mono tabular-nums">
                      {club.losses}
                    </td>
                    <td className="py-3 px-2 hidden md:table-cell text-center text-slate-600 font-mono tabular-nums">
                      {club.goalsFor}
                    </td>
                    <td className="py-3 pl-2 pr-4 text-center font-bold font-mono tabular-nums text-slate-700">
                      {getGoalDiff(club.goalsFor, club.goalsAgainst)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 text-xs text-slate-600">
          <p className="font-semibold">
            1º ao 4º lugar: Classificação para a Copa Libertadores + Bônus em Caixa
          </p>
          <p className="text-slate-500 mt-0.5 tabular-nums">
            1º +{bonuses[0]}M · 2º +{bonuses[1]}M · 3º +{bonuses[2]}M · 4º +{bonuses[3]}M
          </p>
        </div>
      </section>

      {/* Top Scorers */}
      {topScorers.length > 0 && (
        <section className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3">
          <h3 className="text-lg font-extrabold text-slate-900">Artilharia da Sala</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {topScorers.map((item, idx) => (
              <div
                key={item.player.id}
                className="flex items-center justify-between p-3 rounded-xl border border-slate-200/70 bg-slate-50/50"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono text-xs font-bold text-slate-400">
                    {idx + 1}.
                  </span>
                  <ClubCrest identity={item.identity} size={24} />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">
                      {item.player.shortName}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">{item.clubShort}</p>
                  </div>
                </div>
                <span className="font-mono text-sm font-extrabold text-emerald-700 tabular-nums">
                  {item.player.goalsScored} gols
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
