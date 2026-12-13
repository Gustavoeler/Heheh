import React, { useState } from 'react';
import { ArrowLeft, Shield, Sparkles, Trophy, Users } from 'lucide-react';
import { ClubIdentity, UserProfile } from '../types/game';
import { DEFAULT_USER_IDENTITY } from '../utils/engine';
import { generateUserCode } from '../utils/formatters';
import { validateCleanName } from '../utils/profanityFilter';
import { ClubCrest } from './ClubCrest';
import { SelectedRoomSession } from './LoginAndLobbyViews';

interface OnboardingWizardProps {
  initialProfile: UserProfile | null;
  selectedSession: SelectedRoomSession | null;
  isAdmin: boolean;
  onBackToLobby: () => void;
  onComplete: (profile: UserProfile, identity: ClubIdentity, startAuctionNow: boolean) => void;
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
  const [primaryColor, setPrimaryColor] = useState(DEFAULT_USER_IDENTITY.crest.primaryColor);
  const [error, setError] = useState<string | null>(null);

  const previewIdentity: ClubIdentity = {
    ...DEFAULT_USER_IDENTITY,
    fullName: fullName || 'Champions Futebol Clube',
    shortName: shortName || 'CHAMPIONS',
    sigla: sigla || 'CHA',
    crest: {
      ...DEFAULT_USER_IDENTITY.crest,
      primaryColor,
    },
    homeKit: {
      ...DEFAULT_USER_IDENTITY.homeKit,
      shirtPrimary: primaryColor,
    },
    awayKit: {
      ...DEFAULT_USER_IDENTITY.awayKit,
      shirtSecondary: primaryColor,
      shortsColor: primaryColor,
    },
  };

  const handleStart = (openAuction: boolean) => {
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

    onComplete(profile, identity, openAuction);
  };

  const sessionSummary = selectedSession
    ? selectedSession.remoteRoom
      ? `${selectedSession.roomName} · Código ${selectedSession.remoteRoom.inviteCode}`
      : `${selectedSession.roomName} · Contra Treinadores Bot`
    : 'Sala Principal · Brasileirão';

  return (
    <div className="min-h-screen bg-[#F5F7F6] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Stadium Brand Column */}
        <div className="lg:col-span-5 bg-[#064E3B] text-white p-7 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-6">
              <ClubCrest identity={previewIdentity} size={48} />
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight">CopaManager</h1>
                <p className="text-xs text-emerald-200">{sessionSummary}</p>
              </div>
            </div>

            <h2 className="text-3xl font-bold leading-tight text-balance">
              Agora crie seu clube antes do leilão.
            </h2>
            <p className="text-sm text-emerald-100/90 mt-3 leading-relaxed">
              Personalize o nome, sigla e cor principal do seu clube para entrar no leilão de elencos e cartinhas com R$ 180M em caixa.
            </p>
          </div>

          <div className="mt-8 space-y-3 text-sm text-emerald-100">
            <div className="flex items-center gap-3">
              <Shield className="w-4 h-4 text-amber-300 shrink-0" />
              <span>
                {selectedSession?.competition === 'CHAMPIONS'
                  ? 'Competição Champions League selecionada'
                  : 'Brasileirão com G-4 rumo à Libertadores'}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <Users className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Elencos reais + olheiros e promessas da base</span>
            </div>
            <div className="flex items-center gap-3">
              <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Partidas ao vivo no Futebol de Botão 2.5D</span>
            </div>
          </div>
        </div>

        {/* Right Form Column */}
        <div className="lg:col-span-7 p-6 sm:p-8 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-xl font-bold text-slate-900">Criar Seu Time</h3>
              <p className="text-xs text-slate-500 mt-1">
                Sala selecionada: <strong className="text-emerald-700">{sessionSummary}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={onBackToLobby}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Trocar Sala
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Nome do Técnico
              </label>
              <input
                type="text"
                maxLength={24}
                value={managerName}
                onChange={(e) => setManagerName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Conta Google Conectada
              </label>
              <input
                type="text"
                readOnly
                value={initialProfile?.email || 'Autenticado via Google'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono text-slate-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Nome Completo do Clube
              </label>
              <input
                type="text"
                maxLength={32}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Nome na Tabela
              </label>
              <input
                type="text"
                maxLength={14}
                value={shortName}
                onChange={(e) => setShortName(e.target.value.toUpperCase())}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold uppercase focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Sigla
              </label>
              <input
                type="text"
                maxLength={3}
                value={sigla}
                onChange={(e) => setSigla(e.target.value.toUpperCase())}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono font-bold uppercase focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-600 mb-2">Cor Principal do Clube</p>
            <div className="flex flex-wrap gap-2">
              {['#059669', '#DC2626', '#1D4ED8', '#0F172A', '#D97706', '#7C3AED', '#0D9488'].map(
                (hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setPrimaryColor(hex)}
                    className={`w-8 h-8 rounded-lg border transition-transform ${
                      primaryColor === hex
                        ? 'ring-2 ring-emerald-500 scale-110 border-slate-900'
                        : 'border-slate-300'
                    }`}
                    style={{ backgroundColor: hex }}
                    aria-label={`Selecionar cor ${hex}`}
                  />
                )
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() => handleStart(true)}
              className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-sm font-extrabold transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              Criar Time & Ir para o Leilão
            </button>
            <button
              type="button"
              onClick={() => handleStart(false)}
              className="py-3 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-colors whitespace-nowrap"
            >
              Entrar Direto na Temporada
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
