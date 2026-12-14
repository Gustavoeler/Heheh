import React, { useState } from 'react';
import { ArrowLeft, Lock, Search, Unlock, X } from 'lucide-react';
import { Club, MarketListing, PositionGroup, Room } from '../types/game';
import { isMarketOpenForRoom } from '../utils/engine';
import { formatMoneyM, getPositionBadgeColor, getPositionGroup } from '../utils/formatters';

interface MarketViewProps {
  room: Room;
  userClub: Club;
  onBuyListing: (listing: MarketListing) => { ok: boolean; message: string };
  onCancelListing: (listingId: string) => void;
  onBack: () => void;
}

export const MarketView: React.FC<MarketViewProps> = ({
  room,
  userClub,
  onBuyListing,
  onCancelListing,
  onBack,
}) => {
  const [filter, setFilter] = useState<'ALL' | PositionGroup>('ALL');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const marketOpen = isMarketOpenForRoom(room);

  const filtered = room.marketListings
    .filter((item) => {
      if (filter !== 'ALL' && getPositionGroup(item.player.position) !== filter) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          item.player.name.toLowerCase().includes(q) ||
          item.player.realClub.toLowerCase().includes(q) ||
          item.player.position.toLowerCase().includes(q) ||
          item.sellerName.toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => {
      const aOwn = a.sellerClubId === userClub.id ? 1 : 0;
      const bOwn = b.sellerClubId === userClub.id ? 1 : 0;
      if (aOwn !== bOwn) return bOwn - aOwn;
      return b.player.ovr - a.player.ovr;
    });

  const handleBuy = (listing: MarketListing) => {
    const res = onBuyListing(listing);
    setFeedback(res);
    setTimeout(() => setFeedback(null), 2600);
  };

  return (
    <div className="space-y-5 pb-8">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar
        </button>
        <div className="text-xs font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl">
          Caixa: {formatMoneyM(userClub.budgetM)}
        </div>
      </div>

      {/* Status Banner */}
      <div
        className={`rounded-2xl p-4 border flex items-center gap-3 ${
          marketOpen
            ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
            : 'bg-amber-50/80 border-amber-200 text-amber-950'
        }`}
      >
        <div className="w-10 h-10 rounded-xl bg-white/80 flex items-center justify-center shrink-0">
          {marketOpen ? (
            <Unlock className="w-5 h-5 text-emerald-700" />
          ) : (
            <Lock className="w-5 h-5 text-amber-700" />
          )}
        </div>
        <div>
          <h2 className="text-base font-extrabold">
            {marketOpen
              ? 'Janela de Transferências Aberta!'
              : 'Janela de Transferências Fechada'}
          </h2>
          <p className="text-xs opacity-85">
            Rodada atual: {room.currentRound}/{room.totalRounds} ·{' '}
            {room.marketRule === 'ALWAYS_OPEN'
              ? 'Mercado aberto entre todas as partidas'
              : 'Abre a cada 3 rodadas (das 20h às 09h)'}
            {' · '}Jogadores do leilão entram aqui apenas se algum clube colocar à venda.
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-bold ${
            feedback.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* Filter & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
          {(['ALL', 'GOL', 'DEF', 'MEI', 'ATA'] as const).map((pos) => (
            <button
              key={pos}
              type="button"
              onClick={() => setFilter(pos)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                filter === pos
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {pos === 'ALL' ? 'Todos' : pos}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar jogador ou clube..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      {/* Listings */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center text-sm text-slate-500">
          Nenhum jogador disponível com este filtro.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {filtered.map((item) => {
            const isOwnListing = item.sellerClubId === userClub.id;
            const canAfford = userClub.budgetM >= item.priceM;
            return (
              <div
                key={item.id}
                className={`bg-white rounded-2xl border p-4 space-y-2.5 ${
                  isOwnListing ? 'border-amber-300 bg-amber-50/20' : 'border-slate-200/80'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>
                    {isOwnListing
                      ? 'Seu anúncio · Recebe ao vender'
                      : `Vendedor: ${item.sellerName}`}
                  </span>
                  <span className="font-mono font-bold text-slate-700">
                    {formatMoneyM(item.priceM)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-12 h-12 rounded-xl flex flex-col items-center justify-center shrink-0 ${getPositionBadgeColor(
                        item.player.position
                      )}`}
                    >
                      <span className="text-sm font-extrabold font-mono leading-none tabular-nums">
                        {item.player.ovr}
                      </span>
                      <span className="text-[10px] font-bold leading-none mt-0.5">
                        {item.player.position}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-slate-900 truncate">
                        {item.player.name}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {item.player.realClub} · {item.player.age} anos · Energia{' '}
                        {item.player.energy}%
                      </p>
                    </div>
                  </div>

                  {isOwnListing ? (
                    <button
                      type="button"
                      onClick={() => {
                        onCancelListing(item.id);
                        setFeedback({
                          ok: true,
                          message: `${item.player.shortName} retirado da lista de vendas.`,
                        });
                        setTimeout(() => setFeedback(null), 2600);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-extrabold whitespace-nowrap shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                      Retirar
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!marketOpen || !canAfford}
                      onClick={() => handleBuy(item)}
                      className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors ${
                        marketOpen && canAfford
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      Contratar {formatMoneyM(item.priceM)}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
