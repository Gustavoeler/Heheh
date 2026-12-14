import React, { useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowRight,
  Award,
  Bot,
  Check,
  ChevronRight,
  Copy,
  Crown,
  DoorOpen,
  ExternalLink,
  Hash,
  LogIn,
  LogOut,
  MessageCircle,
  Settings,
  Shield,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import trophyPromoImg from '../assets/images/trophy_promo_gold_1797100916113.jpg';
import {
  CreateRemoteRoomParams,
  RemoteRoomDoc,
  createMultiplayerRoom,
  joinMultiplayerRoomByCode,
  normalizeHttpsUrl,
  saveAppConfig,
  signInWithGoogle,
  signOutUser,
} from '../lib/firebase';
import {
  AdminSettings,
  MarketRule,
  RoomFormat,
  ScheduleMode,
  TeamSizeMode,
  UserProfile,
} from '../types/game';
import { validateCleanName } from '../utils/profanityFilter';

interface LoginViewProps {
  loadingAuth: boolean;
}

export const LoginView: React.FC<LoginViewProps> = ({ loadingAuth }) => {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const handleGoogleLogin = async () => {
    setError(null);
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('popup-closed-by-user')) {
        setError('Login cancelado. Clique novamente para entrar com sua conta Google.');
      } else {
        setError('Não foi possível entrar com Google. Verifique se pop-ups estão liberados.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#060D09] text-white flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      {/* Subtle geometric emerald beams */}
      <div
        aria-hidden="true"
        className="absolute -top-36 right-[-10%] w-[520px] h-[520px] bg-gradient-to-bl from-[#16EE68]/20 via-emerald-500/5 to-transparent rotate-12 pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-32 left-[-10%] w-[420px] h-[420px] rounded-full bg-[#16EE68]/10 blur-3xl pointer-events-none"
      />

      <div className="relative w-full max-w-4xl rounded-3xl border border-white/10 bg-[#0C1310]/95 shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left Commercial Trophy Visual */}
        <div className="lg:col-span-6 relative p-6 sm:p-8 flex flex-col justify-between bg-gradient-to-br from-[#0A1E13] via-[#07110C] to-[#0B1410]">
          <div className="flex items-center justify-between">
            <div className="leading-none select-none">
              <span className="block font-display text-3xl font-black italic tracking-tight text-white">
                COPA
              </span>
              <span className="block font-display text-3xl font-black italic tracking-tight text-[#16EE68] -mt-1">
                MANAGER
              </span>
            </div>
            <Crown className="w-9 h-9 text-[#16EE68]/30" />
          </div>

          <div className="my-6 rounded-2xl overflow-hidden border border-amber-400/25 bg-black/50 shadow-xl">
            {!imgFailed ? (
              <img
                src={trophyPromoImg}
                alt="Troféu oficial CopaManager"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-56 sm:h-64 object-cover object-center"
              />
            ) : (
              <div className="w-full h-56 sm:h-64 flex flex-col items-center justify-center bg-gradient-to-br from-emerald-950 to-slate-950 text-amber-300 gap-2">
                <Trophy className="w-14 h-14" />
                <span className="text-sm font-bold text-white">CopaManager</span>
              </div>
            )}
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">
            Salas com amigos por código, partidas contra treinadores bot, leilão de elencos e partidas em campo 2.5D.
          </p>
        </div>

        {/* Right Google Sign-In */}
        <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-center space-y-6 bg-[#0F1613]">
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-widest text-[#16EE68]">
              Acesso do Técnico
            </p>
            <h1 className="text-3xl font-extrabold leading-tight text-white text-balance">
              Entre para criar ou entrar em uma sala.
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Faça login primeiro para escolher entre jogar com amigos ou enfrentar bots antes de montar seu clube.
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs font-semibold text-rose-200">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={loadingAuth || signingIn}
            onClick={handleGoogleLogin}
            className="w-full min-h-[52px] py-3.5 px-5 rounded-2xl bg-[#16EE68] hover:bg-[#12D85C] disabled:opacity-60 text-slate-950 font-extrabold text-sm inline-flex items-center justify-center gap-3 shadow-lg transition-colors whitespace-nowrap"
          >
            <LogIn className="w-5 h-5" />
            {loadingAuth
              ? 'Verificando sessão...'
              : signingIn
              ? 'Conectando com Google...'
              : 'Entrar com Google'}
          </button>

          <div className="pt-4 border-t border-white/10 space-y-2 text-xs text-slate-400">
            <p className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#16EE68] shrink-0" />
              Autenticação segura para acesso às salas multiplayer e prêmios.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export interface SelectedRoomSession {
  mode: 'FRIEND_CREATE' | 'FRIEND_JOIN' | 'BOT_RANDOM';
  remoteRoom?: RemoteRoomDoc;
  competition: 'BRASILEIRAO' | 'CHAMPIONS';
  format: RoomFormat;
  scheduleMode: ScheduleMode;
  matchDurationMinutes: 3 | 5 | 10;
  marketRule: MarketRule;
  startingBudgetM?: number;
  teamSize?: TeamSizeMode;
  roomName: string;
}

interface LobbyHubViewProps {
  firebaseUser: User;
  userProfile: UserProfile;
  isAdmin: boolean;
  adminSettings: AdminSettings;
  publicRooms: RemoteRoomDoc[];
  myRooms: RemoteRoomDoc[];
  hasActiveLocalSeason: boolean;
  onSelectSession: (session: SelectedRoomSession) => void;
  onResumeLocalSeason: () => void;
  onAdminSavedLocal: (next: AdminSettings) => void;
}

export const LobbyHubView: React.FC<LobbyHubViewProps> = ({
  firebaseUser,
  userProfile,
  isAdmin,
  adminSettings,
  publicRooms,
  myRooms,
  hasActiveLocalSeason,
  onSelectSession,
  onResumeLocalSeason,
  onAdminSavedLocal,
}) => {
  const [expandedPanel, setExpandedPanel] = useState<'NONE' | 'CREATE' | 'JOIN' | 'BOT'>('NONE');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [trophyImgFailed, setTrophyImgFailed] = useState(false);
  const codeInputRef = useRef<HTMLInputElement | null>(null);

  // Create Friend Room form state
  const [roomName, setRoomName] = useState('Copa dos Amigos');
  const [competition, setCompetition] = useState<'BRASILEIRAO' | 'CHAMPIONS'>('BRASILEIRAO');
  const [format, setFormat] = useState<RoomFormat>('PONTOS_CORRIDOS_G4_MATA_MATA');
  const [scheduleMode, setScheduleMode] = useState<ScheduleMode>('TRAINING_3MIN');
  const [duration, setDuration] = useState<3 | 5 | 10>(3);
  const [marketRule, setMarketRule] = useState<MarketRule>('ALWAYS_OPEN');
  const [maxPlayers, setMaxPlayers] = useState(12);
  const [startingBudgetM, setStartingBudgetM] = useState<number>(500);
  const [teamSize, setTeamSize] = useState<TeamSizeMode>(11);
  const [isPublic, setIsPublic] = useState(true);
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [roomFormError, setRoomFormError] = useState<string | null>(null);
  const [createdRoomPreview, setCreatedRoomPreview] = useState<RemoteRoomDoc | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Join Room form state
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [joiningCode, setJoiningCode] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  // Random Bot Match state
  const [botCompetition, setBotCompetition] = useState<'BRASILEIRAO' | 'CHAMPIONS'>('BRASILEIRAO');
  const [botDuration, setBotDuration] = useState<3 | 5 | 10>(3);
  const [botStartingBudgetM, setBotStartingBudgetM] = useState<number>(500);
  const [botTeamSize, setBotTeamSize] = useState<TeamSizeMode>(11);

  // Admin editor (only visible when authenticated as authorized admin account)
  const [adminOpen, setAdminOpen] = useState(false);
  const [prizeValueDraft, setPrizeValueDraft] = useState(adminSettings.prizeButtonValueText);
  const [prizeHeadlineDraft, setPrizeHeadlineDraft] = useState(adminSettings.prizeHeadline);
  const [whatsappUrlDraft, setWhatsappUrlDraft] = useState(adminSettings.whatsappGroupUrl);
  const [whatsappLabelDraft, setWhatsappLabelDraft] = useState(adminSettings.whatsappLabel);
  const [libBaseDraft, setLibBaseDraft] = useState(adminSettings.libertadoresBonusBaseM);
  const [libStepDraft, setLibStepDraft] = useState(adminSettings.libertadoresBonusStepXM);
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [adminFeedback, setAdminFeedback] = useState<string | null>(null);

  const openAdminModal = () => {
    if (!isAdmin) return;
    setPrizeValueDraft(adminSettings.prizeButtonValueText);
    setPrizeHeadlineDraft(adminSettings.prizeHeadline);
    setWhatsappUrlDraft(adminSettings.whatsappGroupUrl);
    setWhatsappLabelDraft(adminSettings.whatsappLabel);
    setLibBaseDraft(adminSettings.libertadoresBonusBaseM);
    setLibStepDraft(adminSettings.libertadoresBonusStepXM);
    setAdminFeedback(null);
    setSettingsOpen(false);
    setAdminOpen(true);
  };

  const heroBills = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        id: i,
        left: ((i * 8.1) % 90) + 4,
        delay: (i % 5) * 0.7,
        duration: 3.3 + (i % 4) * 0.55,
        drift: (i % 2 === 0 ? 1 : -1) * (14 + (i % 3) * 8),
        spin: (i % 2 === 0 ? 1 : -1) * (120 + (i % 4) * 60),
      })),
    []
  );

  const availableRooms = useMemo(() => {
    const map = new Map<string, RemoteRoomDoc>();
    myRooms.forEach((r) => map.set(r.roomId, r));
    publicRooms.forEach((r) => {
      if (!map.has(r.roomId)) map.set(r.roomId, r);
    });
    return Array.from(map.values());
  }, [myRooms, publicRooms]);

  const handleCreateFriendRoom = async () => {
    setRoomFormError(null);
    const check = validateCleanName(roomName, 'Nome da Sala');
    if (!check.valid) {
      setRoomFormError(check.reason || 'Nome da sala inválido.');
      return;
    }

    setCreatingRoom(true);
    try {
      const params: CreateRemoteRoomParams = {
        name: roomName.trim() || 'Copa dos Amigos',
        competition,
        format,
        scheduleMode,
        matchDurationMinutes: duration,
        marketRule,
        maxPlayers,
        startingBudgetM,
        teamSize,
        isPublic,
      };
      const created = await createMultiplayerRoom(
        firebaseUser,
        userProfile.name,
        userProfile.userCode,
        params
      );
      setCreatedRoomPreview(created);
    } catch (err) {
      setRoomFormError(
        err instanceof Error ? err.message : 'Erro ao criar sala multiplayer.'
      );
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleJoinWithCode = async (rawCode: string) => {
    setJoinError(null);
    setJoiningCode(true);
    try {
      const res = await joinMultiplayerRoomByCode(
        firebaseUser,
        userProfile.name,
        userProfile.userCode,
        rawCode
      );
      if (res.ok === false) {
        setJoinError(res.error);
        return;
      }
      const r = res.room;
      onSelectSession({
        mode: 'FRIEND_JOIN',
        remoteRoom: r,
        competition: r.competition,
        format: r.format,
        scheduleMode: r.scheduleMode,
        matchDurationMinutes: r.matchDurationMinutes,
        marketRule: r.marketRule,
        startingBudgetM: r.startingBudgetM ?? 500,
        teamSize: r.teamSize ?? 11,
        roomName: r.name,
      });
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Erro ao entrar na sala.');
    } finally {
      setJoiningCode(false);
    }
  };

  const handleSaveAdminPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setAdminFeedback(null);
    const urlCheck = normalizeHttpsUrl(whatsappUrlDraft);
    if (!urlCheck.valid) {
      setAdminFeedback(urlCheck.error || 'URL inválida.');
      return;
    }
    const safeBase = Math.max(0, Math.min(500, Math.round(Number(libBaseDraft) || 0)));
    const safeStep = Math.max(0, Math.min(200, Math.round(Number(libStepDraft) || 0)));
    setSavingAdmin(true);
    try {
      await saveAppConfig(firebaseUser, {
        prizeValueText: prizeValueDraft.trim() || 'R$ 1.000,00',
        prizeHeadline:
          prizeHeadlineDraft.trim() || 'Participe de evento e concorra a prêmio',
        whatsappGroupUrl: urlCheck.value,
        whatsappLabel: whatsappLabelDraft.trim() || 'Entrar no Grupo do WhatsApp',
        libertadoresBonusBaseM: safeBase,
        libertadoresBonusStepXM: safeStep,
      });
      onAdminSavedLocal({
        ...adminSettings,
        prizeButtonValueText: prizeValueDraft.trim() || 'R$ 1.000,00',
        prizeHeadline:
          prizeHeadlineDraft.trim() || 'Participe de evento e concorra a prêmio',
        whatsappGroupUrl: urlCheck.value,
        whatsappLabel: whatsappLabelDraft.trim() || 'Entrar no Grupo do WhatsApp',
        libertadoresBonusBaseM: safeBase,
        libertadoresBonusStepXM: safeStep,
      });
      setAdminFeedback('Configurações do ADM atualizadas para todos os jogadores!');
      setTimeout(() => setAdminOpen(false), 900);
    } catch (err) {
      setAdminFeedback(err instanceof Error ? err.message : 'Erro ao salvar configuração.');
    } finally {
      setSavingAdmin(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="min-h-screen bg-[#060D09] text-white pb-12 relative overflow-hidden">
      {/* Geometric Emerald Rays matching commercial sports visual */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-[-8%] w-[460px] h-[360px] bg-gradient-to-bl from-[#16EE68]/25 via-emerald-600/5 to-transparent -skew-x-12"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-28 right-[14%] opacity-20 hidden sm:block"
      >
        <Crown className="w-28 h-28 text-[#16EE68]" />
      </div>

      {/* Clean Minimal Top Header (NO personal name or email exposed) */}
      <header className="relative z-20 max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-4 flex items-center justify-between gap-4">
        <div className="leading-none select-none shrink-0">
          <span className="block font-display text-3xl sm:text-4xl font-black italic tracking-tight text-white">
            COPA
          </span>
          <span className="block font-display text-3xl sm:text-4xl font-black italic tracking-tight text-[#16EE68] -mt-1.5">
            MANAGER
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {hasActiveLocalSeason && (
            <button
              type="button"
              onClick={onResumeLocalSeason}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#111915] hover:bg-[#17231D] border border-emerald-400/35 text-emerald-200 text-xs font-bold whitespace-nowrap"
            >
              Voltar à Sala
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={openAdminModal}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shadow"
            >
              <Crown className="w-4 h-4" />
              <span className="hidden sm:inline">Editar Prêmio</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Configurações da conta"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-[#111915] hover:bg-[#18221D] border border-white/10 flex items-center justify-center text-white transition-colors"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Responsive Content */}
      <main className="relative z-20 max-w-5xl mx-auto px-4 sm:px-6 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* LEFT / PRIMARY COLUMN: Exact 3-row Hub Controls from Reference */}
          <div className="lg:col-span-7 space-y-3.5 flex flex-col justify-between">
            {/* Row 1: Two Side-by-Side Square Action Cards */}
            <div className="grid grid-cols-2 gap-3.5">
              <button
                type="button"
                onClick={() =>
                  setExpandedPanel((cur) => (cur === 'BOT' ? 'NONE' : 'BOT'))
                }
                className={`rounded-3xl p-5 sm:p-6 border flex flex-col items-center justify-between text-center gap-4 min-h-[176px] transition-all ${
                  expandedPanel === 'BOT'
                    ? 'bg-[#122019] border-[#16EE68] shadow-lg shadow-emerald-950/60'
                    : 'bg-[#111518] border-white/10 hover:border-white/25'
                }`}
              >
                <div className="w-14 h-14 rounded-2xl bg-white/5 flex items-center justify-center text-white">
                  <Bot className="w-9 h-9" />
                </div>
                <span className="text-sm sm:text-base font-extrabold text-white leading-snug">
                  Jogar com Bots
                </span>
                <span
                  className={`w-10 h-10 rounded-full border flex items-center justify-center transition-colors ${
                    expandedPanel === 'BOT'
                      ? 'bg-[#16EE68] border-[#16EE68] text-slate-950'
                      : 'border-white/20 text-white'
                  }`}
                >
                  <ArrowRight className="w-5 h-5" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCreatedRoomPreview(null);
                  setExpandedPanel((cur) => (cur === 'CREATE' ? 'NONE' : 'CREATE'));
                }}
                className={`rounded-3xl p-5 sm:p-6 border flex flex-col items-center justify-between text-center gap-4 min-h-[176px] transition-all ${
                  expandedPanel === 'CREATE'
                    ? 'bg-[#122019] border-[#16EE68] shadow-lg shadow-emerald-950/60'
                    : 'bg-[#111518] border-white/10 hover:border-white/25'
                }`}
              >
                <div className="w-14 h-14 rounded-2xl bg-white/5 flex items-center justify-center text-white">
                  <Users className="w-9 h-9" />
                </div>
                <span className="text-sm sm:text-base font-extrabold text-white leading-snug">
                  Criar sala e jogar com amigos
                </span>
                <span
                  className={`w-10 h-10 rounded-full border flex items-center justify-center transition-colors ${
                    expandedPanel === 'CREATE'
                      ? 'bg-[#16EE68] border-[#16EE68] text-slate-950'
                      : 'border-white/20 text-white'
                  }`}
                >
                  <ArrowRight className="w-5 h-5" />
                </span>
              </button>
            </div>

            {/* Row 2: Horizontal Card - Entrar em uma sala */}
            <button
              type="button"
              onClick={() => {
                setExpandedPanel((cur) => (cur === 'JOIN' ? 'NONE' : 'JOIN'));
                setTimeout(() => codeInputRef.current?.focus(), 60);
              }}
              className={`w-full rounded-3xl px-5 py-4 border flex items-center justify-between gap-4 text-left transition-all ${
                expandedPanel === 'JOIN'
                  ? 'bg-[#122019] border-[#16EE68]'
                  : 'bg-[#111518] border-white/10 hover:border-white/25'
              }`}
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center text-white shrink-0">
                  <DoorOpen className="w-7 h-7" />
                </div>
                <div className="min-w-0">
                  <p className="text-base font-extrabold text-white truncate">
                    Entrar em uma sala
                  </p>
                  <p className="text-xs text-slate-400 truncate">
                    Digite o código da sala ou veja salas abertas
                  </p>
                </div>
              </div>
              <span className="w-10 h-10 rounded-full border border-white/20 flex items-center justify-center text-white shrink-0">
                <ChevronRight className="w-5 h-5" />
              </span>
            </button>

            {/* Row 3: Direct Invite Code Input + Vivid Green Entrar Button */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleJoinWithCode(inviteCodeInput);
              }}
              className="flex items-stretch gap-2.5"
            >
              <div className="flex-1 flex items-center gap-2.5 rounded-2xl bg-[#111518] border border-white/12 px-4 min-h-[52px] focus-within:border-[#16EE68]">
                <Hash className="w-5 h-5 text-slate-400 shrink-0" />
                <input
                  ref={codeInputRef}
                  type="text"
                  maxLength={6}
                  value={inviteCodeInput}
                  onChange={(e) => {
                    setJoinError(null);
                    setInviteCodeInput(e.target.value.toUpperCase());
                  }}
                  placeholder="Código..."
                  aria-label="Código da sala"
                  className="w-full bg-transparent text-sm sm:text-base font-mono font-bold tracking-wider uppercase text-white placeholder:text-slate-500 placeholder:font-sans placeholder:font-medium placeholder:normal-case placeholder:tracking-normal focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={joiningCode}
                className="min-h-[52px] px-7 sm:px-9 rounded-2xl bg-[#16EE68] hover:bg-[#12D85C] disabled:opacity-60 text-slate-950 font-extrabold text-sm sm:text-base transition-colors whitespace-nowrap shrink-0"
              >
                {joiningCode ? 'Entrando...' : 'Entrar'}
              </button>
            </form>

            {joinError && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs font-semibold text-rose-200">
                {joinError}
              </div>
            )}
          </div>

          {/* RIGHT / BOTTOM COMMERCIAL TROPHY + FALLING CASH SHOWCASE */}
          <div className="lg:col-span-5">
            <div className="relative h-full rounded-3xl overflow-hidden border border-amber-400/35 bg-gradient-to-br from-[#122618] via-[#09120D] to-[#08150E] p-5 sm:p-6 flex flex-col justify-between shadow-2xl min-h-[250px]">
              {/* Diagonal light streak */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 -top-10 w-56 h-72 bg-gradient-to-b from-[#16EE68]/20 to-transparent -skew-x-12"
              />

              {/* Falling Money Bills inside Trophy Card */}
              <div
                aria-hidden="true"
                className="absolute inset-0 overflow-hidden pointer-events-none select-none z-10"
              >
                {heroBills.map((bill) => (
                  <div
                    key={bill.id}
                    className="animate-money-loop absolute top-0"
                    style={{
                      left: `${bill.left}%`,
                      animationDelay: `${bill.delay}s`,
                      ['--fall-duration' as string]: `${bill.duration}s`,
                      ['--drift' as string]: `${bill.drift}px`,
                      ['--spin' as string]: `${bill.spin}deg`,
                    }}
                  >
                    <div className="px-2 py-0.5 rounded bg-emerald-500/90 border border-amber-200/80 text-white font-mono text-[11px] font-black shadow-md">
                      R$
                    </div>
                  </div>
                ))}
              </div>

              <div className="relative z-20 flex items-center gap-4">
                <div className="w-28 h-32 sm:w-32 sm:h-36 rounded-2xl overflow-hidden border border-amber-400/40 bg-black/50 shrink-0 shadow-xl">
                  {!trophyImgFailed ? (
                    <img
                      src={trophyPromoImg}
                      alt="Troféu de premiação"
                      referrerPolicy="no-referrer"
                      onError={() => setTrophyImgFailed(true)}
                      className="w-full h-full object-cover object-center"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-amber-300 bg-emerald-950/80">
                      <Trophy className="w-12 h-12" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-sm sm:text-base font-extrabold text-white leading-snug inline-flex items-start gap-1.5">
                    <span>{adminSettings.prizeHeadline}</span>
                    <Award className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                  </p>

                  <div>
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#16EE68] text-slate-950 text-[11px] font-black uppercase tracking-wide">
                      PRÊMIOS DE ATÉ
                    </span>
                  </div>

                  <p className="font-display text-4xl sm:text-5xl font-black italic tracking-tight leading-none text-white drop-shadow">
                    {adminSettings.prizeButtonValueText}
                  </p>
                </div>
              </div>

              {/* WhatsApp Group CTA (Personalized by Admin) */}
              <div className="relative z-20 pt-4 mt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5">
                {adminSettings.whatsappGroupUrl ? (
                  <a
                    href={adminSettings.whatsappGroupUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#20BD5A] text-slate-950 font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-lg transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4 fill-current shrink-0" />
                    <span className="truncate">
                      {adminSettings.whatsappLabel || 'Entrar no Grupo do WhatsApp'}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                ) : (
                  <p className="text-xs text-slate-300 flex-1">
                    Grupo oficial do WhatsApp em breve no evento.
                  </p>
                )}

                {isAdmin && (
                  <button
                    type="button"
                    onClick={openAdminModal}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-200 text-xs font-extrabold whitespace-nowrap shrink-0"
                  >
                    Personalizar
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* EXPANDED ACTION PANELS (CREATE ROOM / JOIN LIST / BOT PLAY) */}
        {expandedPanel === 'CREATE' && (
          <section className="rounded-3xl border border-emerald-400/35 bg-[#0D1612] p-5 sm:p-7 space-y-5 shadow-xl">
            {createdRoomPreview ? (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-emerald-500/15 border border-emerald-400/40">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#16EE68]">
                      Sala Criada com Sucesso
                    </p>
                    <h4 className="text-xl font-extrabold text-white mt-1">
                      {createdRoomPreview.name}
                    </h4>
                    <p className="text-xs text-slate-200 mt-1">
                      Compartilhe este código para seus amigos entrarem antes do leilão:
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="px-5 py-3 rounded-2xl bg-black/50 border border-amber-300/40 font-mono text-2xl font-black tracking-[0.2em] text-amber-300">
                      {createdRoomPreview.inviteCode}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyCode(createdRoomPreview.inviteCode)}
                      className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-white text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-600" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          Copiar Código
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setCreatedRoomPreview(null)}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl border border-white/15 text-xs font-bold text-slate-300"
                  >
                    Criar Outra Sala
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSelectSession({
                        mode: 'FRIEND_CREATE',
                        remoteRoom: createdRoomPreview,
                        competition: createdRoomPreview.competition,
                        format: createdRoomPreview.format,
                        scheduleMode: createdRoomPreview.scheduleMode,
                        matchDurationMinutes: createdRoomPreview.matchDurationMinutes,
                        marketRule: createdRoomPreview.marketRule,
                        startingBudgetM: createdRoomPreview.startingBudgetM ?? startingBudgetM,
                        teamSize: createdRoomPreview.teamSize ?? teamSize,
                        roomName: createdRoomPreview.name,
                      })
                    }
                    className="min-h-[44px] px-6 py-3 rounded-xl bg-[#16EE68] hover:bg-[#12D85C] text-slate-950 font-extrabold text-sm inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <Sparkles className="w-4 h-4" />
                    Criar Meu Time & Ir para o Leilão
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-extrabold text-white">
                      Configurar Sala para Amigos
                    </h3>
                    <p className="text-xs text-slate-300 mt-0.5">
                      Gere a sala e o código de convite antes de criar seu clube e iniciar o leilão.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExpandedPanel('NONE')}
                    aria-label="Fechar painel"
                    className="min-h-[40px] min-w-[40px] rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {roomFormError && (
                  <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs font-semibold text-rose-200">
                    {roomFormError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Nome da Sala
                    </label>
                    <input
                      type="text"
                      maxLength={48}
                      value={roomName}
                      onChange={(e) => setRoomName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-black/45 border border-white/15 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#16EE68]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Competição & Elencos
                    </label>
                    <select
                      value={competition}
                      onChange={(e) =>
                        setCompetition(e.target.value as 'BRASILEIRAO' | 'CHAMPIONS')
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07110C] border border-white/15 text-sm text-white"
                    >
                      <option value="BRASILEIRAO">Brasileirão</option>
                      <option value="CHAMPIONS">Champions League</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Formato do Torneio
                    </label>
                    <select
                      value={format}
                      onChange={(e) => setFormat(e.target.value as RoomFormat)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07110C] border border-white/15 text-sm text-white"
                    >
                      <option value="PONTOS_CORRIDOS_G4_MATA_MATA">
                        Pontos Corridos + G4 Mata-Mata
                      </option>
                      <option value="PONTOS_CORRIDOS">Pontos Corridos</option>
                      <option value="MATA_MATA">Mata-Mata</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Agenda das Partidas
                    </label>
                    <select
                      value={scheduleMode}
                      onChange={(e) => setScheduleMode(e.target.value as ScheduleMode)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07110C] border border-white/15 text-sm text-white"
                    >
                      <option value="TRAINING_3MIN">Partidas Rápidas (3 em 3 min)</option>
                      <option value="FIXED_TIMES">Horários Fixos (10h, 15h, 19h)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Duração da Partida
                    </label>
                    <select
                      value={duration}
                      onChange={(e) => setDuration(Number(e.target.value) as 3 | 5 | 10)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07110C] border border-white/15 text-sm text-white"
                    >
                      <option value={3}>3 minutos</option>
                      <option value={5}>5 minutos</option>
                      <option value={10}>10 minutos</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Máximo de Técnicos
                    </label>
                    <select
                      value={maxPlayers}
                      onChange={(e) => setMaxPlayers(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07110C] border border-white/15 text-sm text-white"
                    >
                      {[2, 4, 6, 8, 10, 12].map((n) => (
                        <option key={n} value={n}>
                          Até {n} técnicos
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Mercado de Transferências
                    </label>
                    <select
                      value={marketRule}
                      onChange={(e) => setMarketRule(e.target.value as MarketRule)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07110C] border border-white/15 text-sm text-white"
                    >
                      <option value="ALWAYS_OPEN">Sempre Aberto</option>
                      <option value="EVERY_3_ROUNDS_20_TO_09">A cada 3 rodadas (20h–09h)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Caixa Inicial dos Clubes
                    </label>
                    <select
                      value={startingBudgetM}
                      onChange={(e) => setStartingBudgetM(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07110C] border border-white/15 text-sm font-semibold text-emerald-300"
                    >
                      <option value={180}>R$ 180M (Clássico)</option>
                      <option value={300}>R$ 300M (Equilibrado)</option>
                      <option value={500}>R$ 500M (Padrão)</option>
                      <option value={750}>R$ 750M (Milionário)</option>
                      <option value={1000}>R$ 1.000M (1 Bilhão)</option>
                      <option value={1500}>R$ 1.500M (Modo Livre)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Modalidade em Campo
                    </label>
                    <select
                      value={teamSize}
                      onChange={(e) => setTeamSize(Number(e.target.value) as TeamSizeMode)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07110C] border border-white/15 text-sm font-semibold text-amber-300"
                    >
                      <option value={11}>11v11 (10 linha + 1 gol · Leilão 12x)</option>
                      <option value={5}>5v5 (4 linha + 1 gol · Leilão 4x)</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2 lg:col-span-1 flex items-center pt-4">
                    <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={isPublic}
                        onChange={(e) => setIsPublic(e.target.checked)}
                        className="rounded border-white/30 bg-black/40 text-emerald-500"
                      />
                      <span>
                        Listar sala publicamente (desmarque para entrar apenas por código)
                      </span>
                    </label>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={creatingRoom}
                    onClick={() => void handleCreateFriendRoom()}
                    className="min-h-[46px] px-6 py-3 rounded-xl bg-[#16EE68] hover:bg-[#12D85C] disabled:opacity-60 text-slate-950 font-extrabold text-sm inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <Users className="w-4 h-4" />
                    {creatingRoom ? 'Criando Sala...' : 'Gerar Sala & Código de Convite'}
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {expandedPanel === 'JOIN' && (
          <section className="rounded-3xl border border-emerald-400/35 bg-[#0D1612] p-5 sm:p-7 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-extrabold text-white">
                Salas Abertas & Suas Salas
              </h3>
              <button
                type="button"
                onClick={() => setExpandedPanel('NONE')}
                aria-label="Fechar lista de salas"
                className="min-h-[40px] min-w-[40px] rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {availableRooms.length === 0 ? (
              <p className="text-xs text-slate-400">
                Nenhuma sala aberta encontrada no momento. Digite o código de 6 caracteres acima ou crie uma nova sala para seus amigos!
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {availableRooms.map((r) => {
                  const alreadyMember = r.memberUids.includes(firebaseUser.uid);
                  return (
                    <div
                      key={r.roomId}
                      className="rounded-2xl border border-white/15 bg-black/35 p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                          <span className="text-[#16EE68]">
                            {r.competition === 'CHAMPIONS' ? 'Champions' : 'Brasileirão'} ·{' '}
                            {r.matchDurationMinutes} min
                          </span>
                          <span className="font-mono text-amber-300">{r.inviteCode}</span>
                        </div>
                        <p className="text-base font-extrabold text-white mt-1 truncate">
                          {r.name}
                        </p>
                        <p className="text-xs text-slate-300 mt-0.5 tabular-nums">
                          {r.memberCount}/{r.maxPlayers} técnicos · {r.teamSize === 5 ? '5v5 (4+1)' : '11v11'} · Caixa R$ {r.startingBudgetM ?? 500}M
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={joiningCode}
                        onClick={() => void handleJoinWithCode(r.inviteCode)}
                        className="w-full min-h-[44px] py-2 rounded-xl bg-[#16EE68] hover:bg-[#12D85C] text-slate-950 text-xs font-extrabold whitespace-nowrap"
                      >
                        {alreadyMember ? 'Entrar & Criar Meu Time' : 'Participar da Sala'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {expandedPanel === 'BOT' && (
          <section className="rounded-3xl border border-emerald-400/35 bg-[#0D1612] p-5 sm:p-7 space-y-5 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-extrabold text-white">
                  Jogar Aleatório com Treinadores Bot
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Enfrente 11 clubes gerenciados por IA, monte seu clube e dispute o leilão completo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpandedPanel('NONE')}
                aria-label="Fechar painel bots"
                className="min-h-[40px] min-w-[40px] rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Campeonato
                </label>
                <select
                  value={botCompetition}
                  onChange={(e) =>
                    setBotCompetition(e.target.value as 'BRASILEIRAO' | 'CHAMPIONS')
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#07110C] border border-white/15 text-sm text-white"
                >
                  <option value="BRASILEIRAO">Brasileirão (6 Salas + Libertadores)</option>
                  <option value="CHAMPIONS">Champions League</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Duração da Partida 2.5D
                </label>
                <select
                  value={botDuration}
                  onChange={(e) => setBotDuration(Number(e.target.value) as 3 | 5 | 10)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#07110C] border border-white/15 text-sm text-white"
                >
                  <option value={3}>3 minutos (Treino rápido)</option>
                  <option value={5}>5 minutos</option>
                  <option value={10}>10 minutos</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Caixa Inicial dos Clubes
                </label>
                <select
                  value={botStartingBudgetM}
                  onChange={(e) => setBotStartingBudgetM(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#07110C] border border-white/15 text-sm font-semibold text-emerald-300"
                >
                  <option value={180}>R$ 180M (Clássico)</option>
                  <option value={300}>R$ 300M (Equilibrado)</option>
                  <option value={500}>R$ 500M (Padrão)</option>
                  <option value={750}>R$ 750M (Milionário)</option>
                  <option value={1000}>R$ 1.000M (1 Bilhão)</option>
                  <option value={1500}>R$ 1.500M (Modo Livre)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Modalidade em Campo
                </label>
                <select
                  value={botTeamSize}
                  onChange={(e) => setBotTeamSize(Number(e.target.value) as TeamSizeMode)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#07110C] border border-white/15 text-sm font-semibold text-amber-300"
                >
                  <option value={11}>11v11 (10 linha + 1 gol · Leilão 12x)</option>
                  <option value={5}>5v5 (4 linha + 1 gol · Leilão 4x)</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() =>
                  onSelectSession({
                    mode: 'BOT_RANDOM',
                    competition: botCompetition,
                    format: 'PONTOS_CORRIDOS_G4_MATA_MATA',
                    scheduleMode: 'TRAINING_3MIN',
                    matchDurationMinutes: botDuration,
                    marketRule: 'ALWAYS_OPEN',
                    startingBudgetM: botStartingBudgetM,
                    teamSize: botTeamSize,
                    roomName:
                      botCompetition === 'CHAMPIONS'
                        ? 'Champions vs Bots'
                        : 'Sala 1 · Treino Brasileirão',
                  })
                }
                className="min-h-[46px] px-6 py-3 rounded-xl bg-[#16EE68] hover:bg-[#12D85C] text-slate-950 font-extrabold text-sm inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Bot className="w-5 h-5" />
                Iniciar vs Bots → Criar Time
              </button>
            </div>
          </section>
        )}
      </main>

      {/* SETTINGS MODAL (NO PERSONAL EMAIL / NAME SHOWN) */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSettingsOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#0F1713] border border-white/15 p-5 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-1">
              <h3 className="text-base font-extrabold text-white">Opções</h3>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label="Fechar opções"
                className="min-h-[38px] min-w-[38px] rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={openAdminModal}
                className="w-full min-h-[46px] px-4 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs inline-flex items-center justify-between"
              >
                <span className="inline-flex items-center gap-2">
                  <Crown className="w-4 h-4" />
                  Painel ADM · Prêmio & WhatsApp
                </span>
                <ChevronRight className="w-4 h-4" />
              </button>
            )}

            {hasActiveLocalSeason && (
              <button
                type="button"
                onClick={() => {
                  setSettingsOpen(false);
                  onResumeLocalSeason();
                }}
                className="w-full min-h-[46px] px-4 py-3 rounded-2xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-200 font-bold text-xs inline-flex items-center justify-between"
              >
                <span>Voltar à Sala Atual</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setSettingsOpen(false);
                void signOutUser();
              }}
              className="w-full min-h-[46px] px-4 py-3 rounded-2xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-200 font-bold text-xs inline-flex items-center justify-between"
            >
              <span className="inline-flex items-center gap-2">
                <LogOut className="w-4 h-4" />
                Sair / Trocar Conta
              </span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* EXCLUSIVE ADMIN MODAL (silently restricted to verified admin account) */}
      {adminOpen && isAdmin && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setAdminOpen(false)}
        >
          <form
            onSubmit={handleSaveAdminPromo}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-[#0D1A14] border border-amber-400/40 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-amber-300" />
                <h3 className="text-lg font-extrabold text-white">
                  Configurar Prêmio & Grupo WhatsApp
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAdminOpen(false)}
                aria-label="Fechar painel ADM"
                className="min-h-[38px] min-w-[38px] rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {adminFeedback && (
              <div className="p-3 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-xs font-semibold text-emerald-100">
                {adminFeedback}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Valor em Prêmio (destaque)
                </label>
                <input
                  type="text"
                  maxLength={40}
                  required
                  value={prizeValueDraft}
                  onChange={(e) => setPrizeValueDraft(e.target.value)}
                  placeholder="Ex: R$ 1.000,00"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/45 border border-white/20 text-sm font-mono font-bold text-amber-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Chamada do Evento
                </label>
                <input
                  type="text"
                  maxLength={100}
                  required
                  value={prizeHeadlineDraft}
                  onChange={(e) => setPrizeHeadlineDraft(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/45 border border-white/20 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Link do Grupo do WhatsApp (https://...)
                </label>
                <input
                  type="url"
                  maxLength={240}
                  value={whatsappUrlDraft}
                  onChange={(e) => setWhatsappUrlDraft(e.target.value)}
                  placeholder="https://chat.whatsapp.com/..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/45 border border-white/20 text-sm text-emerald-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Texto do Botão WhatsApp
                </label>
                <input
                  type="text"
                  maxLength={50}
                  required
                  value={whatsappLabelDraft}
                  onChange={(e) => setWhatsappLabelDraft(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/45 border border-white/20 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Bônus Base Liberta (M)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={libBaseDraft}
                    onChange={(e) => setLibBaseDraft(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/45 border border-white/20 text-sm font-mono font-bold text-emerald-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Extra por Posição G-4 (M)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={libStepDraft}
                    onChange={(e) => setLibStepDraft(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/45 border border-white/20 text-sm font-mono font-bold text-emerald-300"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdminOpen(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-white/15 text-xs font-bold text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingAdmin}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#16EE68] hover:bg-[#12D85C] disabled:opacity-60 text-slate-950 text-xs font-extrabold whitespace-nowrap"
              >
                {savingAdmin ? 'Salvando...' : 'Salvar e Publicar'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
