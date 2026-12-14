import React, { useState } from 'react';
import { ArrowLeft, Shield, Sparkles, Trophy, Users } from 'lucide-react';
import { ClubIdentity, UserProfile } from '../types/game';
import { DEFAULT_USER_IDENTITY } from '../utils/engine';
import { generateUserCode } from '../utils/formatters';
import { validateCleanName } from '../utils/profanityFilter';
import { ClubCrest } from './ClubCrest';
import { CrestDesigner } from './CrestDesigner';
import { SelectedRoomSession } from './LoginAndLobbyViews';

interface OnboardingWizardProps {
  initialProfile: UserProfile | null;
  selectedSession: SelectedRoomSession | null;
  isAdmin: boolean;
  onBackToLobby: () => void;
  onComplete: (profile: UserProfile, identity: ClubIdentity) => void;
}

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  initialProfile,
  selectedSession,
  isAdmin,
  onBackToLobby,
  onComplete,
}) => {
  const [managerName, setManagerName] = useState(initialProfile?.name || 'Técnico Campeão');
  const [fullName, setFullName] = useState(DEFAULT_USER_IDENTITY.fullName);
  const [shortName, setShortName] = useState(DEFAULT_USER_IDENTITY.shortName);
  const [sigla, setSigla] = useState(DEFAULT_USER_IDENTITY.sigla);
  const [crest, setCrest] = useState<ClubIdentity['crest']>(() => ({
    ...DEFAULT_USER_IDENTITY.crest,
    pattern: 'diagonal',
    borderStyle: 'single',
    bannerStyle: 'ribbon',
    bannerColor: '#0F172A',
    siglaColor: '#FFFFFF',
    starsCount: 0,
    topOrnament: 'none',
  }));
  const [error, setError] = useState<string | null>(null);

  const previewIdentity: ClubIdentity = {
    ...DEFAULT_USER_IDENTITY,
    fullName: fullName || 'Champions Futebol Clube',
    shortName: shortName || 'CHAMPIONS',
    sigla: sigla || 'CHA',
    crest,
    homeKit: {
      ...DEFAULT_USER_IDENTITY.homeKit,
      shirtPrimary: crest.primaryColor,
      shirtSecondary: crest.secondaryColor,
      shortsColor:
        crest.secondaryColor.toUpperCase() === '#FFFFFF'
          ? '#0F172A'
          : crest.secondaryColor,
    },
    awayKit: {
      ...DEFAULT_USER_IDENTITY.awayKit,
      shirtPrimary: '#FFFFFF',
      shirtSecondary: crest.primaryColor,
      shortsColor: crest.primaryColor,
    },
  };

  const handleStart = () => {
    const checkMgr = validateCleanName(managerName, 'Nome do Técnico');
    if (!checkMgr.valid) {
      setError(checkMgr.reason || 'Nome inválido.');
      return;
    }
    const checkClub = validateCleanName(fullName, 'Nome do Clube');
    if (!checkClub.valid) {
      setError(checkClub.reason || 'Nome inválido.');
      return;
    }
    const checkShort = validateCleanName(shortName, 'Nome na Tabela');
    if (!checkShort.valid) {
      setError(checkShort.reason || 'Nome inválido.');
      return;
    }

    const cleanSigla =
      sigla.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 3).padEnd(3, 'C');

    const profile: UserProfile = {
      name: managerName.trim(),
      userCode: initialProfile?.userCode || generateUserCode(managerName),
      isOwner: isAdmin,
      email: initialProfile?.email,
    };

    const identity: ClubIdentity = {
      ...previewIdentity,
      fullName: fullName.trim(),
      shortName: shortName.trim().toUpperCase().slice(0, 14),
      sigla: cleanSigla,
    };

    onComplete(profile, identity);
  };

  const sessionSummary = selectedSession
    ? selectedSession.remoteRoom
      ? `${selectedSession.roomName} · Código ${selectedSession.remoteRoom.inviteCode}`
      : `${selectedSession.roomName} · Contra Treinadores Bot`
    : 'Sala Principal · Brasileirão';

  return (
    <div className="min-h-screen bg-[#F5F7F6] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-6xl bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Live Crest Showcase Column */}
        <div className="lg:col-span-4 bg-[#064E3B] text-white p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-5">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight">CopaManager</h1>
                <p className="text-xs text-emerald-200">{sessionSummary}</p>
              </div>
              <button
                type="button"
                onClick={onBackToLobby}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Salas
              </button>
            </div>

            {/* Large Live Crest Preview */}
            <div className="rounded-2xl bg-[#043629] border border-emerald-400/25 p-6 flex flex-col items-center text-center shadow-inner">
              <div className="w-36 h-36 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-3">
                <ClubCrest identity={previewIdentity} size={112} />
              </div>
              <p className="text-lg font-extrabold text-white truncate max-w-full">
                {fullName || 'Champions Futebol Clube'}
              </p>
              <p className="text-xs text-emerald-200 mt-0.5">
                {(shortName || 'CHAMPIONS').toUpperCase()} · {(sigla || 'CHA').toUpperCase()}
              </p>

              {/* Mini Table Row Preview */}
              <div className="w-full mt-4 px-3.5 py-2 rounded-xl bg-black/25 border border-white/10 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono font-bold text-amber-300">1°</span>
                  <ClubCrest identity={previewIdentity} size={22} />
                  <span className="font-bold text-white truncate">
                    {(shortName || 'CHAMPIONS').toUpperCase()}
                  </span>
                </div>
                <span className="text-[11px] text-emerald-200 shrink-0">Prévia Tabela</span>
              </div>
            </div>
          </div>

          <div className="mt-6 space-y-2.5 text-xs text-emerald-100">
            <div className="flex items-center gap-2.5">
              <Shield className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Personalize formato, estampa, símbolo, borda, estrelas e cores</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Users className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Uniformes titular e reserva sincronizados automaticamente</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Partidas ao vivo em Futebol de Botão 2.5D</span>
            </div>
          </div>
        </div>

        {/* Right Full Club & Crest Designer Column */}
        <div className="lg:col-span-8 p-6 sm:p-8 space-y-5">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">
              Criar Seu Time & Personalizar Escudo
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Defina os nomes e monte um escudo exclusivo antes de entrar no leilão.
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          {/* Club Identity Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Nome do Técnico
              </label>
              <input
                type="text"
                maxLength={24}
                value={managerName}
                onChange={(e) => setManagerName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Nome Completo do Clube
              </label>
              <input
                type="text"
                maxLength={32}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Nome na Tabela
              </label>
              <input
                type="text"
                maxLength={14}
                value={shortName}
                onChange={(e) => setShortName(e.target.value.toUpperCase())}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-semibold uppercase focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="sm:col-span-1">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Sigla
              </label>
              <input
                type="text"
                maxLength={3}
                value={sigla}
                onChange={(e) => setSigla(e.target.value.toUpperCase())}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-sm font-mono font-bold uppercase text-center focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Full Crest Customization Studio */}
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/70 border border-slate-200/80">
            <CrestDesigner crest={crest} onChange={setCrest} compact />
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={handleStart}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-sm font-extrabold transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              Criar Time & Entrar no Leilão Obrigatório
            </button>
            <p className="text-[11px] text-slate-500 text-center mt-2">
              Todo clube passa primeiro pelo leilão de jogadores antes de liberar o painel e as partidas.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
