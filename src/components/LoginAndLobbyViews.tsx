import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Bot,
  Check,
  Copy,
  Crown,
  ExternalLink,
  KeyRound,
  LogIn,
  LogOut,
  MessageCircle,
  Plus,
  Shield,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import trophyPromoImg from '../assets/images/trophy_promo_gold_1797100916113.jpg';
import {
  ADMIN_EMAIL,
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
  UserProfile,
} from '../types/game';
import { validateCleanName } from '../utils/profanityFilter';

interface LoginViewProps {
  loadingAuth: boolean;
}

export const LoginView: React.FC<LoginViewProps> = ({ loadingAuth }) => {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    <div className="min-h-screen bg-[#05140E] text-white flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      <div
        aria-hidden="true"
        className="absolute -top-40 left-1/2 -translate-x-1/2 w-[720px] h-[420px] rounded-full bg-emerald-500/15 blur-3xl pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-32 right-10 w-[420px] h-[320px] rounded-full bg-amber-400/10 blur-3xl pointer-events-none"
      />

      <div className="relative w-full max-w-4xl rounded-3xl border border-emerald-500/25 bg-[#091D15]/95 shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-6 relative min-h-[280px] sm:min-h-[360px] flex flex-col justify-between p-6 sm:p-8 bg-gradient-to-br from-[#06291C] via-[#041811] to-[#08121E]">
          <div className="relative z-10 flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950 flex items-center justify-center shadow-lg">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-white">CopaManager</h1>
              <p className="text-xs text-emerald-200/80">
                Futebol Manager Online · Salas & Leilão 2.5D
              </p>
            </div>
          </div>

          <div className="relative z-10 my-5 rounded-2xl overflow-hidden border border-amber-400/30 shadow-xl bg-black/40">
            <img
              src={trophyPromoImg}
              alt="Troféu oficial CopaManager"
              className="w-full h-52 sm:h-60 object-cover object-center"
            />
          </div>

          <p className="relative z-10 text-xs text-emerald-100/80 leading-relaxed">
            Faça login para acessar as salas com amigos, partidas contra treinadores bot, leilão de elencos e premiação oficial da liga.
          </p>
        </div>

        <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-center space-y-6 bg-[#0B1914]">
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
              Acesso Exclusivo de Técnicos
            </p>
            <h2 className="text-3xl font-extrabold leading-tight text-white">
              Entre para criar ou entrar em uma sala.
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Depois do login você escolhe entre jogar com amigos em salas por código ou enfrentar treinadores bot antes de montar seu time e ir ao leilão.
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
            className="w-full py-4 px-5 rounded-2xl bg-white hover:bg-emerald-50 disabled:opacity-60 text-slate-950 font-extrabold text-sm inline-flex items-center justify-center gap-3 shadow-lg transition-colors whitespace-nowrap"
          >
            <LogIn className="w-5 h-5 text-emerald-700" />
            {loadingAuth
              ? 'Verificando sessão...'
              : signingIn
              ? 'Conectando com Google...'
              : 'Entrar com Google'}
          </button>

          <div className="pt-4 border-t border-white/10 space-y-2 text-xs text-slate-400">
            <p className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
              Conta Google salva seu código de técnico e acesso às salas multiplayer.
            </p>
            <p className="flex items-center gap-2">
              <Crown className="w-4 h-4 text-amber-400 shrink-0" />
              Prêmio em destaque e grupo oficial do WhatsApp atualizados em tempo real.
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
  const [activeMode, setActiveMode] = useState<'CREATE' | 'JOIN' | 'BOT'>('CREATE');

  // Create Friend Room form state
  const [roomName, setRoomName] = useState('Copa dos Amigos');
  const [competition, setCompetition] = useState<'BRASILEIRAO' | 'CHAMPIONS'>('BRASILEIRAO');
  const [format, setFormat] = useState<RoomFormat>('PONTOS_CORRIDOS_G4_MATA_MATA');
  const [scheduleMode, setScheduleMode] = useState<ScheduleMode>('TRAINING_3MIN');
  const [duration, setDuration] = useState<3 | 5 | 10>(3);
  const [marketRule, setMarketRule] = useState<MarketRule>('ALWAYS_OPEN');
  const [maxPlayers, setMaxPlayers] = useState(12);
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

  // Admin editor (only visible to guhzin75@gmail.com)
  const [adminOpen, setAdminOpen] = useState(false);
  const [prizeValueDraft, setPrizeValueDraft] = useState(adminSettings.prizeButtonValueText);
  const [prizeHeadlineDraft, setPrizeHeadlineDraft] = useState(adminSettings.prizeHeadline);
  const [whatsappUrlDraft, setWhatsappUrlDraft] = useState(adminSettings.whatsappGroupUrl);
  const [whatsappLabelDraft, setWhatsappLabelDraft] = useState(adminSettings.whatsappLabel);
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [adminFeedback, setAdminFeedback] = useState<string | null>(null);

  const openAdminModal = () => {
    setPrizeValueDraft(adminSettings.prizeButtonValueText);
    setPrizeHeadlineDraft(adminSettings.prizeHeadline);
    setWhatsappUrlDraft(adminSettings.whatsappGroupUrl);
    setWhatsappLabelDraft(adminSettings.whatsappLabel);
    setAdminFeedback(null);
    setAdminOpen(true);
  };

  const heroBills = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => ({
        id: i,
        left: ((i * 6.3) % 92) + 3,
        delay: (i % 5) * 0.75,
        duration: 3.4 + (i % 4) * 0.55,
        drift: (i % 2 === 0 ? 1 : -1) * (16 + (i % 4) * 10),
        spin: (i % 2 === 0 ? 1 : -1) * (140 + (i % 4) * 65),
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
        roomName: r.name,
      });
    } catch (err) {
      setJoinError(
        err instanceof Error ? err.message : 'Erro ao entrar na sala.'
      );
    } finally {
      setJoiningCode(false);
    }
  };

  const handleSaveAdminPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminFeedback(null);
    const urlCheck = normalizeHttpsUrl(whatsappUrlDraft);
    if (!urlCheck.valid) {
      setAdminFeedback(urlCheck.error || 'URL inválida.');
      return;
    }
    setSavingAdmin(true);
    try {
      await saveAppConfig(firebaseUser, {
        prizeValueText: prizeValueDraft.trim() || 'R$ 500,00',
        prizeHeadline:
          prizeHeadlineDraft.trim() || 'Concorra ao prêmio oficial da temporada no CopaManager',
        whatsappGroupUrl: urlCheck.value,
        whatsappLabel: whatsappLabelDraft.trim() || 'Entrar no Grupo do WhatsApp',
        libertadoresBonusBaseM: adminSettings.libertadoresBonusBaseM,
        libertadoresBonusStepXM: adminSettings.libertadoresBonusStepXM,
      });
      onAdminSavedLocal({
        ...adminSettings,
        prizeButtonValueText: prizeValueDraft.trim() || 'R$ 500,00',
        prizeHeadline:
          prizeHeadlineDraft.trim() || 'Concorra ao prêmio oficial da temporada no CopaManager',
        whatsappGroupUrl: urlCheck.value,
        whatsappLabel: whatsappLabelDraft.trim() || 'Entrar no Grupo do WhatsApp',
      });
      setAdminFeedback('Prêmio e link do WhatsApp salvos para todos os jogadores!');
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
      // clipboard fallback ignored
    }
  };

  return (
    <div className="min-h-screen bg-[#06140F] text-white pb-12">
      {/* Top User Bar */}
      <header className="border-b border-white/10 bg-[#05100C]/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-base font-extrabold tracking-tight text-white truncate">
                CopaManager
              </p>
              <p className="text-[11px] text-emerald-300/80 truncate">
                {userProfile.name} · {firebaseUser.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasActiveLocalSeason && (
              <button
                type="button"
                onClick={onResumeLocalSeason}
                className="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs font-bold whitespace-nowrap"
              >
                Voltar à Sala Atual
              </button>
            )}

            {isAdmin && (
              <button
                type="button"
                onClick={openAdminModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold whitespace-nowrap shadow"
              >
                <Crown className="w-4 h-4" />
                Editar Prêmio & WhatsApp
              </button>
            )}

            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/15 hover:bg-white/10 text-xs font-bold text-slate-200 whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-7">
        {/* COMMERCIAL TROPHY & FALLING MONEY SHOWCASE */}
        <section className="relative rounded-3xl overflow-hidden border border-amber-400/35 bg-gradient-to-br from-[#07291B] via-[#041710] to-[#0B1524] shadow-2xl">
          {/* Falling Money Animation inside Hero */}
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
                <div className="px-2.5 py-1 rounded bg-emerald-500/90 border border-emerald-200/80 text-white font-mono text-xs font-black shadow-lg">
                  R$
                </div>
              </div>
            ))}
          </div>

          <div className="relative z-20 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center p-6 sm:p-9">
            {/* Left Commercial Copy & Giant Prize */}
            <div className="lg:col-span-7 space-y-5">
              <div className="space-y-1.5">
                <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-emerald-300">
                  Premiação Oficial da Temporada
                </p>
                <p className="text-sm sm:text-base font-semibold text-amber-100/90">
                  {adminSettings.prizeHeadline}
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-sm sm:text-base font-black uppercase tracking-[0.18em] text-amber-300">
                  VALOR:
                </p>
                <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-black tracking-tight leading-none text-transparent bg-clip-text bg-gradient-to-b from-amber-100 via-amber-300 to-yellow-500 drop-shadow">
                  {adminSettings.prizeButtonValueText}
                </h1>
                <p className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-white">
                  EM PRÊMIO
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {adminSettings.whatsappGroupUrl ? (
                  <a
                    href={adminSettings.whatsappGroupUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2.5 px-6 py-4 rounded-2xl bg-[#25D366] hover:bg-[#20BD5A] text-slate-950 font-extrabold text-sm sm:text-base shadow-xl shadow-emerald-950/50 transition-transform hover:scale-[1.02] whitespace-nowrap"
                  >
                    <MessageCircle className="w-5 h-5 fill-current" />
                    {adminSettings.whatsappLabel || 'Entrar no Grupo do WhatsApp'}
                    <ExternalLink className="w-4 h-4" />
                  </a>
                ) : (
                  <div className="px-4 py-3 rounded-2xl bg-white/10 border border-white/15 text-xs text-slate-200">
                    Grupo oficial do WhatsApp será disponibilizado pelo administrador ({ADMIN_EMAIL}).
                  </div>
                )}

                {isAdmin && (
                  <button
                    type="button"
                    onClick={openAdminModal}
                    className="inline-flex items-center gap-2 px-4 py-3.5 rounded-2xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-200 text-xs font-extrabold whitespace-nowrap"
                  >
                    <Crown className="w-4 h-4" />
                    Personalizar Valor & WhatsApp
                  </button>
                )}
              </div>
            </div>

            {/* Right Commercial Trophy Showcase */}
            <div className="lg:col-span-5 flex justify-center">
              <div className="relative w-full max-w-sm rounded-3xl p-2 bg-gradient-to-b from-amber-300/50 via-amber-500/20 to-emerald-500/20 shadow-2xl">
                <div className="relative rounded-[20px] overflow-hidden bg-black">
                  <img
                    src={trophyPromoImg}
                    alt="Troféu dourado de premiação CopaManager"
                    className="w-full h-64 sm:h-72 object-cover object-center"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent p-4 flex items-center justify-between">
                    <div>
                      <p className="text-[11px] uppercase tracking-widest font-bold text-amber-300">
                        Troféu dos Campeões
                      </p>
                      <p className="text-sm font-extrabold text-white">
                        Campeão da Liga + Prêmio
                      </p>
                    </div>
                    <Trophy className="w-7 h-7 text-amber-300 shrink-0" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* STEP 2: CHOOSE PLAY MODE BEFORE CLUB CREATION & AUCTION */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-400">
                Passo 1 · Escolha como jogar (antes de criar time e ir ao leilão)
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-0.5">
                Salas com Amigos ou Treinadores Bot
              </h2>
            </div>
          </div>

          {/* 3 Primary Mode Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => {
                setActiveMode('CREATE');
                setCreatedRoomPreview(null);
              }}
              className={`rounded-2xl p-5 text-left border transition-all ${
                activeMode === 'CREATE'
                  ? 'bg-emerald-950/90 border-emerald-400 shadow-lg shadow-emerald-950/60'
                  : 'bg-[#0C1D16] border-white/10 hover:border-emerald-400/50'
              }`}
            >
              <div className="w-11 h-11 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center mb-3">
                <Plus className="w-6 h-6" />
              </div>
              <h3 className="text-base font-extrabold text-white">
                Criar Sala e Jogar com Amigos
              </h3>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                Gere um código de 6 dígitos, compartilhe com seus amigos e partam juntos para criar o time e o leilão.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveMode('JOIN')}
              className={`rounded-2xl p-5 text-left border transition-all ${
                activeMode === 'JOIN'
                  ? 'bg-emerald-950/90 border-emerald-400 shadow-lg shadow-emerald-950/60'
                  : 'bg-[#0C1D16] border-white/10 hover:border-emerald-400/50'
              }`}
            >
              <div className="w-11 h-11 rounded-xl bg-amber-400/20 text-amber-300 flex items-center justify-center mb-3">
                <KeyRound className="w-6 h-6" />
              </div>
              <h3 className="text-base font-extrabold text-white">
                Entrar em uma Sala
              </h3>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                Digite o código de convite de um amigo ou escolha uma sala aberta para entrar antes do leilão.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveMode('BOT')}
              className={`rounded-2xl p-5 text-left border transition-all ${
                activeMode === 'BOT'
                  ? 'bg-emerald-950/90 border-emerald-400 shadow-lg shadow-emerald-950/60'
                  : 'bg-[#0C1D16] border-white/10 hover:border-emerald-400/50'
              }`}
            >
              <div className="w-11 h-11 rounded-xl bg-sky-500/20 text-sky-300 flex items-center justify-center mb-3">
                <Bot className="w-6 h-6" />
              </div>
              <h3 className="text-base font-extrabold text-white">
                Jogar Aleatório com Treinadores Bot
              </h3>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                Entre imediatamente em uma liga completa contra 11 técnicos controlados por IA, crie seu time e vá ao leilão.
              </p>
            </button>
          </div>

          {/* Active Mode Panel */}
          <div className="rounded-3xl border border-white/15 bg-[#0A1A14] p-5 sm:p-7">
            {activeMode === 'CREATE' && (
              <>
                {createdRoomPreview ? (
                  <div className="space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-emerald-500/15 border border-emerald-400/40">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                          Sala Criada com Sucesso!
                        </p>
                        <h4 className="text-xl font-extrabold text-white mt-1">
                          {createdRoomPreview.name}
                        </h4>
                        <p className="text-xs text-slate-200 mt-1">
                          Envie este código para seus amigos entrarem antes do leilão:
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="px-5 py-3 rounded-2xl bg-black/50 border border-amber-300/40 font-mono text-2xl font-black tracking-[0.2em] text-amber-300">
                          {createdRoomPreview.inviteCode}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyCode(createdRoomPreview.inviteCode)}
                          className="px-4 py-3 rounded-2xl bg-white text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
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
                        className="px-4 py-3 rounded-xl border border-white/15 text-xs font-bold text-slate-300"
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
                            roomName: createdRoomPreview.name,
                          })
                        }
                        className="px-6 py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm inline-flex items-center gap-2 whitespace-nowrap"
                      >
                        <Sparkles className="w-4 h-4" />
                        Criar Meu Time & Ir para o Leilão
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-5">
                    <div>
                      <h4 className="text-lg font-extrabold text-white">
                        Configurar Sala para Amigos
                      </h4>
                      <p className="text-xs text-slate-300 mt-0.5">
                        Você gera a sala primeiro, recebe o código para convidar amigos e em seguida cria seu time para o leilão.
                      </p>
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
                          className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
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
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#07130E] border border-white/15 text-sm text-white"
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
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#07130E] border border-white/15 text-sm text-white"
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
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#07130E] border border-white/15 text-sm text-white"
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
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#07130E] border border-white/15 text-sm text-white"
                        >
                          <option value={3}>3 minutos</option>
                          <option value={5}>5 minutos</option>
                          <option value={10}>10 minutos</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          Regra do Mercado
                        </label>
                        <select
                          value={marketRule}
                          onChange={(e) => setMarketRule(e.target.value as MarketRule)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#07130E] border border-white/15 text-sm text-white"
                        >
                          <option value="ALWAYS_OPEN">Mercado Sempre Aberto</option>
                          <option value="EVERY_3_ROUNDS_20_TO_09">
                            A cada 3 rodadas (20h–09h)
                          </option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          Máximo de Técnicos
                        </label>
                        <select
                          value={maxPlayers}
                          onChange={(e) => setMaxPlayers(Number(e.target.value))}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#07130E] border border-white/15 text-sm text-white"
                        >
                          {[2, 4, 6, 8, 10, 12].map((n) => (
                            <option key={n} value={n}>
                              Até {n} técnicos
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-2 flex items-center pt-5">
                        <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={isPublic}
                            onChange={(e) => setIsPublic(e.target.checked)}
                            className="rounded border-white/30 bg-black/40 text-emerald-500"
                          />
                          <span>
                            Exibir sala na lista pública (desmarque para entrar somente pelo código)
                          </span>
                        </label>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={creatingRoom}
                        onClick={() => void handleCreateFriendRoom()}
                        className="px-6 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-extrabold text-sm inline-flex items-center gap-2 whitespace-nowrap"
                      >
                        <Users className="w-4 h-4" />
                        {creatingRoom ? 'Criando Sala...' : 'Gerar Sala & Código de Convite'}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {activeMode === 'JOIN' && (
              <div className="space-y-6">
                <div className="space-y-3">
                  <h4 className="text-lg font-extrabold text-white">
                    Entrar com Código da Sala
                  </h4>
                  {joinError && (
                    <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs font-semibold text-rose-200">
                      {joinError}
                    </div>
                  )}
                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      type="text"
                      maxLength={6}
                      value={inviteCodeInput}
                      onChange={(e) => setInviteCodeInput(e.target.value.toUpperCase())}
                      placeholder="Ex: A7K9P2"
                      className="sm:w-64 px-4 py-3 rounded-xl bg-black/45 border border-white/20 font-mono text-lg font-bold tracking-[0.2em] uppercase text-amber-300 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
                    />
                    <button
                      type="button"
                      disabled={joiningCode}
                      onClick={() => void handleJoinWithCode(inviteCodeInput)}
                      className="px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-extrabold text-sm whitespace-nowrap"
                    >
                      {joiningCode ? 'Entrando...' : 'Entrar pelo Código'}
                    </button>
                  </div>
                </div>

                <div className="pt-4 border-t border-white/10 space-y-3">
                  <h4 className="text-sm font-extrabold uppercase tracking-wider text-emerald-300">
                    Salas Abertas & Suas Salas
                  </h4>
                  {availableRooms.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Nenhuma sala pública aberta no momento. Crie uma sala ao lado ou peça o código de 6 dígitos para seu amigo!
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      {availableRooms.map((r) => {
                        const alreadyMember = r.memberUids.includes(firebaseUser.uid);
                        return (
                          <div
                            key={r.roomId}
                            className="rounded-2xl border border-white/15 bg-black/30 p-4 flex flex-col justify-between gap-3"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                                <span className="text-emerald-300">
                                  {r.competition === 'CHAMPIONS' ? 'Champions' : 'Brasileirão'} ·{' '}
                                  {r.matchDurationMinutes} min
                                </span>
                                <span className="font-mono text-amber-300">{r.inviteCode}</span>
                              </div>
                              <p className="text-base font-extrabold text-white mt-1 truncate">
                                {r.name}
                              </p>
                              <p className="text-xs text-slate-300 mt-0.5">
                                Anfitrião: {r.hostName} · {r.memberCount}/{r.maxPlayers} técnicos
                              </p>
                            </div>

                            <button
                              type="button"
                              disabled={joiningCode}
                              onClick={() => void handleJoinWithCode(r.inviteCode)}
                              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold whitespace-nowrap"
                            >
                              {alreadyMember ? 'Entrar & Criar Meu Time' : 'Participar desta Sala'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeMode === 'BOT' && (
              <div className="space-y-5">
                <div>
                  <h4 className="text-lg font-extrabold text-white">
                    Partida Aleatória com Treinadores Bot
                  </h4>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Você enfrenta 11 técnicos controlados por IA na hora, cria seu clube e disputa o leilão completo antes da temporada.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Campeonato
                    </label>
                    <select
                      value={botCompetition}
                      onChange={(e) =>
                        setBotCompetition(e.target.value as 'BRASILEIRAO' | 'CHAMPIONS')
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07130E] border border-white/15 text-sm text-white"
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
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07130E] border border-white/15 text-sm text-white"
                    >
                      <option value={3}>3 minutos (Treino rápido)</option>
                      <option value={5}>5 minutos</option>
                      <option value={10}>10 minutos</option>
                    </select>
                  </div>
                </div>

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
                      roomName:
                        botCompetition === 'CHAMPIONS'
                          ? 'Champions vs Bots'
                          : 'Sala 1 · Treino Brasileirão',
                    })
                  }
                  className="px-6 py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Bot className="w-5 h-5" />
                  Jogar Aleatório vs Bots → Criar Time
                </button>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* EXCLUSIVE ADMIN MODAL (guhzin75@gmail.com only) */}
      {adminOpen && isAdmin && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setAdminOpen(false)}
        >
          <form
            onSubmit={handleSaveAdminPromo}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-[#0B1C15] border border-amber-400/40 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-amber-300" />
                <h3 className="text-lg font-extrabold text-white">
                  Configurar Prêmio & Grupo WhatsApp
                </h3>
              </div>
              <span className="text-[11px] font-mono text-amber-200">{ADMIN_EMAIL}</span>
            </div>

            {adminFeedback && (
              <div className="p-3 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-xs font-semibold text-emerald-100">
                {adminFeedback}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Valor em Prêmio (destaque gigante)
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
                  Chamada Publicitária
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
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdminOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-white/15 text-xs font-bold text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingAdmin}
                className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 text-xs font-extrabold whitespace-nowrap"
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
