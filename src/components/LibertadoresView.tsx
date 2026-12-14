import React from 'react';
import { ArrowLeft, CheckCircle2, Crown, Play, Trophy } from 'lucide-react';
import { LibertadoresMatch, LibertadoresState } from '../types/game';
import { getGoalDiff } from '../utils/formatters';
import { ClubCrest } from './ClubCrest';

interface LibertadoresViewProps {
  libertadores: LibertadoresState;
  userQualified?: boolean;
  isMainLayout?: boolean;
  onGenerateFromRooms: () => void;
  onSimulateGroups: () => void;
  onAdvanceKnockout: () => void;
  onPlayKnockoutMatch?: (match: LibertadoresMatch) => void;
  onBack: () => void;
}

export const LibertadoresView: React.FC<LibertadoresViewProps> = ({
  libertadores,
  userQualified = false,
  isMainLayout = false,
  onGenerateFromRooms,
  onSimulateGroups,
  onAdvanceKnockout,
  onPlayKnockoutMatch,
  onBack,
}) => {
  const stageLabels: Record<string, string> = {
    WAITING_QUALIFIERS: 'Aguardando Classificados',
    GROUPS: 'Fase de Grupos (6 Grupos)',
    PLAYOFF_16: 'Oitavas de Final',
    QUARTAS: 'Quartas de Final',
    SEMI: 'Semifinal',
    FINAL: 'Grande Final',
    FINISHED: 'Campeão Definido',
  };

  const activeKnockouts = libertadores.knockoutMatches.filter(
    (m) => m.stage === libertadores.phase
  );
  const allCurrentKnockoutsPlayed =
    activeKnockouts.length > 0 && activeKnockouts.every((m) => m.played);

  const userGroupMatches = libertadores.groupMatches.filter((m) => m.isUserMatch);

  return (
    <div className="space-y-5 pb-8">
      <div>
        <p className="text-xs font-semibold text-amber-700">
          6 Grupos de 4 Clubes (24 Classificados das 6 Salas) · 1º e 2º avançam ao Mata-Mata
        </p>
        <div className="flex flex-wrap items-center justify-between gap-3 mt-1">
          <h2 className="text-2xl font-extrabold text-slate-900 inline-flex items-center gap-2">
            <Trophy className="w-6 h-6 text-amber-500" />
            Copa Libertadores
          </h2>
          {!isMainLayout && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar
            </button>
          )}
        </div>
      </div>

      {userQualified && (
        <div className="rounded-2xl bg-gradient-to-r from-[#064E3B] to-[#047857] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-amber-300 shrink-0" />
            <div>
              <p className="text-sm font-extrabold">
                Seu clube avançou no G-4 e está na Copa Libertadores!
              </p>
              <p className="text-xs text-emerald-100">
                Dispute os jogos do seu grupo e avance até a Grande Final.
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-extrabold">
            Classificado G-4
          </span>
        </div>
      )}

      {/* Control Strip */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm font-bold text-slate-800">
          Fase atual:{' '}
          <span className="text-emerald-700">
            {stageLabels[libertadores.phase] || libertadores.phase}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {!libertadores.active && (
            <button
              type="button"
              onClick={onGenerateFromRooms}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
            >
              <Play className="w-4 h-4" />
              Classificar G-4 das 6 Salas
            </button>
          )}
          {libertadores.active && libertadores.phase === 'GROUPS' && (
            <button
              type="button"
              onClick={onSimulateGroups}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
            >
              <Play className="w-4 h-4" />
              Simular Restante dos Grupos & Ir ao Mata-Mata
            </button>
          )}
          {libertadores.active &&
            ['PLAYOFF_16', 'QUARTAS', 'SEMI', 'FINAL'].includes(libertadores.phase) && (
              <button
                type="button"
                onClick={onAdvanceKnockout}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-extrabold"
              >
                <Play className="w-4 h-4" />
                {libertadores.phase === 'FINAL' && allCurrentKnockoutsPlayed
                  ? 'Confirmar Campeão da Libertadores'
                  : allCurrentKnockoutsPlayed
                  ? `Avançar para Próxima Fase`
                  : `Simular ${stageLabels[libertadores.phase]}`}
              </button>
            )}
          {libertadores.phase === 'FINISHED' && (
            <button
              type="button"
              onClick={onGenerateFromRooms}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold"
            >
              Reiniciar Libertadores das 6 Salas
            </button>
          )}
        </div>
      </section>

      {/* Champion Banner */}
      {libertadores.champion && (
        <section className="rounded-2xl bg-gradient-to-r from-[#064E3B] via-[#047857] to-[#0F172A] text-white p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <ClubCrest identity={libertadores.champion.identity} size={64} />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-300 inline-flex items-center gap-1.5">
                <Crown className="w-4 h-4" /> Campeão da Copa Libertadores
              </p>
              <h3 className="text-2xl font-extrabold mt-0.5">
                {libertadores.champion.clubName}
              </h3>
              <p className="text-xs text-emerald-200 mt-0.5">
                Classificado pela Sala {libertadores.champion.roomOrigin}
              </p>
            </div>
          </div>
          <Trophy className="w-12 h-12 text-amber-300 shrink-0" />
        </section>
      )}

      {/* User Group Stage Matches (playable live in 2.5D!) */}
      {libertadores.phase === 'GROUPS' && userGroupMatches.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-lg font-extrabold text-slate-900">
            Seus Jogos na Fase de Grupos
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {userGroupMatches.map((m) => (
              <div
                key={m.id}
                className={`bg-white rounded-2xl border p-4 space-y-3 ${
                  !m.played
                    ? 'border-emerald-400 ring-1 ring-emerald-400/40'
                    : 'border-slate-200/80'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
                  <span>{m.groupName || 'Fase de Grupos'}</span>
                  <span className={m.played ? 'text-slate-500' : 'text-emerald-700'}>
                    {m.played ? 'ENCERRADO' : 'AO VIVO'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <ClubCrest identity={m.homeIdentity} size={28} />
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {m.homeName}
                    </span>
                  </div>

                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 font-mono text-xs font-extrabold text-slate-900 tabular-nums shrink-0">
                    {m.played ? `${m.homeGoals} x ${m.awayGoals}` : 'VS'}
                  </span>

                  <div className="flex items-center justify-end gap-2 min-w-0 flex-1 text-right">
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {m.awayName}
                    </span>
                    <ClubCrest identity={m.awayIdentity} size={28} />
                  </div>
                </div>

                {!m.played && onPlayKnockoutMatch && (
                  <button
                    type="button"
                    onClick={() => onPlayKnockoutMatch(m)}
                    className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Jogar Grupo Ao Vivo (2.5D)
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Knockout Matches (if in knockout or finished) */}
      {libertadores.knockoutMatches.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-lg font-extrabold text-slate-900">
            Mata-Mata · {stageLabels[libertadores.phase] || 'Confrontos'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {(activeKnockouts.length > 0
              ? activeKnockouts
              : libertadores.knockoutMatches.slice(-7)
            ).map((m) => (
              <div
                key={m.id}
                className={`bg-white rounded-2xl border p-4 space-y-3 ${
                  m.isUserMatch && !m.played
                    ? 'border-emerald-400 ring-1 ring-emerald-400/40'
                    : 'border-slate-200/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <ClubCrest identity={m.homeIdentity} size={28} />
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {m.homeName}
                    </span>
                  </div>

                  <div className="flex flex-col items-center shrink-0">
                    <span className="px-3 py-1 rounded-lg bg-slate-100 font-mono text-xs font-extrabold text-slate-900 tabular-nums">
                      {m.played ? `${m.homeGoals} x ${m.awayGoals}` : m.stage}
                    </span>
                    {m.played &&
                      m.penaltyHomeGoals != null &&
                      m.penaltyAwayGoals != null && (
                        <span className="text-[10px] font-mono font-bold text-amber-700 mt-1 tabular-nums">
                          Pên: {m.penaltyHomeGoals} x {m.penaltyAwayGoals}
                        </span>
                      )}
                  </div>

                  <div className="flex items-center justify-end gap-2 min-w-0 flex-1 text-right">
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {m.awayName}
                    </span>
                    <ClubCrest identity={m.awayIdentity} size={28} />
                  </div>
                </div>

                {!m.played && onPlayKnockoutMatch && (
                  <button
                    type="button"
                    onClick={() => onPlayKnockoutMatch(m)}
                    className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    {m.isUserMatch
                      ? 'Jogar Mata-Mata Ao Vivo (2.5D)'
                      : 'Assistir Confronto 2.5D'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 6 Groups Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {libertadores.groups.map((grp) => (
          <section
            key={grp.name}
            className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs"
          >
            <div className="bg-[#0B1524] text-white px-4 py-3 flex items-center justify-between">
              <h4 className="text-sm font-extrabold">{grp.name}</h4>
              <span className="text-xs font-bold text-emerald-400">1º e 2º avançam</span>
            </div>

            <div className="divide-y divide-slate-100">
              {grp.entries.map((entry, idx) => {
                const qualifies = idx < 2;
                return (
                  <div
                    key={entry.clubId}
                    className={`px-4 py-3 flex items-center justify-between gap-3 ${
                      entry.isUser ? 'bg-emerald-50/70' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-extrabold tabular-nums shrink-0 ${
                          qualifies
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <ClubCrest identity={entry.identity} size={26} />
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-900 truncate">
                          {entry.shortName}
                          {entry.isUser ? ' · Você' : ''}
                        </p>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                        S{entry.roomOrigin}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 font-mono text-xs tabular-nums shrink-0">
                      <span className="font-extrabold text-slate-900">{entry.points}</span>
                      <span className="text-slate-400">
                        ({getGoalDiff(entry.goalsFor, entry.goalsAgainst)})
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
