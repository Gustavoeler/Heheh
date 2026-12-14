import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  FastForward,
  Flame,
  Gavel,
  ShieldCheck,
  SkipForward,
  Sparkles,
  User,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { FORMATIONS, getFormationsForTeamSize } from '../data/realPlayers';
import { Club, FormationId, Player, Room } from '../types/game';
import {
  applyExpressAuctionModeToRoom,
  autoSetLineup,
  createAuctionState,
  getAuctionBuyNowPriceM,
  getRoomTeamSize,
  resolveAuctionCardForBots,
  selectBotAuctionBid,
  switchRoomToClassicAuction,
} from '../utils/engine';
import { formatMoneyM } from '../utils/formatters';
import { playBidFx, playGoalFx } from '../utils/sound';

interface AuctionViewProps {
  room: Room;
  userClub: Club;
  onUpdateRoom: (updater: (r: Room) => Room) => void;
  onFinalizeAuction: (draftForUser?: boolean) => void;
  onBack: () => void;
}

type SpeedMode = '1x' | '2x' | '3x';

const SPEED_CONFIG: Record<
  SpeedMode,
  { label: string; durationMs: number; botInitialMs: number; botRetryMs: number }
> = {
  '1x': { label: '1x Clássico (3s)', durationMs: 3000, botInitialMs: 950, botRetryMs: 380 },
  '2x': { label: '2x Turbo (1.8s)', durationMs: 1800, botInitialMs: 480, botRetryMs: 220 },
  '3x': { label: '3x Relâmpago (1.1s)', durationMs: 1100, botInitialMs: 260, botRetryMs: 130 },
};

function getGroupOfPos(pos: string): 'GOL' | 'DEF' | 'MEI' | 'ATA' {
  if (pos === 'GOL') return 'GOL';
  if (['ZAG', 'LD', 'LE'].includes(pos)) return 'DEF';
  if (['VOL', 'MC', 'MEI'].includes(pos)) return 'MEI';
  return 'ATA';
}

export const AuctionView: React.FC<AuctionViewProps> = ({
  room,
  userClub,
  onUpdateRoom,
  onFinalizeAuction,
  onBack,
}) => {
  const { auction } = room;
  const targetSize = getRoomTeamSize(room);
  const formationsList = getFormationsForTeamSize(targetSize);
  const noCardsResolvedYet =
    auction.cardLots.length > 0 && auction.cardLots.every((c) => !c.resolved);

  const [speedMode, setSpeedMode] = useState<SpeedMode>('2x');
  const [auctionBanner, setAuctionBanner] = useState<string | null>(null);
  const [lastActivity, setLastActivity] = useState<string | null>(null);
  const [showTutorial, setShowTutorial] = useState<boolean>(
    () => !auction.finalized && noCardsResolvedYet
  );
  const showTutorialRef = useRef(showTutorial);
  showTutorialRef.current = showTutorial;

  const lastTutorialRoomIdRef = useRef<string>(room.id);
  useEffect(() => {
    if (lastTutorialRoomIdRef.current !== room.id) {
      lastTutorialRoomIdRef.current = room.id;
      if (!auction.finalized && noCardsResolvedYet) {
        setShowTutorial(true);
      }
    }
  }, [room.id, auction.finalized, noCardsResolvedYet]);

  const speedCfg = SPEED_CONFIG[speedMode];
  const speedCfgRef = useRef(speedCfg);
  speedCfgRef.current = speedCfg;

  const onUpdateRoomRef = useRef(onUpdateRoom);
  onUpdateRoomRef.current = onUpdateRoom;

  const onFinalizeAuctionRef = useRef(onFinalizeAuction);
  onFinalizeAuctionRef.current = onFinalizeAuction;

  const roomRef = useRef(room);
  roomRef.current = room;

  const prevPlayersCountRef = useRef(userClub.players.length);
  const hasAutoExitedRef = useRef(false);

  const cardDeadlineRef = useRef<number>(Date.now() + speedCfg.durationMs);
  const botReadyAtRef = useRef<number>(Date.now() + speedCfg.botInitialMs);
  const lastBidSigRef = useRef<string>('');
  const resolvingCardIdRef = useRef<string>('');
  const [remainingMs, setRemainingMs] = useState<number>(speedCfg.durationMs);

  const currentCardObj = auction.cardLots[auction.activeCardIndex];
  const currentActiveCardId = currentCardObj?.id ?? '';
  const currentCardBidSig = currentCardObj
    ? `${currentCardObj.id}:${currentCardObj.currentBidM}:${currentCardObj.leadingClubId ?? ''}`
    : '';

  useEffect(() => {
    if (userClub.players.length > prevPlayersCountRef.current) {
      const diff = userClub.players.length - prevPlayersCountRef.current;
      const newest = userClub.players[userClub.players.length - 1];
      if (newest && diff === 1) {
        playGoalFx();
        setAuctionBanner(
          userClub.players.length >= targetSize
            ? `${newest.shortName} contratado! ${targetSize}/${targetSize} completos — entrando no campeonato!`
            : `${newest.shortName} (${newest.position} · ${newest.ovr}) contratado! (${userClub.players.length}/${targetSize})`
        );
      }
    }
    prevPlayersCountRef.current = userClub.players.length;
  }, [userClub.players, targetSize]);

  // Mandatory rule: Anyone completing targetSize (5 or 11) players exits the auction immediately
  useEffect(() => {
    if (auction.finalized || hasAutoExitedRef.current) return;
    if (userClub.players.length >= targetSize) {
      hasAutoExitedRef.current = true;
      onFinalizeAuctionRef.current(false);
    }
  }, [auction.finalized, userClub.players.length, targetSize]);

  useEffect(() => {
    if (!auctionBanner) return;
    const t = setTimeout(() => setAuctionBanner(null), 3200);
    return () => clearTimeout(t);
  }, [auctionBanner]);

  // Reset timer whenever a new card opens OR any bid updates on the active card
  useEffect(() => {
    if (auction.finalized || !currentActiveCardId || !currentCardBidSig) return;
    if (lastBidSigRef.current !== currentCardBidSig) {
      lastBidSigRef.current = currentCardBidSig;
      resolvingCardIdRef.current = '';
      const now = Date.now();
      const cfg = speedCfgRef.current;
      cardDeadlineRef.current = now + cfg.durationMs;
      botReadyAtRef.current = now + cfg.botInitialMs;
      setRemainingMs(cfg.durationMs);
    }
  }, [auction.finalized, currentActiveCardId, currentCardBidSig]);

  const resetTimerNow = () => {
    const now = Date.now();
    const cfg = speedCfgRef.current;
    resolvingCardIdRef.current = '';
    cardDeadlineRef.current = now + cfg.durationMs;
    botReadyAtRef.current = now + cfg.botInitialMs;
    setRemainingMs(cfg.durationMs);
  };

  const handleCloseTutorial = () => {
    setShowTutorial(false);
    resetTimerNow();
  };

  // Adjust current deadline smoothly when user toggles 1x / 2x / 3x speed
  const handleChangeSpeed = (next: SpeedMode) => {
    setSpeedMode(next);
    const nextCfg = SPEED_CONFIG[next];
    const now = Date.now();
    cardDeadlineRef.current = Math.min(cardDeadlineRef.current, now + nextCfg.durationMs);
    botReadyAtRef.current = Math.min(botReadyAtRef.current, now + nextCfg.botInitialMs);
    setRemainingMs(Math.max(0, cardDeadlineRef.current - now));
  };

  // Self-heal if room loaded with empty cardLots or inactive flag while not finalized
  useEffect(() => {
    if (auction.finalized) return;
    if (!auction.cardLots || auction.cardLots.length === 0 || !auction.isOpen) {
      onUpdateRoomRef.current((prev) => {
        if (prev.auction.finalized) return prev;
        const roomBudget = prev.startingBudgetM ?? 500;
        const prevTargetSize = getRoomTeamSize(prev);
        if (!prev.auction.cardLots || prev.auction.cardLots.length === 0) {
          return {
            ...prev,
            auction: createAuctionState(
              prev.competition,
              roomBudget,
              prev.clubs.length,
              prevTargetSize,
              Boolean(prev.auction.expressMode ?? true)
            ),
          };
        }
        return {
          ...prev,
          auction: {
            ...prev.auction,
            isOpen: true,
            mode: 'CARD_1V1',
            secondsRemaining: 0,
          },
        };
      });
    }
  }, [auction.finalized, auction.isOpen, auction.cardLots]);

  // Smooth 120ms wall-clock loop driven synchronously from roomRef (PAUSES while Tutorial is open!)
  useEffect(() => {
    if (auction.finalized) return;

    const timer = setInterval(() => {
      if (showTutorialRef.current) {
        const cfg = speedCfgRef.current;
        cardDeadlineRef.current = Date.now() + cfg.durationMs;
        botReadyAtRef.current = Date.now() + cfg.botInitialMs;
        return;
      }

      const r = roomRef.current;
      if (!r || r.auction.finalized) return;

      const cards = r.auction.cardLots;
      if (!cards || cards.length === 0) return;

      let activeIdx = Math.max(0, Math.min(r.auction.activeCardIndex, cards.length - 1));
      if (cards[activeIdx]?.resolved) {
        const nextUnresolved = cards.findIndex((c) => !c.resolved);
        if (nextUnresolved < 0) {
          setRemainingMs(0);
          return;
        }
        activeIdx = nextUnresolved;
      }

      const currentCard = cards[activeIdx];
      if (!currentCard || currentCard.resolved) return;

      const now = Date.now();
      const cfg = speedCfgRef.current;
      const msLeft = Math.max(0, cardDeadlineRef.current - now);
      setRemainingMs(msLeft);

      const roomBudget = r.startingBudgetM ?? 500;

      // Case 1: Countdown finished -> settle card and advance
      if (msLeft <= 0 && resolvingCardIdRef.current !== currentCard.id) {
        resolvingCardIdRef.current = currentCard.id;
        cardDeadlineRef.current = now + cfg.durationMs;
        botReadyAtRef.current = now + cfg.botInitialMs;
        setRemainingMs(cfg.durationMs);

        if (currentCard.leadingClubId && currentCard.leadingClubId !== userClub.id) {
          setLastActivity(
            `${currentCard.leadingName} levou ${currentCard.player.shortName} (${currentCard.player.ovr}) por ${formatMoneyM(currentCard.currentBidM)}`
          );
        }

        onUpdateRoomRef.current((prev) => {
          if (prev.auction.finalized) return prev;
          const prevCards = [...prev.auction.cardLots];
          const idx = Math.max(0, Math.min(prev.auction.activeCardIndex, prevCards.length - 1));
          const card = prevCards[idx];
          if (!card || card.resolved) return prev;

          const resolvedCard = { ...card, secondsLeft: 0, resolved: true };
          prevCards[idx] = resolvedCard;

          let updatedClubs = prev.clubs;
          const prevTargetSize = getRoomTeamSize(prev);
          if (resolvedCard.leadingClubId) {
            updatedClubs = prev.clubs.map((c) => {
              if (c.id !== resolvedCard.leadingClubId) return c;
              if (c.players.length >= prevTargetSize) return c;
              if (c.budgetM < resolvedCard.currentBidM) return c;
              if (c.players.some((p) => p.id === resolvedCard.player.id)) return c;
              const nextPlayers = [...c.players, resolvedCard.player];
              const lineup = autoSetLineup(nextPlayers, c.tactics.formation);
              return {
                ...c,
                budgetM: c.budgetM - resolvedCard.currentBidM,
                players: nextPlayers,
                ...lineup,
              };
            });
          }

          const nextUnresolvedIdx = prevCards.findIndex((c, i) => i > idx && !c.resolved);
          const fallbackUnresolvedIdx =
            nextUnresolvedIdx >= 0 ? nextUnresolvedIdx : prevCards.findIndex((c) => !c.resolved);
          const finalIdx =
            fallbackUnresolvedIdx >= 0
              ? fallbackUnresolvedIdx
              : Math.min(prevCards.length - 1, idx + 1);

          return {
            ...prev,
            clubs: updatedClubs,
            auction: {
              ...prev.auction,
              isOpen: true,
              mode: 'CARD_1V1',
              secondsRemaining: 0,
              cardLots: prevCards,
              activeCardIndex: finalIdx,
            },
          };
        });
        return;
      }

      // Case 2: Bot bid window
      if (resolvingCardIdRef.current !== currentCard.id && msLeft > 150 && now >= botReadyAtRef.current) {
        const bidChance = currentCard.leadingClubId
          ? msLeft < cfg.durationMs * 0.45
            ? 0.78
            : 0.58
          : msLeft < cfg.durationMs * 0.45
          ? 0.9
          : 0.72;

        if (Math.random() < bidChance) {
          const rTargetSize = getRoomTeamSize(r);
          const botDecision = selectBotAuctionBid({
            clubs: r.clubs,
            card: currentCard,
            roomStartingBudgetM: roomBudget,
            targetSize: rTargetSize,
          });

          if (botDecision) {
            lastBidSigRef.current = `${currentCard.id}:${botDecision.bidAmountM}:${botDecision.bot.id}`;
            cardDeadlineRef.current = now + cfg.durationMs;
            botReadyAtRef.current = now + cfg.botInitialMs;
            setRemainingMs(cfg.durationMs);
            playBidFx();

            onUpdateRoomRef.current((prev) => {
              if (prev.auction.finalized) return prev;
              const prevCards = [...prev.auction.cardLots];
              const idx = prev.auction.activeCardIndex;
              const card = prevCards[idx];
              if (!card || card.id !== currentCard.id || card.resolved) return prev;

              const prevTargetSize = getRoomTeamSize(prev);
              const botClub = prev.clubs.find((c) => c.id === botDecision.bot.id);
              if (!botClub || botClub.players.length >= prevTargetSize) return prev;
              if (botClub.budgetM < botDecision.bidAmountM) return prev;
              if (card.leadingClubId && botDecision.bidAmountM <= card.currentBidM) return prev;
              if (card.leadingClubId === botClub.id) return prev;

              prevCards[idx] = {
                ...card,
                currentBidM: botDecision.bidAmountM,
                leadingClubId: botClub.id,
                leadingName: botClub.identity.shortName,
                secondsLeft: 3,
              };

              return {
                ...prev,
                auction: {
                  ...prev.auction,
                  cardLots: prevCards,
                },
              };
            });
            return;
          }
        }

        botReadyAtRef.current = now + cfg.botRetryMs;
      }
    }, 120);

    return () => clearInterval(timer);
  }, [auction.finalized, userClub.id]);

  // Standard increment bid
  const placeCardBid = (cardId: string, incrementM: number) => {
    if (showTutorial || userClub.players.length >= targetSize) return;
    const currentCard = auction.cardLots[auction.activeCardIndex];
    if (!currentCard || currentCard.id !== cardId || currentCard.resolved || auction.finalized) {
      return;
    }
    if (currentCard.leadingClubId === userClub.id) return;
    const actualInc = currentCard.leadingClubId ? Math.max(1, incrementM) : Math.max(0, incrementM);
    const nextBidTarget = currentCard.currentBidM + actualInc;
    if (userClub.budgetM < nextBidTarget) return;

    const now = Date.now();
    const cfg = speedCfgRef.current;
    lastBidSigRef.current = `${currentCard.id}:${nextBidTarget}:${userClub.id}`;
    resolvingCardIdRef.current = '';
    cardDeadlineRef.current = now + cfg.durationMs;
    botReadyAtRef.current = now + cfg.botInitialMs;
    setRemainingMs(cfg.durationMs);
    playBidFx();

    onUpdateRoom((prev) => {
      const idx = prev.auction.activeCardIndex;
      const card = prev.auction.cardLots[idx];
      if (!card || card.id !== cardId || card.resolved || prev.auction.finalized) return prev;
      if (card.leadingClubId === userClub.id) return prev;

      const prevTargetSize = getRoomTeamSize(prev);
      const actualIncrement = card.leadingClubId ? Math.max(1, incrementM) : Math.max(0, incrementM);
      const nextBid = card.currentBidM + actualIncrement;
      const myClub = prev.clubs.find((c) => c.id === userClub.id);
      if (!myClub || myClub.players.length >= prevTargetSize || myClub.budgetM < nextBid) return prev;

      const updatedCards = [...prev.auction.cardLots];
      updatedCards[idx] = {
        ...card,
        currentBidM: nextBid,
        leadingClubId: myClub.id,
        leadingName: myClub.identity.shortName,
        secondsLeft: 3,
      };

      return {
        ...prev,
        auction: {
          ...prev.auction,
          cardLots: updatedCards,
        },
      };
    });
  };

  // Instant Buyout: win the active card right now with zero countdown wait
  const buyNowActiveCard = (cardId: string, buyNowPriceM: number) => {
    if (showTutorial || userClub.players.length >= targetSize) return;
    const currentCard = auction.cardLots[auction.activeCardIndex];
    if (!currentCard || currentCard.id !== cardId || currentCard.resolved || auction.finalized) {
      return;
    }
    if (userClub.budgetM < buyNowPriceM) return;

    resetTimerNow();
    playGoalFx();
    setLastActivity(
      `Você arrematou ${currentCard.player.shortName} (${currentCard.player.ovr}) na hora por ${formatMoneyM(buyNowPriceM)}`
    );

    onUpdateRoom((prev) => {
      if (prev.auction.finalized) return prev;
      const idx = prev.auction.activeCardIndex;
      const card = prev.auction.cardLots[idx];
      if (!card || card.id !== cardId || card.resolved) return prev;

      const prevTargetSize = getRoomTeamSize(prev);
      const myClub = prev.clubs.find((c) => c.id === userClub.id);
      if (!myClub || myClub.players.length >= prevTargetSize || myClub.budgetM < buyNowPriceM) {
        return prev;
      }
      if (myClub.players.some((p) => p.id === card.player.id)) return prev;

      const updatedClubs = prev.clubs.map((c) => {
        if (c.id !== myClub.id) return c;
        const nextPlayers = [...c.players, card.player];
        const lineup = autoSetLineup(nextPlayers, c.tactics.formation);
        return {
          ...c,
          budgetM: c.budgetM - buyNowPriceM,
          players: nextPlayers,
          ...lineup,
        };
      });

      const updatedCards = [...prev.auction.cardLots];
      updatedCards[idx] = {
        ...card,
        currentBidM: buyNowPriceM,
        leadingClubId: myClub.id,
        leadingName: myClub.identity.shortName,
        secondsLeft: 0,
        resolved: true,
      };

      const nextUnresolved = updatedCards.findIndex((c, i) => i > idx && !c.resolved);
      const fallbackIdx =
        nextUnresolved >= 0 ? nextUnresolved : updatedCards.findIndex((c) => !c.resolved);
      const nextIdx = fallbackIdx >= 0 ? fallbackIdx : Math.min(updatedCards.length - 1, idx + 1);

      return {
        ...prev,
        clubs: updatedClubs,
        auction: {
          ...prev.auction,
          cardLots: updatedCards,
          activeCardIndex: nextIdx,
        },
      };
    });
  };

  // Smart Skip / Jump: settles skipped cards among bots so rivals still form real squads
  const fastForwardCards = (stopPredicate: (player: Player) => boolean, actionLabel: string) => {
    resetTimerNow();
    const snap = roomRef.current;
    let previewSkipped = 0;
    let previewLanded: string | null = null;
    if (snap && !snap.auction.finalized) {
      let cIdx = Math.max(0, Math.min(snap.auction.activeCardIndex, snap.auction.cardLots.length - 1));
      while (cIdx < snap.auction.cardLots.length) {
        const card = snap.auction.cardLots[cIdx];
        if (!card) break;
        if (card.resolved) {
          cIdx++;
          continue;
        }
        if (previewSkipped > 0 && stopPredicate(card.player)) {
          previewLanded = `${card.player.shortName} (${card.player.ovr} ${card.player.position})`;
          break;
        }
        previewSkipped++;
        cIdx++;
      }
    }

    onUpdateRoom((prev) => {
      if (prev.auction.finalized) return prev;
      const roomBudget = prev.startingBudgetM ?? 500;
      const prevTargetSize = getRoomTeamSize(prev);
      const cards = [...prev.auction.cardLots];
      let clubs = prev.clubs;
      let cursor = Math.max(0, Math.min(prev.auction.activeCardIndex, cards.length - 1));
      let skippedHere = 0;

      while (cursor < cards.length) {
        const card = cards[cursor];
        if (!card) break;
        if (card.resolved) {
          cursor++;
          continue;
        }
        if (skippedHere > 0 && stopPredicate(card.player)) {
          break;
        }
        const res = resolveAuctionCardForBots(clubs, card, roomBudget, prevTargetSize, false);
        clubs = res.clubs;
        cards[cursor] = res.resolvedCard;
        skippedHere++;
        cursor++;
      }

      const nextIdx =
        cursor < cards.length && !cards[cursor]?.resolved
          ? cursor
          : (() => {
              const firstOpen = cards.findIndex((c) => !c.resolved);
              return firstOpen >= 0 ? firstOpen : Math.max(0, cards.length - 1);
            })();

      return {
        ...prev,
        clubs,
        auction: {
          ...prev.auction,
          cardLots: cards,
          activeCardIndex: nextIdx,
        },
      };
    });

    if (previewSkipped > 0) {
      setLastActivity(
        previewLanded
          ? `${actionLabel}: ${previewSkipped} carta(s) resolvida(s) · Próximo: ${previewLanded}`
          : `${actionLabel}: ${previewSkipped} carta(s) encerrada(s) pelos rivais`
      );
    }
  };

  const handleFormationChange = (formation: FormationId) => {
    onUpdateRoom((prev) => ({
      ...prev,
      clubs: prev.clubs.map((c) => {
        if (c.id !== userClub.id) return c;
        const lineup = autoSetLineup(c.players, formation);
        return {
          ...c,
          tactics: { ...c.tactics, formation },
          ...lineup,
        };
      }),
    }));
  };

  const handleActivateExpress = () => {
    resetTimerNow();
    onUpdateRoom((prev) => applyExpressAuctionModeToRoom(prev));
    setAuctionBanner(
      'Modo Top 4 por Posição ativado! Os 4 melhores de cada posição na fila + vagas vazias recebem OVR 76.'
    );
  };

  const handleSwitchClassic = () => {
    resetTimerNow();
    onUpdateRoom((prev) => switchRoomToClassicAuction(prev));
    setAuctionBanner('Modo Clássico ativado: elencos zerados para leilão completo.');
  };

  const activeCard = auction.cardLots[auction.activeCardIndex];
  const unresolvedCardsCount = auction.cardLots.filter((c) => !c.resolved).length;
  const allCardsResolved =
    auction.cardLots.length === 0 || unresolvedCardsCount === 0;

  const displaySeconds =
    activeCard && !activeCard.resolved
      ? remainingMs <= 0
        ? '0.0'
        : (remainingMs / 1000).toFixed(1)
      : '0.0';
  const countdownPercent =
    activeCard && !activeCard.resolved
      ? Math.max(0, Math.min(100, (remainingMs / speedCfg.durationMs) * 100))
      : 0;
  const isUserLeadingActiveCard = activeCard?.leadingClubId === userClub.id;
  const formationSlots =
    FORMATIONS[userClub.tactics.formation] || FORMATIONS[formationsList[0]];
  const filledStartersCount = userClub.starterIds.filter(Boolean).length;
  const roomBudgetM = room.startingBudgetM ?? 500;
  const leadingClubObj = activeCard?.leadingClubId
    ? room.clubs.find((c) => c.id === activeCard.leadingClubId)
    : undefined;
  const baseSteps =
    roomBudgetM >= 900 ? [5, 15, 30] : roomBudgetM <= 250 ? [1, 3, 5] : [1, 5, 10];
  const bidIncrements =
    activeCard && !activeCard.leadingClubId ? [0, baseSteps[1], baseSteps[2]] : baseSteps;

  const buyNowPriceM = activeCard
    ? getAuctionBuyNowPriceM(
        activeCard.player.ovr,
        activeCard.currentBidM,
        roomBudgetM,
        targetSize
      )
    : 0;

  // Positional needs tracker against user's chosen formation
  const groupNeeds = useMemo(() => {
    const targetByGroup = { GOL: 0, DEF: 0, MEI: 0, ATA: 0 };
    formationSlots.forEach((slot) => {
      targetByGroup[getGroupOfPos(slot.label)]++;
    });
    const ownedByGroup = { GOL: 0, DEF: 0, MEI: 0, ATA: 0 };
    userClub.players.forEach((p) => {
      ownedByGroup[getGroupOfPos(p.position)]++;
    });
    return { targetByGroup, ownedByGroup };
  }, [formationSlots, userClub.players]);

  const activeCardGroup = activeCard ? getGroupOfPos(activeCard.player.position) : null;
  const activeCardNeedHint = useMemo(() => {
    if (!activeCard || !activeCardGroup) return null;
    const owned = groupNeeds.ownedByGroup[activeCardGroup];
    const target = groupNeeds.targetByGroup[activeCardGroup];
    if (activeCardGroup === 'GOL' && owned >= 1) {
      return {
        tone: 'amber' as const,
        text: 'Você já possui goleiro titular — pode pular ou completar outras vagas.',
      };
    }
    if (owned < target) {
      return {
        tone: 'emerald' as const,
        text: `Encaixa na vaga aberta de ${activeCard.player.position} (${owned}/${target} no setor).`,
      };
    }
    return {
      tone: 'slate' as const,
      text: `Setor ${activeCardGroup} já completo (${owned}/${target}) — se pular, vagas vazias vão com OVR 76.`,
    };
  }, [activeCard, activeCardGroup, groupNeeds]);

  const rivalBots = room.clubs.filter((c) => !c.isUser);
  const upcomingCards = auction.cardLots
    .slice(auction.activeCardIndex + 1)
    .filter((c) => !c.resolved)
    .slice(0, 3);

  const previewPlayers: Player[] = userClub.players;
  const previewLineup =
    userClub.players.length > 0
      ? {
          starterIds: userClub.starterIds,
          benchIds: userClub.benchIds,
        }
      : { starterIds: new Array(targetSize).fill(''), benchIds: [] };

  const tierCardClass =
    activeCard?.tierLabel === 'LENDA'
      ? 'border-amber-400/75 bg-gradient-to-br from-[#78350F] via-[#451A03] to-[#1E1B4B]'
      : activeCard?.tierLabel === 'CRAQUE'
      ? 'border-emerald-400/65 bg-gradient-to-br from-[#064E3B] via-[#0F172A] to-[#1E293B]'
      : 'border-slate-500/60 bg-gradient-to-br from-[#1E293B] via-[#0F172A] to-[#0B1524]';

  const top4TotalExpected = targetSize === 5 ? 24 : 40;

  return (
    <div className="space-y-4 pb-8">
      {/* Pre-Auction Tutorial Modal (pauses countdown while user reads) */}
      {showTutorial && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auction-tutorial-title"
        >
          <div className="w-full max-w-xl bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden my-auto">
            <div className="bg-[#0B1524] text-white p-5 sm:p-6 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-amber-300 inline-flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4" />
                  Tutorial Antes de Tudo · Cronômetro Pausado
                </p>
                <h3 id="auction-tutorial-title" className="text-xl sm:text-2xl font-extrabold mt-1">
                  Como Funciona o Leilão Top 4
                </h3>
              </div>
              <button
                type="button"
                onClick={handleCloseTutorial}
                aria-label="Fechar tutorial"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4 text-sm text-slate-700">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-1">
                  <p className="text-xs font-extrabold text-emerald-700">
                    1. Os 4 Melhores de Cada Posição
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Somente os <strong>4 maiores OVRs de cada posição</strong> vão a leilão (
                    {auction.cardLots.length || top4TotalExpected} craques no total) para ser rápido e emocionante!
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-1">
                  <p className="text-xs font-extrabold text-amber-700">
                    2. Dispute Só Quem Você Quer
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Dê lances normais, clique em <strong>Arrematar Já</strong> para comprar na hora ou{' '}
                    <strong>Pular</strong> quem não encaixa no seu esquema.
                  </p>
                </div>

                <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-3.5 space-y-1">
                  <p className="text-xs font-extrabold text-emerald-800">
                    3. Preenchimento Automático (OVR 76)
                  </p>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Não pegou alguma posição? Sem problema: ao terminar o leilão, um jogador automático de{' '}
                    <strong>OVR 76</strong> entra automaticamente na vaga aberta.
                  </p>
                </div>

                <div className="rounded-2xl bg-amber-50/80 border border-amber-200 p-3.5 space-y-1">
                  <p className="text-xs font-extrabold text-amber-900">
                    4. Todos Iguais e Competitivos
                  </p>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Todo clube fecha o elenco completo no mesmo nível base (<strong>OVR 76</strong>).{' '}
                    <strong>Apenas quem venceu craques no leilão terá OVR maior (83–92)</strong> nessas posições!
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-slate-900 text-slate-100 px-4 py-3 text-xs leading-relaxed">
                Dica de campeão: guarde parte do caixa ({formatMoneyM(userClub.budgetM)}) para as posições decisivas do seu estilo — ou finalize quando quiser para completar as vagas com <strong>OVR 76</strong>!
              </div>

              <button
                type="button"
                onClick={handleCloseTutorial}
                className="w-full min-h-[46px] py-3 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Gavel className="w-4 h-4 shrink-0" />
                Entendi, Começar o Leilão Agora!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-emerald-700">
            {room.name} ·{' '}
            {auction.expressMode
              ? `Top 4 por Posição (${auction.cardLots.length} Craques + Auto 76 OVR)`
              : 'Leilão Completo (Do Zero)'}
          </p>
          <h2 className="text-2xl font-extrabold text-slate-900 inline-flex items-center gap-2">
            <Gavel className="w-6 h-6 text-amber-500 shrink-0" />
            <span>Mesa de Leilão</span>
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTutorial(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            Tutorial
          </button>
          <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-mono font-bold text-emerald-800 tabular-nums whitespace-nowrap shrink-0">
            Caixa: {formatMoneyM(userClub.budgetM)}
          </div>
          {auction.finalized && (
            <button
              type="button"
              onClick={onBack}
              className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Ir para o Início
            </button>
          )}
        </div>
      </div>

      {auctionBanner && (
        <div className="px-4 py-3 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{auctionBanner}</span>
        </div>
      )}

      {/* Speed, Mode Switch & Auto-Fill OVR 76 Bar */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Speed Selector */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-600">Ritmo:</span>
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100">
              {(['1x', '2x', '3x'] as SpeedMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => handleChangeSpeed(mode)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    speedMode === mode
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode === '3x' ? '3x Turbo+' : mode === '2x' ? '2x Turbo' : '1x'}
                </button>
              ))}
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {unresolvedCardsCount} restantes · {userClub.players.length}/{targetSize} contratados
            </span>
          </div>

          {/* Primary Smart Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {!auction.finalized && !auction.expressMode && (
              <button
                type="button"
                onClick={handleActivateExpress}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors"
              >
                <Zap className="w-4 h-4 shrink-0" />
                Ativar Top 4 ({top4TotalExpected} Craques)
              </button>
            )}
            {!auction.finalized && auction.expressMode && noCardsResolvedYet && (
              <button
                type="button"
                onClick={handleSwitchClassic}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
              >
                Modo Completo (Todas as Cartas)
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (auction.finalized) {
                  onBack();
                } else {
                  onFinalizeAuction(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors"
            >
              <FastForward className="w-4 h-4 shrink-0" />
              {auction.finalized
                ? 'Entrar no Campeonato'
                : userClub.players.length >= targetSize || allCardsResolved
                ? 'Concluir & Entrar no Painel'
                : 'Concluir (Completar c/ OVR 76)'}
            </button>
          </div>
        </div>

        {/* Positional Needs Strip (Clean unboxed metadata with typographic separators) */}
        <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-slate-600 font-medium tabular-nums">
            <span className="font-bold text-slate-800">Vagas (Auto OVR 76 se vazio):</span>
            {(['GOL', 'DEF', 'MEI', 'ATA'] as const).map((grp, i) => {
              const owned = groupNeeds.ownedByGroup[grp];
              const target = groupNeeds.targetByGroup[grp];
              const done = owned >= target;
              return (
                <React.Fragment key={grp}>
                  {i > 0 && (
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                  )}
                  <span className={done ? 'text-emerald-700 font-bold' : 'text-slate-700 font-semibold'}>
                    {grp} {owned}/{target} {done ? '✓' : ''}
                  </span>
                </React.Fragment>
              );
            })}
          </div>
          {lastActivity && (
            <span className="text-xs text-slate-500 truncate max-w-md">{lastActivity}</span>
          )}
        </div>
      </section>

      {/* Main Split: Player Bidding Left + Live Lineup Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Player Card Bidding */}
        <div className="lg:col-span-7 space-y-4">
          {activeCard && !allCardsResolved ? (
            <section className="bg-[#0B1524] text-white rounded-3xl p-5 sm:p-6 space-y-4">
              {/* Top Meta & Countdown */}
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-emerald-400 flex items-center gap-2 min-w-0 truncate">
                  <span>{activeCard.tierLabel}</span>
                  <span aria-hidden="true" className="text-slate-500">
                    ·
                  </span>
                  <span>{activeCard.player.position}</span>
                  <span aria-hidden="true" className="text-slate-500">
                    ·
                  </span>
                  <span className="text-slate-300 tabular-nums">
                    Carta {auction.activeCardIndex + 1}/{auction.cardLots.length}
                  </span>
                </div>
                <div
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-mono text-xs font-extrabold tabular-nums shrink-0 ${
                    showTutorial
                      ? 'bg-slate-700 text-amber-200'
                      : remainingMs < 900
                      ? 'bg-rose-500 text-white'
                      : 'bg-amber-400 text-slate-950'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>{showTutorial ? 'Pausado' : `${displaySeconds}s`}</span>
                </div>
              </div>

              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-100 ${
                    remainingMs < 900 ? 'bg-rose-500' : 'bg-amber-400'
                  }`}
                  style={{ width: `${showTutorial ? 100 : countdownPercent}%` }}
                />
              </div>

              {/* Positional Fit Hint */}
              {activeCardNeedHint && (
                <p
                  className={`text-xs font-semibold text-center ${
                    activeCardNeedHint.tone === 'emerald'
                      ? 'text-emerald-300'
                      : activeCardNeedHint.tone === 'amber'
                      ? 'text-amber-300'
                      : 'text-slate-300'
                  }`}
                >
                  {activeCardNeedHint.text}
                </p>
              )}

              {/* Player Card */}
              <div
                className={`max-w-sm mx-auto rounded-2xl border-2 ${tierCardClass} p-5 shadow-2xl`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-4xl font-extrabold font-display leading-none tabular-nums">
                      {activeCard.player.ovr}
                    </p>
                    <p className="text-sm font-bold text-amber-200 mt-1">
                      {activeCard.player.position} · {activeCard.player.age} anos
                    </p>
                    <p className="mt-2 text-[11px] font-bold tracking-wider text-white/80">
                      {activeCard.player.nationality} · {activeCard.player.realClubCode}
                    </p>
                  </div>
                  <div className="w-16 h-16 rounded-full bg-white/10 border border-white/25 flex items-center justify-center">
                    <User className="w-9 h-9 text-amber-200" />
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-white/15">
                  <p className="text-lg font-extrabold truncate">{activeCard.player.name}</p>
                  <p className="text-xs text-amber-200/90">
                    {activeCard.player.realClub} · {activeCard.tierLabel}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-x-4 gap-y-1.5 mt-3 text-xs font-mono tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-white/65">VEL</span>
                    <span className="font-bold">{activeCard.player.stats.vel}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-white/65">FIN</span>
                    <span className="font-bold">{activeCard.player.stats.fin}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-white/65">PAS</span>
                    <span className="font-bold">{activeCard.player.stats.pas}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-white/65">DRI</span>
                    <span className="font-bold">{activeCard.player.stats.dri}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-white/65">DEF</span>
                    <span className="font-bold">{activeCard.player.stats.def}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-white/65">FIS</span>
                    <span className="font-bold">{activeCard.player.stats.fis}</span>
                  </div>
                </div>
              </div>

              {/* Current Bid & Leading Club */}
              <div className="rounded-2xl bg-slate-800/70 border border-slate-700 p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-slate-400">Lance Atual</p>
                  <p className="text-2xl font-mono font-extrabold text-amber-400 tabular-nums">
                    {formatMoneyM(activeCard.currentBidM)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-semibold text-slate-400">Liderando</p>
                  <p
                    className={`text-sm font-extrabold ${
                      isUserLeadingActiveCard ? 'text-emerald-400' : 'text-white'
                    }`}
                  >
                    {activeCard.leadingName}
                  </p>
                  {leadingClubObj && (
                    <p className="text-[11px] text-slate-300 font-mono tabular-nums">
                      {leadingClubObj.players.length}/{targetSize} atletas ·{' '}
                      {formatMoneyM(leadingClubObj.budgetM)}
                    </p>
                  )}
                </div>
              </div>

              {/* Bid & Instant Buyout Controls */}
              {userClub.players.length >= targetSize ? (
                <div className="p-3.5 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-center text-xs font-bold text-emerald-200 inline-flex items-center justify-center gap-2 w-full">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  Você completou {targetSize}/{targetSize} jogadores e saiu do leilão!
                </div>
              ) : isUserLeadingActiveCard ? (
                <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-center text-xs font-bold text-emerald-300 inline-flex items-center justify-center gap-2 w-full">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  Você está liderando! Fechando em {displaySeconds}s...
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-3 gap-2.5">
                    {bidIncrements.map((inc, btnIdx) => {
                      const target = activeCard.currentBidM + inc;
                      const canBid =
                        !showTutorial &&
                        !auction.finalized &&
                        !activeCard.resolved &&
                        userClub.players.length < targetSize &&
                        userClub.budgetM >= target;
                      return (
                        <button
                          key={`${inc}-${btnIdx}`}
                          type="button"
                          disabled={!canBid}
                          onClick={() => placeCardBid(activeCard.id, inc)}
                          className={`min-h-[48px] py-2.5 px-2 rounded-xl text-xs font-extrabold transition-colors disabled:opacity-40 whitespace-nowrap ${
                            btnIdx === 2
                              ? 'bg-amber-400 hover:bg-amber-500 text-slate-950'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                        >
                          {inc === 0 ? 'Lance Inicial' : `+${inc}M`}
                          <span className="block text-[11px] font-mono opacity-90 mt-0.5 tabular-nums">
                            {formatMoneyM(target)}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Buy Now Instant Button */}
                  <button
                    type="button"
                    disabled={
                      showTutorial ||
                      auction.finalized ||
                      activeCard.resolved ||
                      userClub.players.length >= targetSize ||
                      userClub.budgetM < buyNowPriceM
                    }
                    onClick={() => buyNowActiveCard(activeCard.id, buyNowPriceM)}
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-35 border border-amber-300/40 text-amber-200 text-xs font-extrabold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <Flame className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Arrematar Já (Sem Esperar): {formatMoneyM(buyNowPriceM)}</span>
                  </button>
                </div>
              )}

              {/* Fast-Forward / Smart Skip Bar */}
              <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      fastForwardCards(
                        (p) =>
                          groupNeeds.ownedByGroup[getGroupOfPos(p.position)] <
                          groupNeeds.targetByGroup[getGroupOfPos(p.position)],
                        'Pulo para vaga aberta'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 font-bold whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    Próxima Vaga
                  </button>
                  <button
                    type="button"
                    onClick={() => fastForwardCards((p) => p.ovr >= 85, 'Pulo para Lenda 85+')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold whitespace-nowrap shrink-0 transition-colors"
                  >
                    <FastForward className="w-3.5 h-3.5 shrink-0" />
                    Próximo Lenda (85+)
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => fastForwardCards(() => true, 'Carta pulada')}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 font-bold whitespace-nowrap shrink-0 transition-colors"
                >
                  <span>Pular Carta</span>
                  <SkipForward className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>
            </section>
          ) : (
            <section className="bg-[#0B1524] text-white rounded-3xl p-6 text-center space-y-4">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
              <div>
                <h3 className="text-lg font-extrabold">Fila do leilão concluída!</h3>
                <p className="text-xs text-slate-300 mt-1">
                  Todas as posições não contratadas serão completadas automaticamente com atletas{' '}
                  <strong>OVR 76</strong> para todos os clubes.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onFinalizeAuction(false)}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-extrabold whitespace-nowrap transition-colors"
              >
                <FastForward className="w-4 h-4 shrink-0" />
                Completar com OVR 76 & Entrar no Painel
              </button>
            </section>
          )}

          {/* Upcoming Player Queue */}
          {upcomingCards.length > 0 && (
            <section className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2.5">
              <p className="text-xs font-extrabold text-slate-700">
                Próximos Craques na Fila (Top 4 por Posição)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {upcomingCards.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-emerald-700">
                        {c.player.position} · {c.tierLabel}
                      </p>
                      <p className="text-xs font-extrabold text-slate-900 truncate">
                        {c.player.shortName}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                        Inicial {formatMoneyM(c.currentBidM)}
                      </p>
                    </div>
                    <span className="w-8 h-8 rounded-lg bg-slate-900 text-white text-xs font-mono font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                      {c.player.ovr}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Rival Bots Live Budget & Squad Tracker */}
          {rivalBots.length > 0 && (
            <section className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-slate-700">
                  Clubes Rivais na Disputa (Vagas vazias = OVR 76)
                </p>
                <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                  Sala R$ {roomBudgetM}M · {auction.cardLots.length} cartas
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {rivalBots.map((bot) => {
                  const botExited = bot.players.length >= targetSize;
                  return (
                    <div
                      key={bot.id}
                      className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 ${
                        botExited
                          ? 'bg-emerald-50 border-emerald-200'
                          : 'bg-slate-50 border-slate-200/70'
                      }`}
                    >
                      <span className="text-xs font-bold text-slate-800 truncate">
                        {bot.identity.shortName}
                      </span>
                      <div className="text-right shrink-0 font-mono tabular-nums">
                        <span
                          className={`block text-[11px] font-bold ${
                            botExited ? 'text-emerald-700' : 'text-slate-700'
                          }`}
                        >
                          {botExited
                            ? `Completo (${targetSize}/${targetSize})`
                            : `${bot.players.length}/${targetSize}`}
                        </span>
                        <span className="block text-[10px] text-slate-500">
                          {formatMoneyM(bot.budgetM)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Right: Live Lineup Building */}
        <aside className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-4 sticky top-20">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 inline-flex items-center gap-1.5">
                <Users className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>Sua Escalação ao Vivo</span>
              </h3>
              <p className="text-xs text-slate-500 tabular-nums">
                {userClub.players.length > 0
                  ? `${filledStartersCount}/${targetSize} craques · vagas abertas = 76 OVR`
                  : 'Dê lances nos craques · vagas abertas = OVR 76'}
              </p>
            </div>
            <select
              aria-label="Formação da escalação"
              value={userClub.tactics.formation}
              onChange={(e) => handleFormationChange(e.target.value as FormationId)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-800 bg-white"
            >
              {formationsList.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>

          {/* Live Pitch */}
          <div className="relative w-full aspect-[4/5] rounded-2xl overflow-hidden bg-gradient-to-b from-[#047857] via-[#065F46] to-[#064E3B] border-4 border-emerald-900/40 select-none">
            <div className="absolute inset-3 border border-white/25 rounded-lg pointer-events-none" />
            <div className="absolute top-1/2 left-3 right-3 h-px bg-white/25 pointer-events-none" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-full border border-white/25 pointer-events-none" />
            <div className="absolute top-3 left-1/2 -translate-x-1/2 w-32 h-12 border border-t-0 border-white/25 pointer-events-none" />
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-32 h-12 border border-b-0 border-white/25 pointer-events-none" />

            {formationSlots.map((slot, idx) => {
              const playerId = previewLineup.starterIds[idx];
              const player = playerId
                ? previewPlayers.find((p) => p.id === playerId)
                : undefined;

              return (
                <div
                  key={`${slot.label}-${idx}`}
                  style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                >
                  <div
                    className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex flex-col items-center justify-center border-2 shadow-sm transition-all ${
                      player
                        ? 'bg-emerald-500 text-slate-950 border-white font-extrabold'
                        : 'bg-emerald-950/60 text-emerald-200/85 border-dashed border-white/40'
                    }`}
                  >
                    <span className="text-xs font-extrabold font-mono leading-none tabular-nums">
                      {player ? player.ovr : '76*'}
                    </span>
                    <span className="text-[9px] font-bold leading-none mt-0.5">
                      {player ? player.position : slot.label}
                    </span>
                  </div>
                  <span className="mt-1 px-1.5 py-0.5 rounded bg-slate-950/85 text-white text-[10px] font-bold whitespace-nowrap max-w-[74px] truncate">
                    {player ? player.shortName : `${slot.label} (Auto)`}
                  </span>
                </div>
              );
            })}
          </div>

          {previewLineup.benchIds.length > 0 && (
            <div className="pt-2 border-t border-slate-100">
              <p className="text-xs font-bold text-slate-600 mb-1.5">
                Banco ({previewLineup.benchIds.length})
              </p>
              <div className="flex flex-wrap gap-1.5 text-xs text-slate-700">
                {previewLineup.benchIds.map((id, i) => {
                  const p = previewPlayers.find((pl) => pl.id === id);
                  if (!p) return null;
                  return (
                    <span key={id} className="font-semibold tabular-nums">
                      {i > 0 ? '· ' : ''}
                      {p.ovr} {p.position} {p.shortName}
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
