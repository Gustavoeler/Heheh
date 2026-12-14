import React, { useState } from 'react';
import { Palette, Shapes, Shuffle, Sparkles, Star } from 'lucide-react';
import {
  ClubIdentity,
  ShieldBannerStyle,
  ShieldBorderStyle,
  ShieldIcon,
  ShieldPattern,
  ShieldShape,
  ShieldTopOrnament,
} from '../types/game';
import { renderShapePath } from './ClubCrest';

export const CREST_SHAPES: { id: ShieldShape; label: string }[] = [
  { id: 'classic', label: 'Clássico' },
  { id: 'crest', label: 'Brasão' },
  { id: 'crown_shield', label: 'Coroado' },
  { id: 'round', label: 'Circular' },
  { id: 'diamond', label: 'Losango' },
  { id: 'hexagon', label: 'Hexagonal' },
  { id: 'banner', label: 'Estandarte' },
  { id: 'modern_v', label: 'Moderno V' },
];

export const CREST_PATTERNS: { id: ShieldPattern; label: string }[] = [
  { id: 'diagonal', label: 'Diagonal' },
  { id: 'solid', label: 'Liso' },
  { id: 'half_vertical', label: 'Meio Vertical' },
  { id: 'half_horizontal', label: 'Meio Horizontal' },
  { id: 'stripes_vertical', label: 'Listras Vert.' },
  { id: 'stripes_horizontal', label: 'Faixas Horiz.' },
  { id: 'sash', label: 'Transversal' },
  { id: 'chevron', label: 'Chevron V' },
  { id: 'quartered', label: 'Quadriculado' },
];

export const CREST_ICONS: { id: ShieldIcon; label: string }[] = [
  { id: 'crown', label: 'Coroa' },
  { id: 'star', label: 'Estrela' },
  { id: 'eagle', label: 'Águia' },
  { id: 'lion', label: 'Leão' },
  { id: 'trophy', label: 'Taça' },
  { id: 'bolt', label: 'Raio' },
  { id: 'flame', label: 'Chama' },
  { id: 'sword', label: 'Espadas' },
  { id: 'wings', label: 'Asas' },
  { id: 'anchor', label: 'Âncora' },
  { id: 'ball', label: 'Bola' },
  { id: 'shield_cross', label: 'Cruz' },
  { id: 'stripes', label: 'Barras' },
  { id: 'none', label: 'Sem Ícone' },
];

export const CREST_BORDERS: { id: ShieldBorderStyle; label: string }[] = [
  { id: 'single', label: 'Simples' },
  { id: 'double', label: 'Dupla' },
  { id: 'thick', label: 'Grossa' },
  { id: 'minimal', label: 'Sem Borda' },
];

export const CREST_BANNERS: { id: ShieldBannerStyle; label: string }[] = [
  { id: 'ribbon', label: 'Faixa Central' },
  { id: 'pill', label: 'Placa' },
  { id: 'top_arch', label: 'Topo' },
  { id: 'none', label: 'Texto Livre' },
];

export const CREST_ORNAMENTS: { id: ShieldTopOrnament; label: string }[] = [
  { id: 'none', label: 'Nenhum' },
  { id: 'crown', label: 'Coroa no Topo' },
  { id: 'laurel', label: 'Ramos de Louro' },
];

export const CREST_PALETTE = [
  '#059669',
  '#16A34A',
  '#0F172A',
  '#1E293B',
  '#DC2626',
  '#991B1B',
  '#1D4ED8',
  '#0284C7',
  '#D97706',
  '#FACC15',
  '#7C3AED',
  '#DB2777',
  '#0D9488',
  '#FFFFFF',
];

export const CREST_PRESETS: { name: string; crest: ClubIdentity['crest'] }[] = [
  {
    name: 'Esmeralda Imperial',
    crest: {
      shape: 'crown_shield',
      pattern: 'sash',
      icon: 'eagle',
      primaryColor: '#059669',
      secondaryColor: '#064E3B',
      accentColor: '#FACC15',
      borderStyle: 'double',
      bannerStyle: 'ribbon',
      bannerColor: '#0F172A',
      siglaColor: '#FFFFFF',
      starsCount: 3,
      topOrnament: 'crown',
    },
  },
  {
    name: 'Fúria Rubro-Negra',
    crest: {
      shape: 'classic',
      pattern: 'stripes_horizontal',
      icon: 'flame',
      primaryColor: '#DC2626',
      secondaryColor: '#0F172A',
      accentColor: '#FFFFFF',
      borderStyle: 'thick',
      bannerStyle: 'pill',
      bannerColor: '#0F172A',
      siglaColor: '#FACC15',
      starsCount: 2,
      topOrnament: 'none',
    },
  },
  {
    name: 'Real Ouro',
    crest: {
      shape: 'round',
      pattern: 'quartered',
      icon: 'lion',
      primaryColor: '#FFFFFF',
      secondaryColor: '#1D4ED8',
      accentColor: '#D97706',
      borderStyle: 'double',
      bannerStyle: 'top_arch',
      bannerColor: '#0F172A',
      siglaColor: '#FACC15',
      starsCount: 5,
      topOrnament: 'laurel',
    },
  },
  {
    name: 'Raio Celeste',
    crest: {
      shape: 'modern_v',
      pattern: 'chevron',
      icon: 'bolt',
      primaryColor: '#0284C7',
      secondaryColor: '#0F172A',
      accentColor: '#FACC15',
      borderStyle: 'single',
      bannerStyle: 'none',
      bannerColor: '#0F172A',
      siglaColor: '#FFFFFF',
      starsCount: 1,
      topOrnament: 'none',
    },
  },
];

export function generateRandomCrest(): ClubIdentity['crest'] {
  const pick = <T,>(arr: readonly T[]): T =>
    arr[Math.floor(Math.random() * arr.length)];
  const c1 = pick(CREST_PALETTE.slice(0, 12));
  const c2 = pick(['#0F172A', '#1E293B', '#FFFFFF', '#064E3B', '#7F1D1D', '#1E3A8A']);
  const acc = pick(['#FACC15', '#FFFFFF', '#10B981', '#F97316', '#38BDF8']);
  return {
    shape: pick(CREST_SHAPES).id,
    pattern: pick(CREST_PATTERNS).id,
    icon: pick(CREST_ICONS.slice(0, 13)).id,
    primaryColor: c1,
    secondaryColor: c2,
    accentColor: acc,
    borderStyle: pick(CREST_BORDERS).id,
    bannerStyle: pick(CREST_BANNERS).id,
    bannerColor: pick(['#0F172A', '#1E293B', '#064E3B', '#7F1D1D']),
    siglaColor: pick(['#FFFFFF', '#FACC15']),
    starsCount: pick([0, 1, 2, 3]),
    topOrnament: pick(CREST_ORNAMENTS).id,
  };
}

interface ColorControlRowProps {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}

const ColorControlRow: React.FC<ColorControlRowProps> = ({
  label,
  value,
  onChange,
}) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs font-semibold text-slate-600">{label}</span>
      <label className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-slate-600 cursor-pointer">
        <span>{value.toUpperCase()}</span>
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`Seletor livre para ${label}`}
          className="w-6 h-6 rounded cursor-pointer border border-slate-300 bg-transparent p-0"
        />
      </label>
    </div>
    <div className="flex flex-wrap gap-1.5">
      {CREST_PALETTE.map((hex) => (
        <button
          key={`${label}-${hex}`}
          type="button"
          onClick={() => onChange(hex)}
          aria-label={`${label} ${hex}`}
          className={`w-6 h-6 rounded-md border transition-transform ${
            value.toLowerCase() === hex.toLowerCase()
              ? 'ring-2 ring-emerald-500 scale-110 border-slate-900'
              : 'border-slate-300'
          }`}
          style={{ backgroundColor: hex }}
        />
      ))}
    </div>
  </div>
);

interface CrestDesignerProps {
  crest: ClubIdentity['crest'];
  onChange: (next: ClubIdentity['crest']) => void;
  compact?: boolean;
}

export const CrestDesigner: React.FC<CrestDesignerProps> = ({
  crest,
  onChange,
  compact = false,
}) => {
  const [tab, setTab] = useState<'FORMATO' | 'ESTAMPA' | 'CORES'>('FORMATO');

  const update = (patch: Partial<ClubIdentity['crest']>) => {
    onChange({ ...crest, ...patch });
  };

  return (
    <div className="space-y-4">
      {/* Sub-tabs + Random button */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
          <button
            type="button"
            onClick={() => setTab('FORMATO')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              tab === 'FORMATO'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Shapes className="w-3.5 h-3.5" />
            Formato & Borda
          </button>
          <button
            type="button"
            onClick={() => setTab('ESTAMPA')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              tab === 'ESTAMPA'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Fundo & Símbolo
          </button>
          <button
            type="button"
            onClick={() => setTab('CORES')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              tab === 'CORES'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            Cores & Modelos
          </button>
        </div>

        <button
          type="button"
          onClick={() => onChange(generateRandomCrest())}
          className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <Shuffle className="w-3.5 h-3.5" />
          Aleatório
        </button>
      </div>

      {tab === 'FORMATO' && (
        <div className="space-y-4">
          <div>
            <p className="text-xs font-semibold text-slate-500 mb-2">
              Formato do Escudo (8 opções)
            </p>
            <div className={`grid ${compact ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-4'} gap-2`}>
              {CREST_SHAPES.map((s) => {
                const active = crest.shape === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => update({ shape: s.id })}
                    className={`px-2.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <svg width="16" height="16" viewBox="0 0 100 100" className="shrink-0">
                      <path
                        d={renderShapePath(s.id)}
                        fill={active ? '#10B981' : '#94A3B8'}
                      />
                    </svg>
                    <span className="truncate">{s.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-semibold text-slate-500 mb-2">Estilo da Borda</p>
              <div className="grid grid-cols-2 gap-1.5">
                {CREST_BORDERS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => update({ borderStyle: b.id })}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      (crest.borderStyle ?? 'single') === b.id
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-500 mb-2">Ornamento</p>
              <div className="grid grid-cols-3 gap-1.5">
                {CREST_ORNAMENTS.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => update({ topOrnament: o.id })}
                    className={`px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors truncate ${
                      (crest.topOrnament ?? 'none') === o.id
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-500 mb-2 inline-flex items-center gap-1">
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
              Estrelas de Títulos no Topo
            </p>
            <div className="flex flex-wrap gap-1.5">
              {[0, 1, 2, 3, 4, 5].map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => update({ starsCount: count })}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    (crest.starsCount ?? 0) === count
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {count === 0 ? 'Sem Estrelas' : `${count} ★`}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'ESTAMPA' && (
        <div className="space-y-4">
          <div>
            <p className="text-xs font-semibold text-slate-500 mb-2">
              Estampa Interna (9 opções)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {CREST_PATTERNS.map((pt) => (
                <button
                  key={pt.id}
                  type="button"
                  onClick={() => update({ pattern: pt.id })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    (crest.pattern ?? 'diagonal') === pt.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {pt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-500 mb-2">
              Símbolo Central (14 opções)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {CREST_ICONS.map((ic) => (
                <button
                  key={ic.id}
                  type="button"
                  onClick={() => update({ icon: ic.id })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    crest.icon === ic.id
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {ic.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-500 mb-2">
              Estilo da Faixa da Sigla
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {CREST_BANNERS.map((bn) => (
                <button
                  key={bn.id}
                  type="button"
                  onClick={() => update({ bannerStyle: bn.id })}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    (crest.bannerStyle ?? 'ribbon') === bn.id
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {bn.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'CORES' && (
        <div className="space-y-4">
          <div>
            <p className="text-xs font-semibold text-slate-500 mb-2">
              Modelos Prontos (1 clique)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CREST_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => onChange({ ...preset.crest })}
                  className="px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 text-xs font-bold text-slate-800 text-left truncate transition-colors"
                >
                  {preset.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <ColorControlRow
              label="Cor Principal"
              value={crest.primaryColor}
              onChange={(hex) => update({ primaryColor: hex })}
            />
            <ColorControlRow
              label="Cor Secundária (Estampa)"
              value={crest.secondaryColor}
              onChange={(hex) => update({ secondaryColor: hex })}
            />
            <ColorControlRow
              label="Borda, Símbolo & Estrelas"
              value={crest.accentColor}
              onChange={(hex) => update({ accentColor: hex })}
            />
            <ColorControlRow
              label="Cor da Faixa da Sigla"
              value={crest.bannerColor ?? '#0F172A'}
              onChange={(hex) => update({ bannerColor: hex })}
            />
          </div>

          <ColorControlRow
            label="Cor do Texto da Sigla"
            value={crest.siglaColor ?? '#FFFFFF'}
            onChange={(hex) => update({ siglaColor: hex })}
          />
        </div>
      )}
    </div>
  );
};
