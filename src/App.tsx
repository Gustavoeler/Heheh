import React, { useEffect, useRef, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import {
  Calendar,
  Crown,
  Gavel,
  Home,
  Layers,
  LogOut,
  Menu,
  Palette,
  Play,
  Store,
  Table2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { AuctionView } from './components/AuctionView';
import { ClubCrest } from './components/ClubCrest';
import { CrestKitStudioView } from './components/CrestKitStudioView';
import { FirestoreErrorBoundary } from './components/FirestoreErrorBoundary';
import { HomeView } from './components/HomeView';
import { LibertadoresView } from './components/LibertadoresView';
import {
  LobbyHubView,
  LoginView,
  SelectedRoomSession,
} from './components/LoginAndLobbyViews';
import { MarketView } from './components/MarketView';
import { Match25DView } from './components/Match25DView';
import { MatchesView } from './components/MatchesView';
import { MoneyRainOverlay } from './components/MoneyRainOverlay';
import { OnboardingWizard } from './components/OnboardingWizard';
import { AdminOwnerView, RoomsView } from './components/RoomsAndAdminViews';
import { SquadTacticsView } from './components/SquadTacticsView';
import { TableView } from './components/TableView';
import {
  RemoteRoomDoc,
  auth,
  isVerifiedAdminUser,
  saveAppConfig,
  signOutUser,
  subscribeAppConfig,
  subscribeMyRooms,
  subscribePublicRooms,
  syncUserProfileDocs,
  updateRemoteRoomStatus,
  updateRoomMemberClub,
} from './lib/firebase';
import {
  AdminSettings,
  Club,
  ClubIdentity,
  LibertadoresMatch,
  LibertadoresState,
  MainTab,
  MarketListing,
  MatchEvent,
  MatchFixture,
  Player,
  Room,
  SubView,
  UserProfile,
} from './types/game';
import {
  DEFAULT_ADMIN_SETTINGS,
  DEFAULT_USER_IDENTITY,
  advanceLibertadoresKnockout,
  advanceRoomRound,
  applyLibertadoresMatchResult,
  applyMatchResultToRoom,
  autoSetLineup,
  buildLibertadoresFromRooms,
  createInitialRooms,
  createRoom,
  fillRemainingSquadIfNeeded,
  isMarketOpenForRoom,
  simulateLibertadoresGroups,
  simulateToEndOfRoom,
} from './utils/engine';
import { formatMoneyM, generateUserCode, uid } from './utils/formatters';

interface PersistedState {
  hasJoinedSeason: boolean;
  userProfile: UserProfile;
  userClubIdentity: ClubIdentity;
  rooms: Room[];
  activeRoomId: string;
  libertadores: LibertadoresState;
  adminSettings: AdminSettings;
}

const STORAGE_KEY = 'copamanager_state_v3';

function createFreshState(
  profile?: UserProfile,
  identity?: ClubIdentity,
  hasJoinedSeason = false
): PersistedState {
  const userProfile: UserProfile = profile ?? {
    name: 'Técnico Campeão',
    userCode: 'CM-7429-BR',
    isOwner: false,
    email: '',
  };
  const userClubIdentity = identity ?? DEFAULT_USER_IDENTITY;
  const rooms = createInitialRooms(userClubIdentity, userProfile);

  return {
    hasJoinedSeason,
    userProfile,
    userClubIdentity,
    rooms,
    activeRoomId: rooms[0].id,
    libertadores: {
      active: false,
      phase: 'WAITING_QUALIFIERS',
      groups: [],
      groupMatches: [],
      knockoutMatches: [],
      champion: null,
    },
    adminSettings: DEFAULT_ADMIN_SETTINGS,
  };
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedState;
      if (parsed && Array.isArray(parsed.rooms) && parsed.rooms.length > 0) {
        return {
          ...parsed,
          adminSettings: {
            ...DEFAULT_ADMIN_SETTINGS,
            ...(parsed.adminSettings || {}),
          },
        };
      }
    }
  } catch {
    // ignore corrupted storage
  }
  return createFreshState();
}

function CopaManagerApp() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [flowStage, setFlowStage] = useState<'LOBBY' | 'CREATE_CLUB' | 'SEASON'>('LOBBY');
  const [selectedSession, setSelectedSession] = useState<SelectedRoomSession | null>(null);

  const [publicRooms, setPublicRooms] = useState<RemoteRoomDoc[]>([]);
  const [myRooms, setMyRooms] = useState<RemoteRoomDoc[]>([]);

  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  const [activeTab, setActiveTab] = useState<MainTab>('INICIO');
  const [subView, setSubView] = useState<SubView>('NONE');
  const [liveFixtureId, setLiveFixtureId] = useState<string | null>(null);
  const [liveLibMatchId, setLiveLibMatchId] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [countdownSeconds, setCountdownSeconds] = useState(180);
  const [rainLabel, setRainLabel] = useState<string | null>(null);

  const syncedUidRef = useRef<string | null>(null);
  const isAdmin = isVerifiedAdminUser(firebaseUser);

  // 1. Auth readiness gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        syncedUidRef.current = null;
        setFlowStage('LOBBY');
        setPublicRooms([]);
        setMyRooms([]);
      } else {
        const verifiedAdmin = isVerifiedAdminUser(user);
        setState((prev) => {
          const fallbackName =
            user.displayName?.trim() || prev.userProfile.name || 'Técnico Copa';
          const fallbackCode =
            prev.userProfile.userCode || generateUserCode(fallbackName);
          return {
            ...prev,
            userProfile: {
              ...prev.userProfile,
              name:
                prev.userProfile.email === user.email
                  ? prev.userProfile.name
                  : fallbackName,
              userCode: fallbackCode,
              email: user.email || undefined,
              isOwner: verifiedAdmin,
            },
          };
        });
      }
    });
    return unsubscribe;
  }, []);

  // 2. Sync authenticated profile + subscribe Firestore appConfig & rooms (only when signed in)
  useEffect(() => {
    if (!authReady || !firebaseUser) return;

    if (syncedUidRef.current !== firebaseUser.uid) {
      syncedUidRef.current = firebaseUser.uid;
      const displayName =
        firebaseUser.displayName?.trim() || state.userProfile.name || 'Técnico Copa';
      const userCode =
        state.userProfile.userCode || generateUserCode(displayName);
      void syncUserProfileDocs(
        firebaseUser,
        displayName,
        userCode,
        state.userClubIdentity.shortName
      );
    }

    const unsubConfig = subscribeAppConfig((remoteConfig) => {
      if (!remoteConfig) return;
      setState((prev) => ({
        ...prev,
        adminSettings: {
          ...prev.adminSettings,
          prizeButtonValueText:
            remoteConfig.prizeValueText || prev.adminSettings.prizeButtonValueText,
          prizeHeadline:
            remoteConfig.prizeHeadline || prev.adminSettings.prizeHeadline,
          whatsappGroupUrl: remoteConfig.whatsappGroupUrl ?? '',
          whatsappLabel:
            remoteConfig.whatsappLabel || prev.adminSettings.whatsappLabel,
          libertadoresBonusBaseM:
            typeof remoteConfig.libertadoresBonusBaseM === 'number'
              ? remoteConfig.libertadoresBonusBaseM
              : prev.adminSettings.libertadoresBonusBaseM,
          libertadoresBonusStepXM:
            typeof remoteConfig.libertadoresBonusStepXM === 'number'
              ? remoteConfig.libertadoresBonusStepXM
              : prev.adminSettings.libertadoresBonusStepXM,
        },
      }));
    });

    const unsubPublic = subscribePublicRooms((rooms) => {
      setPublicRooms(rooms);
    });

    const unsubMine = subscribeMyRooms(firebaseUser.uid, (rooms) => {
      setMyRooms(rooms);
    });

    return () => {
      unsubConfig();
      unsubPublic();
      unsubMine();
    };
  }, [authReady, firebaseUser]);

  // Persist local season state
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota issues
    }
  }, [state]);

  const activeRoom =
    state.rooms.find((r) => r.id === state.activeRoomId) || state.rooms[0];

  const userClub: Club =
    activeRoom.clubs.find((c) => c.isUser) || activeRoom.clubs[0];

  // 3-minute training room countdown
  useEffect(() => {
    if (flowStage !== 'SEASON') return;
    const timer = setInterval(() => {
      if (activeRoom.scheduleMode !== 'TRAINING_3MIN' || activeRoom.status === 'FINISHED') {
        return;
      }
      const diffSec = Math.max(0, Math.ceil((activeRoom.nextTickAt - Date.now()) / 1000));
      setCountdownSeconds(diffSec);
      if (diffSec === 0 && !activeRoom.matchAlertActive) {
        setState((prev) => ({
          ...prev,
          rooms: prev.rooms.map((r) =>
            r.id === activeRoom.id ? { ...r, matchAlertActive: true } : r
          ),
        }));
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [
    flowStage,
    activeRoom.id,
    activeRoom.matchAlertActive,
    activeRoom.nextTickAt,
    activeRoom.scheduleMode,
    activeRoom.status,
  ]);

  const triggerMoneyRain = (label: string) => {
    setRainLabel(label);
    setTimeout(() => setRainLabel(null), 2800);
  };

  const updateActiveRoom = (updater: (r: Room) => Room) => {
    setState((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) => (r.id === activeRoom.id ? updater(r) : r)),
    }));
  };

  const updateUserClub = (updater: (c: Club) => Club) => {
    updateActiveRoom((r) => ({
      ...r,
      clubs: r.clubs.map((c) => (c.id === userClub.id ? updater(c) : c)),
    }));
  };

  const nextUserFixture: MatchFixture | undefined = activeRoom.fixtures.find(
    (f) =>
      f.round === activeRoom.currentRound &&
      (f.homeClubId === userClub.id || f.awayClubId === userClub.id)
  );

  const handleOpenMatch = (fixture: MatchFixture) => {
    if (userClub.players.length < 11) {
      updateActiveRoom((room) => ({
        ...room,
        clubs: room.clubs.map((c) =>
          c.id === userClub.id ? fillRemainingSquadIfNeeded(c, room.competition) : c
        ),
      }));
    }
    setLiveLibMatchId(null);
    setLiveFixtureId(fixture.id);
    setSubView('PARTIDA_25D');
    setMoreOpen(false);
  };

  const handleOpenLibMatch = (libMatch: LibertadoresMatch) => {
    setLiveFixtureId(null);
    setLiveLibMatchId(libMatch.id);
    setSubView('PARTIDA_25D');
    setMoreOpen(false);
  };

  const handleFinish25DMatch = (result: {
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
  }) => {
    if (liveLibMatchId) {
      const libMatch =
        state.libertadores.knockoutMatches.find((m) => m.id === liveLibMatchId) ||
        state.libertadores.groupMatches.find((m) => m.id === liveLibMatchId);

      const userWonLib =
        libMatch &&
        ((libMatch.homeClubId === userClub.id &&
          (result.homeGoals > result.awayGoals ||
            (result.homeGoals === result.awayGoals &&
              (result.penaltyHomeGoals ?? 0) > (result.penaltyAwayGoals ?? 0)))) ||
          (libMatch.awayClubId === userClub.id &&
            (result.awayGoals > result.homeGoals ||
              (result.homeGoals === result.awayGoals &&
                (result.penaltyAwayGoals ?? 0) > (result.penaltyHomeGoals ?? 0)))));

      setState((prev) => ({
        ...prev,
        libertadores: applyLibertadoresMatchResult(
          prev.libertadores,
          liveLibMatchId,
          result.homeGoals,
          result.awayGoals,
          result.penaltyHomeGoals,
          result.penaltyAwayGoals
        ),
      }));
      setLiveLibMatchId(null);
      setSubView('LIBERTADORES');
      if (userWonLib) {
        triggerMoneyRain('Classificação garantida na Libertadores!');
      }
      return;
    }

    const fix = activeRoom.fixtures.find((f) => f.id === result.fixtureId);
    const userWon =
      fix &&
      ((fix.homeClubId === userClub.id &&
        (result.homeGoals > result.awayGoals ||
          (result.homeGoals === result.awayGoals &&
            (result.penaltyHomeGoals ?? 0) > (result.penaltyAwayGoals ?? 0)))) ||
        (fix.awayClubId === userClub.id &&
          (result.awayGoals > result.homeGoals ||
            (result.homeGoals === result.awayGoals &&
              (result.penaltyAwayGoals ?? 0) > (result.penaltyHomeGoals ?? 0)))));

    updateActiveRoom((room) => {
      const withMatch = applyMatchResultToRoom(
        room,
        result.fixtureId,
        result.homeGoals,
        result.awayGoals,
        result.events,
        result.scorers,
        result.yellows,
        {
          penaltyHomeGoals: result.penaltyHomeGoals,
          penaltyAwayGoals: result.penaltyAwayGoals,
          reds: result.reds,
          injuries: result.injuries,
        }
      );
      return { ...withMatch, matchAlertActive: false };
    });

    setSubView('NONE');
    setLiveFixtureId(null);
    if (userWon) {
      triggerMoneyRain('Vitória do seu clube!');
    }
  };

  const handleAdvanceRound = () => {
    setState((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) => advanceRoomRound(r)),
    }));
  };

  const handleSimulateToEnd = () => {
    setState((prev) => {
      const simulatedRooms = prev.rooms.map((r) => simulateToEndOfRoom(r));
      const { libertadores, updatedRooms } = buildLibertadoresFromRooms(
        simulatedRooms,
        prev.adminSettings
      );
      return {
        ...prev,
        rooms: updatedRooms,
        libertadores,
      };
    });
    triggerMoneyRain('G-4 Classificado para a Libertadores!');
  };

  const handleBuyMarketListing = (
    listing: MarketListing
  ): { ok: boolean; message: string } => {
    if (!isMarketOpenForRoom(activeRoom)) {
      return { ok: false, message: 'A janela de transferências está fechada.' };
    }
    if (userClub.budgetM < listing.priceM) {
      return {
        ok: false,
        message: `Saldo insuficiente. Precisa de ${formatMoneyM(listing.priceM)}.`,
      };
    }

    updateActiveRoom((room) => ({
      ...room,
      marketListings: room.marketListings.filter((l) => l.id !== listing.id),
      clubs: room.clubs.map((c) => {
        if (c.id !== userClub.id) return c;
        return {
          ...c,
          budgetM: c.budgetM - listing.priceM,
          players: [...c.players, listing.player],
          reserveIds: [...c.reserveIds, listing.player.id],
        };
      }),
    }));

    return {
      ok: true,
      message: `${listing.player.name} contratado por ${formatMoneyM(listing.priceM)}!`,
    };
  };

  const handleSellPlayerToMarket = (player: Player, priceM: number) => {
    updateActiveRoom((room) => ({
      ...room,
      marketListings: [
        {
          id: uid('mkt'),
          roomId: room.id,
          player,
          sellerClubId: userClub.id,
          sellerName: userClub.identity.shortName,
          priceM,
          createdAt: Date.now(),
        },
        ...room.marketListings,
      ],
      clubs: room.clubs.map((c) => {
        if (c.id !== userClub.id) return c;
        const remainingPlayers = c.players.filter((p) => p.id !== player.id);
        const lineup = autoSetLineup(remainingPlayers, c.tactics.formation);
        return {
          ...c,
          budgetM: c.budgetM + priceM,
          players: remainingPlayers,
          ...lineup,
        };
      }),
    }));
  };

  const handleFinalizeAuction = () => {
    updateActiveRoom((room) => {
      if (room.auction.finalized) return room;

      let updatedClubs = [...room.clubs];

      room.auction.squadLots.forEach((lot) => {
        if (!lot.sold && lot.leadingClubId) {
          updatedClubs = updatedClubs.map((c) => {
            if (c.id !== lot.leadingClubId || c.budgetM < lot.currentBidM) return c;
            const lineup = autoSetLineup(lot.players, c.tactics.formation);
            return {
              ...c,
              budgetM: c.budgetM - lot.currentBidM,
              players: lot.players,
              ...lineup,
            };
          });
        }
      });

      room.auction.cardLots.forEach((card) => {
        if (!card.resolved && card.leadingClubId) {
          updatedClubs = updatedClubs.map((c) => {
            if (c.id !== card.leadingClubId || c.budgetM < card.currentBidM) return c;
            if (c.players.some((p) => p.id === card.player.id)) return c;
            const nextPlayers = [...c.players, card.player];
            const lineup = autoSetLineup(nextPlayers, c.tactics.formation);
            return {
              ...c,
              budgetM: c.budgetM - card.currentBidM,
              players: nextPlayers,
              ...lineup,
            };
          });
        }
      });

      updatedClubs = updatedClubs.map((c) =>
        fillRemainingSquadIfNeeded(c, room.competition)
      );

      return {
        ...room,
        clubs: updatedClubs,
        auction: {
          ...room.auction,
          isOpen: false,
          finalized: true,
          secondsRemaining: 0,
          squadLots: room.auction.squadLots.map((l) => ({ ...l, sold: true })),
          cardLots: room.auction.cardLots.map((c) => ({ ...c, resolved: true })),
        },
      };
    });

    if (selectedSession?.remoteRoom && firebaseUser && selectedSession.remoteRoom.hostUid === firebaseUser.uid) {
      void updateRemoteRoomStatus(selectedSession.remoteRoom.roomId, 'IN_PROGRESS');
    }

    setSubView('NONE');
    setActiveTab('INICIO');
    triggerMoneyRain('Elenco Pronto! Leilão Finalizado!');
  };

  const handleSaveIdentity = (updated: ClubIdentity) => {
    setState((prev) => ({
      ...prev,
      userClubIdentity: updated,
      rooms: prev.rooms.map((r) => ({
        ...r,
        clubs: r.clubs.map((c) =>
          c.isUser ? { ...c, identity: updated } : c
        ),
      })),
    }));
  };

  const handleGenerateLibertadores = () => {
    setState((prev) => {
      const { libertadores, updatedRooms } = buildLibertadoresFromRooms(
        prev.rooms,
        prev.adminSettings
      );
      return {
        ...prev,
        rooms: updatedRooms,
        libertadores,
      };
    });
    triggerMoneyRain('24 Clubes Classificados para a Libertadores!');
  };

  const handleSimulateLibGroups = () => {
    setState((prev) => ({
      ...prev,
      libertadores: simulateLibertadoresGroups(prev.libertadores),
    }));
  };

  const handleAdvanceLibKnockout = () => {
    setState((prev) => {
      const nextLib = advanceLibertadoresKnockout(prev.libertadores);
      if (nextLib.phase === 'FINISHED' && nextLib.champion) {
        triggerMoneyRain(`Campeão: ${nextLib.champion.shortName}!`);
      }
      return { ...prev, libertadores: nextLib };
    });
  };

  const handleAddUserToRoom = (
    roomId: string,
    userCode: string,
    userName: string
  ): string => {
    let message = 'Sala não encontrada.';
    setState((prev) => {
      const nextRooms = prev.rooms.map((r) => {
        if (r.id !== roomId) return r;
        const already = r.members.some((m) => m.userCode === userCode);
        if (already) {
          message = `${userName} (${userCode}) já está nesta sala.`;
          return r;
        }
        const botTarget = r.clubs.find((c) => !c.isUser);
        if (!botTarget) {
          message = 'Sala já está completa com técnicos reais.';
          return r;
        }
        message = `${userName} (${userCode}) assumiu o clube ${botTarget.identity.shortName} em ${r.name}!`;
        return {
          ...r,
          members: [
            ...r.members,
            {
              userCode,
              userName,
              clubId: botTarget.id,
              addedDirectlyByOwner: true,
              joinedAt: Date.now(),
            },
          ],
          clubs: r.clubs.map((c) =>
            c.id === botTarget.id
              ? { ...c, managerName: userName, managerCode: userCode }
              : c
          ),
        };
      });
      return { ...prev, rooms: nextRooms };
    });
    return message;
  };

  // STEP 1 GATE: Must log in with Google before anything else
  if (!authReady || !firebaseUser) {
    return <LoginView loadingAuth={!authReady} />;
  }

  // STEP 2 GATE: Lobby with Trophy Promo + Falling Money + WhatsApp + Friend Rooms / Random Bot
  if (flowStage === 'LOBBY') {
    return (
      <LobbyHubView
        firebaseUser={firebaseUser}
        userProfile={state.userProfile}
        isAdmin={isAdmin}
        adminSettings={state.adminSettings}
        publicRooms={publicRooms}
        myRooms={myRooms}
        hasActiveLocalSeason={state.hasJoinedSeason}
        onSelectSession={(session) => {
          setSelectedSession(session);
          setFlowStage('CREATE_CLUB');
        }}
        onResumeLocalSeason={() => {
          setFlowStage('SEASON');
          setSubView(
            activeRoom.auction.isOpen && !activeRoom.auction.finalized
              ? 'LEILAO'
              : 'NONE'
          );
        }}
        onAdminSavedLocal={(next) =>
          setState((prev) => ({ ...prev, adminSettings: next }))
        }
      />
    );
  }

  // STEP 3 GATE: Create Club before entering Auction
  if (flowStage === 'CREATE_CLUB') {
    return (
      <OnboardingWizard
        initialProfile={state.userProfile}
        selectedSession={selectedSession}
        isAdmin={isAdmin}
        onBackToLobby={() => setFlowStage('LOBBY')}
        onComplete={(profile, identity, startAuctionNow) => {
          const baseRooms = createInitialRooms(identity, profile);

          let chosenRooms = baseRooms;
          let chosenActiveId = baseRooms[0].id;

          if (selectedSession) {
            if (
              selectedSession.mode === 'BOT_RANDOM' &&
              selectedSession.competition === 'BRASILEIRAO'
            ) {
              chosenRooms = baseRooms.map((r, idx) =>
                idx === 0
                  ? {
                      ...r,
                      matchDurationMinutes: selectedSession.matchDurationMinutes,
                    }
                  : r
              );
              chosenActiveId = chosenRooms[0].id;
            } else {
              const customRoom = createRoom({
                name: selectedSession.roomName,
                isOfficialBrasileiraoCycle: false,
                competition: selectedSession.competition,
                format: selectedSession.format,
                scheduleMode: selectedSession.scheduleMode,
                fixedTimes:
                  selectedSession.scheduleMode === 'TRAINING_3MIN'
                    ? ['3 min']
                    : ['10:00', '15:00', '19:00'],
                matchEntryMode:
                  selectedSession.scheduleMode === 'TRAINING_3MIN'
                    ? 'IMMEDIATE'
                    : 'SCHEDULED',
                matchDurationMinutes: selectedSession.matchDurationMinutes,
                marketRule: selectedSession.marketRule,
                userClubIdentity: identity,
                userProfile: profile,
                includeUser: true,
                maxClubs: selectedSession.remoteRoom?.maxPlayers ?? 12,
              });
              customRoom.inviteCode = selectedSession.remoteRoom?.inviteCode;
              customRoom.isMultiplayerFriendRoom = Boolean(selectedSession.remoteRoom);
              chosenRooms = [customRoom, ...baseRooms];
              chosenActiveId = customRoom.id;
            }
          }

          if (firebaseUser) {
            void syncUserProfileDocs(
              firebaseUser,
              profile.name,
              profile.userCode,
              identity.shortName
            );
            if (selectedSession?.remoteRoom) {
              void updateRoomMemberClub(selectedSession.remoteRoom.roomId, firebaseUser, {
                displayName: profile.name,
                clubFullName: identity.fullName,
                clubShortName: identity.shortName,
                clubSigla: identity.sigla,
                primaryColor: identity.crest.primaryColor,
                readyForAuction: true,
              });
              if (
                startAuctionNow &&
                selectedSession.remoteRoom.hostUid === firebaseUser.uid
              ) {
                void updateRemoteRoomStatus(
                  selectedSession.remoteRoom.roomId,
                  'AUCTION'
                );
              }
            }
          }

          setState((prev) => ({
            ...prev,
            hasJoinedSeason: true,
            userProfile: { ...profile, isOwner: isAdmin },
            userClubIdentity: identity,
            rooms: chosenRooms,
            activeRoomId: chosenActiveId,
            libertadores: {
              active: false,
              phase: 'WAITING_QUALIFIERS',
              groups: [],
              groupMatches: [],
              knockoutMatches: [],
              champion: null,
            },
          }));
          setFlowStage('SEASON');
          setActiveTab('INICIO');
          setSubView(startAuctionNow ? 'LEILAO' : 'NONE');
        }}
      />
    );
  }

  const allClubsAcrossRooms = state.rooms.flatMap((r) => r.clubs);
  const liveLibMatch = liveLibMatchId
    ? state.libertadores.knockoutMatches.find((m) => m.id === liveLibMatchId) ||
      state.libertadores.groupMatches.find((m) => m.id === liveLibMatchId)
    : undefined;

  const liveFixture: MatchFixture | undefined = liveLibMatch
    ? {
        id: liveLibMatch.id,
        roomId: activeRoom.id,
        round: 1,
        stageLabel: liveLibMatch.stage,
        isKnockout: liveLibMatch.stage !== 'GROUPS',
        homeClubId: liveLibMatch.homeClubId,
        awayClubId: liveLibMatch.awayClubId,
        homeGoals: null,
        awayGoals: null,
        status: 'LIVE',
        scheduledTimeLabel: 'Ao Vivo',
        events: [],
      }
    : liveFixtureId
    ? activeRoom.fixtures.find((f) => f.id === liveFixtureId)
    : undefined;

  const liveHome = liveFixture
    ? (liveLibMatch ? allClubsAcrossRooms : activeRoom.clubs).find(
        (c) => c.id === liveFixture.homeClubId
      )
    : undefined;
  const liveAway = liveFixture
    ? (liveLibMatch ? allClubsAcrossRooms : activeRoom.clubs).find(
        (c) => c.id === liveFixture.awayClubId
      )
    : undefined;

  const navigateMain = (tab: MainTab) => {
    setActiveTab(tab);
    setSubView('NONE');
    setMoreOpen(false);
  };

  const openSubView = (view: SubView) => {
    setSubView(view);
    setMoreOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F5F7F6] text-slate-900 pb-24 lg:pb-10">
      <MoneyRainOverlay active={Boolean(rainLabel)} label={rainLabel || undefined} />

      {/* Top App Bar (3-zone contract on desktop, clean bar on mobile) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => navigateMain('INICIO')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-left"
          >
            <ClubCrest identity={userClub.identity} size={32} />
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              CopaManager
            </span>
          </button>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-semibold text-slate-600">
            <button
              type="button"
              onClick={() => navigateMain('INICIO')}
              className={`hover:text-slate-900 whitespace-nowrap shrink-0 ${
                subView === 'NONE' && activeTab === 'INICIO'
                  ? 'text-emerald-700 font-bold'
                  : ''
              }`}
            >
              Início
            </button>
            <button
              type="button"
              onClick={() => navigateMain('MEU_TIME')}
              className={`hover:text-slate-900 whitespace-nowrap shrink-0 ${
                subView === 'NONE' && activeTab === 'MEU_TIME'
                  ? 'text-emerald-700 font-bold'
                  : ''
              }`}
            >
              Meu Time
            </button>
            <button
              type="button"
              onClick={() => navigateMain('JOGOS')}
              className={`hover:text-slate-900 whitespace-nowrap shrink-0 ${
                subView === 'NONE' && activeTab === 'JOGOS'
                  ? 'text-emerald-700 font-bold'
                  : ''
              }`}
            >
              Jogos
            </button>
            <button
              type="button"
              onClick={() => navigateMain('TABELA')}
              className={`hover:text-slate-900 whitespace-nowrap shrink-0 ${
                subView === 'NONE' && activeTab === 'TABELA'
                  ? 'text-emerald-700 font-bold'
                  : ''
              }`}
            >
              Tabela
            </button>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className="hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Mais
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setFlowStage('LOBBY')}
              className="hidden sm:inline-flex px-3 py-1.5 rounded-full border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
            >
              Salas & Prêmios
            </button>
            <button
              type="button"
              onClick={() => openSubView('MERCADO')}
              className="px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono text-xs font-extrabold tabular-nums hover:bg-emerald-100 transition-colors whitespace-nowrap shrink-0"
            >
              {formatMoneyM(userClub.budgetM)}
            </button>
          </div>
        </div>

        {activeRoom.matchAlertActive &&
          nextUserFixture &&
          nextUserFixture.status !== 'FINISHED' &&
          subView !== 'PARTIDA_25D' && (
            <div className="bg-[#065F46] text-white px-4 py-2">
              <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
                <span className="text-xs font-bold inline-flex items-center gap-2">
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Sua partida começou!
                </span>
                <button
                  type="button"
                  onClick={() => handleOpenMatch(nextUserFixture)}
                  className="px-3 py-1 rounded-lg bg-white text-emerald-900 text-xs font-extrabold hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0"
                >
                  Entrar na Partida
                </button>
              </div>
            </div>
          )}
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-5">
        {subView === 'PARTIDA_25D' && liveFixture && liveHome && liveAway ? (
          <Match25DView
            fixture={liveFixture}
            homeClub={liveHome}
            awayClub={liveAway}
            durationMinutes={activeRoom.matchDurationMinutes}
            userClubId={userClub.id}
            isKnockout={Boolean(
              liveFixture.isKnockout || activeRoom.format === 'MATA_MATA'
            )}
            onFinishMatch={handleFinish25DMatch}
            onExitWithoutSave={() => {
              const wasLib = Boolean(liveLibMatchId);
              setSubView(wasLib ? 'LIBERTADORES' : 'NONE');
              setLiveFixtureId(null);
              setLiveLibMatchId(null);
            }}
          />
        ) : subView === 'MERCADO' ? (
          <MarketView
            room={activeRoom}
            userClub={userClub}
            onBuyListing={handleBuyMarketListing}
            onBack={() => setSubView('NONE')}
          />
        ) : subView === 'LEILAO' ? (
          <AuctionView
            room={activeRoom}
            userClub={userClub}
            onUpdateRoom={updateActiveRoom}
            onFinalizeAuction={handleFinalizeAuction}
            onBack={() => setSubView('NONE')}
          />
        ) : subView === 'LIBERTADORES' ? (
          <LibertadoresView
            libertadores={state.libertadores}
            onGenerateFromRooms={handleGenerateLibertadores}
            onSimulateGroups={handleSimulateLibGroups}
            onAdvanceKnockout={handleAdvanceLibKnockout}
            onPlayKnockoutMatch={handleOpenLibMatch}
            onBack={() => setSubView('NONE')}
          />
        ) : subView === 'ESCUDO_UNIFORME' ? (
          <CrestKitStudioView
            identity={userClub.identity}
            onSave={handleSaveIdentity}
            onBack={() => setSubView('NONE')}
          />
        ) : subView === 'SALAS' ? (
          <RoomsView
            rooms={state.rooms}
            activeRoomId={activeRoom.id}
            userClubIdentity={state.userClubIdentity}
            userProfile={state.userProfile}
            onSelectRoom={(id) => {
              setState((prev) => ({ ...prev, activeRoomId: id }));
              setSubView('NONE');
              setActiveTab('INICIO');
            }}
            onCreateRoom={(newRoom) => {
              setState((prev) => ({
                ...prev,
                rooms: [newRoom, ...prev.rooms],
                activeRoomId: newRoom.id,
              }));
              setSubView('LEILAO');
              setActiveTab('INICIO');
            }}
            onBack={() => setSubView('NONE')}
          />
        ) : subView === 'ADMIN_DONO' && isAdmin ? (
          <AdminOwnerView
            rooms={state.rooms}
            adminSettings={state.adminSettings}
            libertadores={state.libertadores}
            onUpdateSettings={(next) =>
              setState((prev) => ({ ...prev, adminSettings: next }))
            }
            onPersistRemoteSettings={async (next) => {
              if (!firebaseUser) return;
              await saveAppConfig(firebaseUser, {
                prizeValueText: next.prizeButtonValueText,
                prizeHeadline: next.prizeHeadline,
                whatsappGroupUrl: next.whatsappGroupUrl,
                whatsappLabel: next.whatsappLabel,
                libertadoresBonusBaseM: next.libertadoresBonusBaseM,
                libertadoresBonusStepXM: next.libertadoresBonusStepXM,
              });
            }}
            onAddUserToRoom={handleAddUserToRoom}
            onResetCycle={() => {
              const fresh = createFreshState(
                state.userProfile,
                state.userClubIdentity,
                true
              );
              setState(fresh);
              setSubView('LEILAO');
              setActiveTab('INICIO');
            }}
            onBack={() => setSubView('NONE')}
          />
        ) : activeTab === 'INICIO' ? (
          <HomeView
            room={activeRoom}
            userClub={userClub}
            nextFixture={nextUserFixture}
            countdownSeconds={countdownSeconds}
            adminSettings={state.adminSettings}
            onNavigateTab={navigateMain}
            onOpenSubView={openSubView}
            onPlayMatch={handleOpenMatch}
            onTriggerPrizeCelebration={() =>
              triggerMoneyRain(
                `Prêmio do Ciclo: ${state.adminSettings.prizeButtonValueText}!`
              )
            }
          />
        ) : activeTab === 'MEU_TIME' ? (
          <SquadTacticsView
            club={userClub}
            onUpdateClub={updateUserClub}
            onListPlayerForSale={handleSellPlayerToMarket}
          />
        ) : activeTab === 'JOGOS' ? (
          <MatchesView
            room={activeRoom}
            userClub={userClub}
            countdownSeconds={countdownSeconds}
            onAdvanceRound={handleAdvanceRound}
            onSimulateToEnd={handleSimulateToEnd}
            onPlayMatch={handleOpenMatch}
            onNavigateTab={navigateMain}
          />
        ) : (
          <TableView
            room={activeRoom}
            userClub={userClub}
            adminSettings={state.adminSettings}
            onAdvanceRound={handleAdvanceRound}
            onSimulateToEnd={handleSimulateToEnd}
            onNavigateTab={navigateMain}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/90">
        <div className="grid grid-cols-5 h-16 items-center">
          {(
            [
              { id: 'INICIO', label: 'Início', Icon: Home },
              { id: 'MEU_TIME', label: 'Meu Time', Icon: Users },
              { id: 'JOGOS', label: 'Jogos', Icon: Calendar },
              { id: 'TABELA', label: 'Tabela', Icon: Table2 },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = subView === 'NONE' && activeTab === id && !moreOpen;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigateMain(id)}
                className={`flex flex-col items-center justify-center h-full transition-colors ${
                  active ? 'text-emerald-700' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-semibold mt-1">{label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`flex flex-col items-center justify-center h-full transition-colors ${
              moreOpen || subView !== 'NONE'
                ? 'text-emerald-700'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Menu className="w-5 h-5" />
            <span className="text-[11px] font-semibold mt-1">Mais</span>
          </button>
        </div>
      </nav>

      {/* "Mais Opções" Bottom Sheet / Modal */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-1">
              <h3 className="text-lg font-extrabold text-slate-900">Mais Opções</h3>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Fechar menu"
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => openSubView('MERCADO')}
                className="w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl border border-slate-200/80 hover:bg-slate-50 text-left"
              >
                <Store className="w-5 h-5 text-emerald-700 shrink-0" />
                <span className="text-sm font-bold text-slate-900">
                  Mercado de Transferências
                </span>
              </button>

              <button
                type="button"
                onClick={() => openSubView('LEILAO')}
                className="w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl border border-slate-200/80 hover:bg-slate-50 text-left"
              >
                <Gavel className="w-5 h-5 text-emerald-700 shrink-0" />
                <span className="text-sm font-bold text-slate-900">
                  Leilão de Elencos e Cartinhas
                </span>
              </button>

              <button
                type="button"
                onClick={() => openSubView('LIBERTADORES')}
                className="w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl border border-slate-200/80 hover:bg-slate-50 text-left"
              >
                <Trophy className="w-5 h-5 text-emerald-700 shrink-0" />
                <span className="text-sm font-bold text-slate-900">
                  Copa Libertadores (6 Grupos)
                </span>
              </button>

              <button
                type="button"
                onClick={() => openSubView('ESCUDO_UNIFORME')}
                className="w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl border border-slate-200/80 hover:bg-slate-50 text-left"
              >
                <Palette className="w-5 h-5 text-emerald-700 shrink-0" />
                <span className="text-sm font-bold text-slate-900">
                  Editar Escudo e Uniformes
                </span>
              </button>

              <button
                type="button"
                onClick={() => openSubView('SALAS')}
                className="w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl border border-slate-200/80 hover:bg-slate-50 text-left"
              >
                <Layers className="w-5 h-5 text-emerald-700 shrink-0" />
                <span className="text-sm font-bold text-slate-900">
                  Salas & Campeonatos (6 Salas)
                </span>
              </button>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => openSubView('ADMIN_DONO')}
                  className="w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl border border-amber-200 bg-amber-50/50 hover:bg-amber-50 text-left"
                >
                  <Crown className="w-5 h-5 text-amber-600 shrink-0" />
                  <span className="text-sm font-bold text-slate-900">
                    Painel do Dono (Prêmios & WhatsApp)
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  setFlowStage('LOBBY');
                }}
                className="w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/60 hover:bg-emerald-50 text-left"
              >
                <Trophy className="w-5 h-5 text-emerald-700 shrink-0" />
                <span className="text-sm font-bold text-emerald-800">
                  Lobby de Salas & Troféu Prêmio
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  void signOutUser();
                }}
                className="w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl border border-rose-200 bg-rose-50/70 hover:bg-rose-50 text-left"
              >
                <LogOut className="w-5 h-5 text-rose-600 shrink-0" />
                <span className="text-sm font-bold text-rose-700">
                  Sair da Conta Google
                </span>
              </button>
            </div>

            <p className="text-center text-xs text-slate-400 pt-1">
              Técnico: {state.userProfile.name} · Código {state.userProfile.userCode}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <FirestoreErrorBoundary>
      <CopaManagerApp />
    </FirestoreErrorBoundary>
  );
}
