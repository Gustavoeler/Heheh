import React, { useState } from 'react';
import { ArrowLeft, Check, Shuffle } from 'lucide-react';
import {
  ClubIdentity,
  KitPattern,
  ShieldIcon,
  ShieldShape,
} from '../types/game';
import { validateCleanName } from '../utils/profanityFilter';
import { ClubCrest, KitPreview } from './ClubCrest';

interface CrestKitStudioViewProps {
  identity: ClubIdentity;
  onSave: (updated: ClubIdentity) => void;
  onBack: () => void;
}

const SHAPES: { id: ShieldShape; label: string }[] = [
  { id: 'classic', label: 'Clássico' },
  { id: 'crest', label: 'Brasão' },
  { id: 'diamond', label: 'Losango' },
  { id: 'round', label: 'Circular' },
  { id: 'crown_shield', label: 'Coroado' },
];

const ICONS: { id: ShieldIcon; label: string }[] = [
  { id: 'crown', label: 'Coroa' },
  { id: 'star', label: 'Estrela' },
  { id: 'bolt', label: 'Raio' },
  { id: 'trophy', label: 'Taça' },
  { id: 'ball', label: 'Bola' },
  { id: 'stripes', label: 'Listras' },
  { id: 'shield_cross', label: 'Cruz' },
];

const PATTERNS: { id: KitPattern; label: string }[] = [
  { id: 'solid', label: 'Liso' },
  { id: 'diagonal', label: 'Faixa Diagonal' },
  { id: 'vertical_stripes', label: 'Listras Verticais' },
  { id: 'hoops', label: 'Faixas Horizontais' },
  { id: 'shoulders', label: 'Ombros' },
];

const PALETTE = [
  '#059669',
  '#0F172A',
  '#DC2626',
  '#1D4ED8',
  '#D97706',
  '#7C3AED',
  '#0D9488',
  '#E11D48',
  '#FACC15',
  '#FFFFFF',
];

export const CrestKitStudioView: React.FC<CrestKitStudioViewProps> = ({
  identity,
  onSave,
  onBack,
}) => {
  const [draft, setDraft] = useState<ClubIdentity>(() => ({
    ...identity,
    crest: { ...identity.crest },
    homeKit: { ...identity.homeKit },
    awayKit: { ...identity.awayKit },
  }));
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState(false);

  const randomize = () => {
    const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
    const c1 = pick(PALETTE.slice(0, 8));
    const c2 = pick(['#0F172A', '#1E293B', '#FFFFFF', '#FACC15']);
    const acc = pick(['#FACC15', '#FFFFFF', '#10B981', '#F97316']);
    setDraft((prev) => ({
      ...prev,
      crest: {
        shape: pick(SHAPES).id,
        icon: pick(ICONS).id,
        primaryColor: c1,
        secondaryColor: c2,
        accentColor: acc,
      },
      homeKit: {
        shirtPrimary: c1,
        shirtSecondary: c2,
        shortsColor: c2 === '#FFFFFF' ? '#0F172A' : c2,
        pattern: pick(PATTERNS).id,
      },
      awayKit: {
        shirtPrimary: '#FFFFFF',
        shirtSecondary: c1,
        shortsColor: c1,
        pattern: pick(PATTERNS).id,
      },
    }));
  };

  const handleSave = () => {
    const checkFull = validateCleanName(draft.fullName, 'Nome do Time');
    if (!checkFull.valid) {
      setError(checkFull.reason || 'Nome inválido.');
      return;
    }
    const checkShort = validateCleanName(draft.shortName, 'Nome na Tabela');
    if (!checkShort.valid) {
      setError(checkShort.reason || 'Nome inválido.');
      return;
    }
    const cleanSigla = draft.sigla.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 3) || 'CLB';
    setError(null);
    onSave({
      ...draft,
      fullName: draft.fullName.trim(),
      shortName: draft.shortName.trim().toUpperCase().slice(0, 14),
      sigla: cleanSigla.padEnd(3, cleanSigla[0] || 'C'),
    });
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 1800);
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center justify-between gap-4">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar
        </button>
        <button
          onClick={handleSave}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Check className="w-4 h-4" />
          {savedMsg ? 'Salvo!' : 'Salvar Identidade'}
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700 font-medium">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Live Preview Card */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-6 flex flex-col items-center text-center shadow-xs">
          <div className="w-32 h-32 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 flex items-center justify-center mb-4">
            <ClubCrest identity={draft} size={92} />
          </div>

          <p className="text-xs font-semibold tracking-wider text-emerald-700 uppercase">
            Prévia ao Vivo · Escudo Oficial
          </p>
          <h2 className="text-2xl font-bold text-slate-900 mt-1 text-balance">
            {draft.fullName || 'Seu Clube'}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {draft.shortName || 'CLUBE'} · {draft.sigla || 'CLB'}
          </p>

          <div className="w-full mt-4 px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between text-sm">
            <div className="flex items-center gap-2.5">
              <span className="font-mono font-bold text-emerald-700 tabular-nums">1°</span>
              <ClubCrest identity={draft} size={24} />
              <span className="font-bold text-slate-900">{draft.shortName || 'CLUBE'}</span>
              <span className="text-slate-400 text-xs">({draft.sigla || 'CLB'})</span>
            </div>
            <span className="text-xs text-slate-500">Prévia na Tabela</span>
          </div>

          <div className="w-full grid grid-cols-2 gap-4 mt-6 pt-5 border-t border-slate-100">
            <KitPreview kit={draft.homeKit} identity={draft} label="Camisa 1 (Titular)" size={92} />
            <KitPreview kit={draft.awayKit} identity={draft} label="Camisa 2 (Reserva)" size={92} />
          </div>

          <button
            type="button"
            onClick={randomize}
            className="mt-5 w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold hover:bg-emerald-100 transition-colors"
          >
            <Shuffle className="w-4 h-4" />
            Sugerir Escudo Aleatório
          </button>
        </section>

        {/* Controls Panel */}
        <section className="lg:col-span-7 space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">Dados do Time</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Nome do Time (1º nome completo)
                </label>
                <input
                  type="text"
                  maxLength={32}
                  value={draft.fullName}
                  onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Nome do Clube na Tabela (2º nome)
                </label>
                <input
                  type="text"
                  maxLength={14}
                  value={draft.shortName}
                  onChange={(e) =>
                    setDraft({ ...draft, shortName: e.target.value.toUpperCase() })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 uppercase focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Sigla (3 letras)
                </label>
                <input
                  type="text"
                  maxLength={3}
                  value={draft.sigla}
                  onChange={(e) =>
                    setDraft({ ...draft, sigla: e.target.value.toUpperCase() })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono font-bold text-slate-900 uppercase focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
          </div>

          {/* Crest Shape & Symbol */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">Formato & Símbolo do Escudo</h3>
            <div>
              <p className="text-xs font-semibold text-slate-500 mb-2">Formato</p>
              <div className="flex flex-wrap gap-2">
                {SHAPES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() =>
                      setDraft({ ...draft, crest: { ...draft.crest, shape: s.id } })
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      draft.crest.shape === s.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-500 mb-2">Ícone Central</p>
              <div className="flex flex-wrap gap-2">
                {ICONS.map((ic) => (
                  <button
                    key={ic.id}
                    type="button"
                    onClick={() =>
                      setDraft({ ...draft, crest: { ...draft.crest, icon: ic.id } })
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      draft.crest.icon === ic.id
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {ic.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-2">Cor Principal</p>
                <div className="flex flex-wrap gap-1.5">
                  {PALETTE.map((hex) => (
                    <button
                      key={`p-${hex}`}
                      type="button"
                      aria-label={`Cor principal ${hex}`}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          crest: { ...draft.crest, primaryColor: hex },
                        })
                      }
                      className={`w-7 h-7 rounded-lg border transition-transform ${
                        draft.crest.primaryColor === hex
                          ? 'ring-2 ring-emerald-500 scale-110 border-slate-900'
                          : 'border-slate-300'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-2">Cor Secundária</p>
                <div className="flex flex-wrap gap-1.5">
                  {PALETTE.map((hex) => (
                    <button
                      key={`s-${hex}`}
                      type="button"
                      aria-label={`Cor secundária ${hex}`}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          crest: { ...draft.crest, secondaryColor: hex },
                        })
                      }
                      className={`w-7 h-7 rounded-lg border transition-transform ${
                        draft.crest.secondaryColor === hex
                          ? 'ring-2 ring-emerald-500 scale-110 border-slate-900'
                          : 'border-slate-300'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-2">Destaque / Borda</p>
                <div className="flex flex-wrap gap-1.5">
                  {PALETTE.map((hex) => (
                    <button
                      key={`a-${hex}`}
                      type="button"
                      aria-label={`Cor destaque ${hex}`}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          crest: { ...draft.crest, accentColor: hex },
                        })
                      }
                      className={`w-7 h-7 rounded-lg border transition-transform ${
                        draft.crest.accentColor === hex
                          ? 'ring-2 ring-emerald-500 scale-110 border-slate-900'
                          : 'border-slate-300'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Kits Editor */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">Uniformes (Titular & Reserva)</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Home */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 space-y-3">
                <p className="text-sm font-bold text-slate-900">Camisa 1 (Titular)</p>
                <div className="flex flex-wrap gap-1.5">
                  {PATTERNS.map((pt) => (
                    <button
                      key={`h-${pt.id}`}
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          homeKit: { ...draft.homeKit, pattern: pt.id },
                        })
                      }
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                        draft.homeKit.pattern === pt.id
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white border border-slate-200 text-slate-700'
                      }`}
                    >
                      {pt.label}
                    </button>
                  ))}
                </div>
                <div>
                  <p className="text-xs text-slate-500 mb-1.5">Cor da Camisa</p>
                  <div className="flex flex-wrap gap-1.5">
                    {PALETTE.map((hex) => (
                      <button
                        key={`hp-${hex}`}
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            homeKit: { ...draft.homeKit, shirtPrimary: hex },
                          })
                        }
                        className={`w-6 h-6 rounded border ${
                          draft.homeKit.shirtPrimary === hex ? 'ring-2 ring-emerald-500' : 'border-slate-300'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-xs text-slate-500 mb-1.5">Detalhe & Calção</p>
                  <div className="flex flex-wrap gap-1.5">
                    {PALETTE.map((hex) => (
                      <button
                        key={`hs-${hex}`}
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            homeKit: {
                              ...draft.homeKit,
                              shirtSecondary: hex,
                              shortsColor: hex,
                            },
                          })
                        }
                        className={`w-6 h-6 rounded border ${
                          draft.homeKit.shirtSecondary === hex ? 'ring-2 ring-emerald-500' : 'border-slate-300'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Away */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 space-y-3">
                <p className="text-sm font-bold text-slate-900">Camisa 2 (Reserva)</p>
                <div className="flex flex-wrap gap-1.5">
                  {PATTERNS.map((pt) => (
                    <button
                      key={`a-${pt.id}`}
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          awayKit: { ...draft.awayKit, pattern: pt.id },
                        })
                      }
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                        draft.awayKit.pattern === pt.id
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white border border-slate-200 text-slate-700'
                      }`}
                    >
                      {pt.label}
                    </button>
                  ))}
                </div>
                <div>
                  <p className="text-xs text-slate-500 mb-1.5">Cor da Camisa</p>
                  <div className="flex flex-wrap gap-1.5">
                    {PALETTE.map((hex) => (
                      <button
                        key={`ap-${hex}`}
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            awayKit: { ...draft.awayKit, shirtPrimary: hex },
                          })
                        }
                        className={`w-6 h-6 rounded border ${
                          draft.awayKit.shirtPrimary === hex ? 'ring-2 ring-emerald-500' : 'border-slate-300'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-xs text-slate-500 mb-1.5">Detalhe & Calção</p>
                  <div className="flex flex-wrap gap-1.5">
                    {PALETTE.map((hex) => (
                      <button
                        key={`as-${hex}`}
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            awayKit: {
                              ...draft.awayKit,
                              shirtSecondary: hex,
                              shortsColor: hex,
                            },
                          })
                        }
                        className={`w-6 h-6 rounded border ${
                          draft.awayKit.shirtSecondary === hex ? 'ring-2 ring-emerald-500' : 'border-slate-300'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
