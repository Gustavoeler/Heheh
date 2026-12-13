import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FastForward,
  Gavel,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react';
import { FORMATIONS } from '../data/realPlayers';
import { Club, FormationId, Player, Room } from '../types/game';
import { autoSetLineup } from '../utils/engine';
import { formatMoneyM, formatTimerSeconds } from '../utils/formatters';
import { playBidFx, playGoalFx } from '../utils/sound';

interface AuctionViewProps {
  room: Room;
  userClub: Club;
  onUpdateRoom: (updater: (r: Room) => Room) => void;
  onFinalizeAuction: () => void;
  onBack: () => void;
}

export const AuctionView: React.FC<AuctionViewProps> = ({
  room,
  userClub,
  onUpdateRoom,
  onFinalizeAuction,
  onBack,
}) => {
  const { auction } = room;
  const [auctionBanner, setAuctionBanner] = useState<string | null>(null);

  const showBanner = (msg: string) => {
    setAuctionBanner(msg);
    setTimeout(() => setAuctionBanner(null), 3000);
  };

  // Main countdown tick + 1v1 card resolution + realistic bot competition
  useEffect(() => {
    if (!auction.isOpen || auction.finalized) return;

    const timer = setInterval(() => {
      onUpdateRoom((prev) => {
        if (!prev.auction.isOpen || prev.auction.finalized) return prev;
        const nextRemaining = Math.max(0, prev.auction.secondsRemaining - 1);
        const cards = [...prev.auction.cardLots];
        let activeIdx = prev.auction.activeCardIndex;
        const currentCard = cards[activeIdx];
        let updatedClubs = prev.clubs;

        if (prev.auction.mode === 'CARD_1V1' && currentCard && !currentCard.resolved) {
          let nextSec = currentCard.secondsLeft - 1;
          let updatedCard = { ...currentCard };

          // Rival bot bids occasionally when current bid is still below ~95% of player value
          // and never lets the user bid against themselves
          if (
            nextSec === 3 &&
            currentCard.leadingClubId === userClub.id &&
            currentCard.currentBidM < Math.round(currentCard.player.valueM * 0.92) &&
            Math.random() < 0.35
          ) {
            const rival = prev.clubs.find(
              (c) => !c.isUser && c.budgetM >= currentCard.currentBidM + 2
            );
            if (rival) {
              updatedCard = {
                ...updatedCard,
                currentBidM: currentCard.currentBidM + 2,
                leadingClubId: rival.id,
                leadingName: rival.identity.shortName,
              };
              nextSec = 5;
            }
          }

          if (nextSec <= 0) {
            updatedCard = { ...updatedCard, secondsLeft: 0, resolved: true };
            cards[activeIdx] = updatedCard;

            // Immediately award won player to leading club and update their lineup!
            if (updatedCard.leadingClubId) {
              updatedClubs = prev.clubs.map((c) => {
                if (c.id !== updatedCard.leadingClubId) return c;
                if (c.budgetM < updatedCard.currentBidM) return c;
                const alreadyHas = c.players.some((p) => p.id === updatedCard.player.id);
                if (alreadyHas) return c;
                const nextPlayers = [...c.players, updatedCard.player];
                const lineup = autoSetLineup(nextPlayers, c.tactics.formation);
                return {
                  ...c,
                  budgetM: c.budgetM - updatedCard.currentBidM,
                  players: nextPlayers,
                  ...lineup,
                };
              });

              if (updatedCard.leadingClubId === userClub.id) {
                playGoalFx();
                setAuctionBanner(
                  `${updatedCard.player.shortName} (${updatedCard.player.position}) arrematado e adicionado à sua escalação!`
                );
              }
            }

            if (activeIdx < cards.length - 1) {
              activeIdx += 1;
            }
          } else {
            updatedCard.secondsLeft = nextSec;
            cards[activeIdx] = updatedCard;
          }
        }

        return {
          ...prev,
          clubs: updatedClubs,
          auction: {
            ...prev.auction,
            secondsRemaining: nextRemaining,
            cardLots: cards,
            activeCardIndex: activeIdx,
          },
        };
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [auction.finalized, auction.isOpen, onUpdateRoom, userClub.id]);

  // Rule: User CANNOT outbid themselves (leadingClubId === userClub.id)
  const placeSquadBid = (lotId: string, incrementM: number) => {
    onUpdateRoom((prev) => {
      const lot = prev.auction.squadLots.find((l) => l.id === lotId);
      if (!lot || lot.sold || prev.auction.finalized) return prev;
      if (lot.leadingClubId === userClub.id) return prev; // Block self-outbid

      const nextBid = lot.currentBidM + incrementM;
      const myClub = prev.clubs.find((c) => c.id === userClub.id);
      if (!myClub || myClub.budgetM < nextBid) return prev;

      playBidFx();

      return {
        ...prev,
        auction: {
          ...prev.auction,
          squadLots: prev.auction.squadLots.map((l) =>
            l.id === lotId
              ? {
                  ...l,
                  currentBidM: nextBid,
                  leadingClubId: myClub.id,
                  leadingName: myClub.identity.shortName,
                }
              : l
          ),
        },
      };
    });
  };

  const claimSquadLotNow = (lotId: string) => {
    onUpdateRoom((prev) => {
      const lot = prev.auction.squadLots.find((l) => l.id === lotId);
      if (!lot || lot.sold || lot.leadingClubId !== userClub.id) return prev;
      const myClub = prev.clubs.find((c) => c.id === userClub.id);
      if (!myClub || myClub.budgetM < lot.currentBidM) return prev;

      playGoalFx();
      const mergedPlayers = [...lot.players];
      const lineup = autoSetLineup(mergedPlayers, myClub.tactics.formation);

      return {
        ...prev,
        clubs: prev.clubs.map((c) =>
          c.id === userClub.id
            ? {
                ...c,
                budgetM: c.budgetM - lot.currentBidM,
                players: mergedPlayers,
                ...lineup,
              }
            : c
        ),
        auction: {
          ...prev.auction,
          squadLots: prev.auction.squadLots.map((l) =>
            l.id === lotId ? { ...l, sold: true } : l
          ),
        },
      };
    });
    showBanner('Elenco completo arrematado e escalado no seu time!');
  };

  // Rule: User CANNOT outbid themselves (leadingClubId === userClub.id)
  const placeCardBid = (cardId: string, incrementM: number) => {
    onUpdateRoom((prev) => {
      const idx = prev.auction.activeCardIndex;
      const card = prev.auction.cardLots[idx];
      if (!card || card.id !== cardId || card.resolved || prev.auction.finalized) return prev;
      if (card.leadingClubId === userClub.id) return prev; // Block self-outbid

      const nextBid = card.currentBidM + incrementM;
      const myClub = prev.clubs.find((c) => c.id === userClub.id);
      if (!myClub || myClub.budgetM < nextBid) return prev;

      playBidFx();

      const updatedCards = [...prev.auction.cardLots];
      updatedCards[idx] = {
        ...card,
        currentBidM: nextBid,
        leadingClubId: myClub.id,
        leadingName: myClub.identity.shortName,
        secondsLeft: 6,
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

  const skipCard = () => {
    onUpdateRoom((prev) => {
      const idx = prev.auction.activeCardIndex;
      const cards = [...prev.auction.cardLots];
      if (cards[idx]) {
        cards[idx] = { ...cards[idx], resolved: true };
      }
      const nextIdx = Math.min(cards.length - 1, idx + 1);
      return {
        ...prev,
        auction: {
          ...prev.auction,
          cardLots: cards,
          activeCardIndex: nextIdx,
        },
      };
    });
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

  const activeCard = auction.cardLots[auction.activeCardIndex];
  const isUserLeadingActiveCard = activeCard?.leadingClubId === userClub.id;
  const formationSlots = FORMATIONS[userClub.tactics.formation];
  const filledStartersCount = userClub.starterIds.filter(Boolean).length;

  // If user is currently leading a squad lot (not yet claimed), preview it on pitch if squad is still empty
  const leadingSquadLot = auction.squadLots.find(
    (l) => !l.sold && l.leadingClubId === userClub.id
  );
  const previewPlayers: Player[] =
    userClub.players.length > 0
      ? userClub.players
      : leadingSquadLot
      ? leadingSquadLot.players
      : [];
  const previewLineup =
    userClub.players.length > 0
      ? {
          starterIds: userClub.starterIds,
          benchIds: userClub.benchIds,
        }
      : leadingSquadLot
      ? autoSetLineup(leadingSquadLot.players, userClub.tactics.formation)
      : { starterIds: new Array(11).fill(''), benchIds: [] };

  return (
    <div className="space-y-5 pb-8">
      {/* Header */}
      <div>
        <p className="text-xs font-semibold text-emerald-700">
          Passo Inicial · {room.name} · Escolha um time inteiro ou monte jogador por jogador
        </p>
        <div className="flex flex-wrap items-center justify-between gap-3 mt-1">
          <h2 className="text-2xl font-extrabold text-slate-900 inline-flex items-center gap-2">
            <Gavel className="w-6 h-6 text-amber-500" />
            Leilão Inicial de Elenco
          </h2>
          <div className="flex items-center gap-2">
            <span className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-mono font-bold text-emerald-800 tabular-nums">
              Caixa: {formatMoneyM(userClub.budgetM)}
            </span>
            {auction.finalized && (
              <button
                type="button"
                onClick={onBack}
                className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
              >
                Ir para o Início
              </button>
            )}
          </div>
        </div>
      </div>

      {auctionBanner && (
        <div className="px-4 py-3 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-2 shadow-sm">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{auctionBanner}</span>
        </div>
      )}

      {/* Mode Selector + Finalize Bar */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() =>
              onUpdateRoom((r) => ({
                ...r,
                auction: { ...r.auction, mode: 'SQUAD_45MIN' },
              }))
            }
            className={`py-2.5 px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
              auction.mode === 'SQUAD_45MIN'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Comprar Time Inteiro (45 min)
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateRoom((r) => ({
                ...r,
                auction: { ...r.auction, mode: 'CARD_1V1' },
              }))
            }
            className={`py-2.5 px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
              auction.mode === 'CARD_1V1'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Escolher Jogador por Jogador (1 a 1)
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-mono text-sm font-bold tabular-nums">
            <Clock className="w-4 h-4" />
            {formatTimerSeconds(auction.secondsRemaining)}
          </div>

          <button
            type="button"
            onClick={() => {
              if (auction.finalized) {
                onBack();
              } else {
                onFinalizeAuction();
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-extrabold whitespace-nowrap transition-colors"
          >
            <FastForward className="w-4 h-4" />
            {auction.finalized
              ? 'Entrar no Campeonato'
              : 'Concluir Leilão & Ir Jogar'}
          </button>
        </div>
      </section>

      {/* Main Split: Auction Left + Live Lineup Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Bidding Area */}
        <div className="lg:col-span-7 space-y-4">
          {auction.mode === 'SQUAD_45MIN' ? (
            <div className="space-y-4">
              <div className="bg-slate-900 text-slate-100 rounded-2xl p-4 text-xs leading-relaxed">
                Dê lances para assumir um elenco real completo. Se você já estiver na liderança, não é possível cobrir seu próprio lance até que outro clube dê um lance maior.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {auction.squadLots.map((lot) => {
                  const top3 = [...lot.players].sort((a, b) => b.ovr - a.ovr).slice(0, 3);
                  const userLeading = lot.leadingClubId === userClub.id;
                  return (
                    <article
                      key={lot.id}
                      className={`bg-white rounded-2xl border p-4 space-y-3 ${
                        lot.sold
                          ? 'border-emerald-500 bg-emerald-50/30'
                          : userLeading
                          ? 'border-emerald-500 ring-1 ring-emerald-500/40'
                          : 'border-slate-200/80'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-bold text-emerald-700">
                            Elenco · {lot.playerCount} Jogadores
                          </p>
                          <h3 className="text-lg font-extrabold text-slate-900">
                            {lot.realClubName}
                          </h3>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex flex-col items-center justify-center shrink-0">
                          <span className="text-xs font-extrabold font-mono leading-none">
                            {lot.avgOvr}
                          </span>
                          <span className="text-[8px] font-bold text-slate-300 mt-0.5">OVR</span>
                        </div>
                      </div>

                      <div className="bg-slate-50 rounded-xl p-2.5 space-y-1">
                        {top3.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between text-xs text-slate-700"
                          >
                            <span className="truncate">
                              {p.name} ({p.position})
                            </span>
                            <span className="font-mono font-bold text-slate-900 ml-2">{p.ovr}</span>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-[11px] text-slate-500">Lance Atual</p>
                          <p className="text-lg font-mono font-extrabold text-slate-900 tabular-nums">
                            {formatMoneyM(lot.currentBidM)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-[11px] text-slate-500">Liderando</p>
                          <p
                            className={`text-xs font-extrabold ${
                              userLeading ? 'text-emerald-700' : 'text-slate-900'
                            }`}
                          >
                            {lot.sold ? 'Arrematado!' : lot.leadingName}
                          </p>
                        </div>
                      </div>

                      {lot.sold ? (
                        <div className="py-2 rounded-xl bg-emerald-100 text-emerald-900 text-xs font-bold text-center">
                          Elenco no seu clube
                        </div>
                      ) : userLeading ? (
                        <div className="space-y-2">
                          <div className="py-2 px-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold text-center">
                            Você lidera este lote (proibido cobrir próprio lance)
                          </div>
                          <button
                            type="button"
                            onClick={() => claimSquadLotNow(lot.id)}
                            className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold transition-colors"
                          >
                            Arrematar Este Time Agora ({formatMoneyM(lot.currentBidM)})
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-3 gap-2">
                          {[2, 5, 10].map((inc) => {
                            const canBid =
                              !auction.finalized &&
                              userClub.budgetM >= lot.currentBidM + inc;
                            return (
                              <button
                                key={inc}
                                type="button"
                                disabled={!canBid}
                                onClick={() => placeSquadBid(lot.id, inc)}
                                className="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-extrabold transition-colors"
                              >
                                +{inc}M
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          ) : activeCard ? (
            <section className="bg-[#0B1524] text-white rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold tracking-wider text-emerald-400 uppercase">
                  {activeCard.tierLabel} · {activeCard.player.position} · CARTA{' '}
                  {auction.activeCardIndex + 1} DE {auction.cardLots.length}
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-400 text-slate-950 font-mono text-xs font-extrabold tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                  {activeCard.secondsLeft}s
                </span>
              </div>

              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-300"
                  style={{ width: `${(activeCard.secondsLeft / 6) * 100}%` }}
                />
              </div>

              {/* Card */}
              <div className="max-w-sm mx-auto rounded-2xl border-2 border-amber-400/70 bg-gradient-to-br from-[#78350F] via-[#451A03] to-[#1E1B4B] p-5 shadow-2xl">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-4xl font-extrabold font-display leading-none tabular-nums">
                      {activeCard.player.ovr}
                    </p>
                    <p className="text-sm font-bold text-amber-200 mt-1">
                      {activeCard.player.position}
                    </p>
                    <span className="inline-block mt-2 px-2.5 py-1 rounded bg-black/40 text-[11px] font-bold tracking-wider">
                      {activeCard.player.nationality} · {activeCard.player.realClubCode}
                    </span>
                  </div>
                  <div className="w-16 h-16 rounded-full bg-amber-300/20 border border-amber-300/40 flex items-center justify-center">
                    <User className="w-9 h-9 text-amber-200" />
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-white/15">
                  <p className="text-lg font-extrabold uppercase truncate">
                    {activeCard.player.name}
                  </p>
                  <p className="text-xs text-amber-200/90">
                    {activeCard.player.realClub} · {activeCard.tierLabel}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-x-6 gap-y-1 mt-3 text-xs font-mono">
                  <div className="flex justify-between">
                    <span className="text-amber-200/80">VEL</span>
                    <span className="font-bold">{activeCard.player.stats.vel}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-amber-200/80">DRI</span>
                    <span className="font-bold">{activeCard.player.stats.dri}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-amber-200/80">FIN</span>
                    <span className="font-bold">{activeCard.player.stats.fin}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-amber-200/80">DEF</span>
                    <span className="font-bold">{activeCard.player.stats.def}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-amber-200/80">PAS</span>
                    <span className="font-bold">{activeCard.player.stats.pas}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-amber-200/80">FIS</span>
                    <span className="font-bold">{activeCard.player.stats.fis}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-slate-800/70 border border-slate-700 p-4 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase">Lance Atual</p>
                  <p className="text-2xl font-mono font-extrabold text-amber-400 tabular-nums">
                    {formatMoneyM(activeCard.currentBidM)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-bold text-slate-400 uppercase">Liderando Agora</p>
                  <p
                    className={`text-sm font-extrabold ${
                      isUserLeadingActiveCard ? 'text-emerald-400' : 'text-white'
                    }`}
                  >
                    {activeCard.leadingName}
                  </p>
                </div>
              </div>

              {isUserLeadingActiveCard ? (
                <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-center text-xs font-bold text-emerald-300 inline-flex items-center justify-center gap-2 w-full">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  Você está liderando! Não é possível cobrir seu próprio lance — aguarde o relógio fechar ({activeCard.secondsLeft}s).
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2.5">
                  {[1, 5, 10].map((inc) => {
                    const target = activeCard.currentBidM + inc;
                    const canBid =
                      !auction.finalized &&
                      !activeCard.resolved &&
                      userClub.budgetM >= target;
                    return (
                      <button
                        key={inc}
                        type="button"
                        disabled={!canBid}
                        onClick={() => placeCardBid(activeCard.id, inc)}
                        className={`py-3 px-2 rounded-xl text-xs font-extrabold transition-colors disabled:opacity-40 ${
                          inc === 10
                            ? 'bg-amber-400 hover:bg-amber-500 text-slate-950'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        }`}
                      >
                        +{inc}M
                        <span className="block text-[11px] font-mono opacity-90 mt-0.5">
                          {formatMoneyM(target)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-slate-400">
                  Contratados no leilão: {userClub.players.length} jogador(es)
                </span>
                <button
                  type="button"
                  onClick={skipCard}
                  className="text-emerald-400 font-bold hover:underline"
                >
                  Pular para próxima carta →
                </button>
              </div>
            </section>
          ) : null}
        </div>

        {/* Right: Live Lineup Building */}
        <aside className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-4 sticky top-20">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 inline-flex items-center gap-1.5">
                <Users className="w-4 h-4 text-emerald-700" />
                Sua Escalação ao Vivo
              </h3>
              <p className="text-xs text-slate-500">
                {userClub.players.length > 0
                  ? `${filledStartersCount}/11 titulares · ${userClub.players.length} no elenco`
                  : leadingSquadLot
                  ? `Prévia do lance líder (${leadingSquadLot.realClubName})`
                  : 'Escolha jogadores no leilão para preencher o campo'}
              </p>
            </div>
            <select
              aria-label="Formação da escalação"
              value={userClub.tactics.formation}
              onChange={(e) => handleFormationChange(e.target.value as FormationId)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-800 bg-white"
            >
              {(Object.keys(FORMATIONS) as FormationId[]).map((f) => (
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
                        : 'bg-emerald-950/50 text-emerald-200/80 border-dashed border-white/40'
                    }`}
                  >
                    <span className="text-xs font-extrabold font-mono leading-none tabular-nums">
                      {player ? player.ovr : '--'}
                    </span>
                    <span className="text-[9px] font-bold leading-none mt-0.5">
                      {player ? player.position : slot.label}
                    </span>
                  </div>
                  <span className="mt-1 px-1.5 py-0.5 rounded bg-slate-950/85 text-white text-[10px] font-bold whitespace-nowrap max-w-[74px] truncate">
                    {player ? player.shortName : slot.label}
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
              <div className="flex flex-wrap gap-1.5">
                {previewLineup.benchIds.map((id) => {
                  const p = previewPlayers.find((pl) => pl.id === id);
                  if (!p) return null;
                  return (
                    <span
                      key={id}
                      className="px-2 py-1 rounded-lg bg-slate-100 text-[11px] font-semibold text-slate-700"
                    >
                      {p.ovr} {p.position} · {p.shortName}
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
