import { useState, useEffect, useCallback } from 'react';
import {
  Users,
  UserPlus,
  UserCheck,
  UserMinus,
  EyeOff,
  Eye,
  Search,
  Loader2,
  Check,
  X,
  RefreshCw,
} from 'lucide-react';
import { api } from '@/services/api';
import { useToast } from '@/contexts/ToastContext';
import { readAppearOffline, setAppearOffline } from '@/contexts/PresenceBridge';
import type { FriendEntry, FriendPresenceStatus, FriendRequestEntry, FriendSearchUser } from '@/types';
import { apiErrorMessage } from '@/utils/errors';
import { cn } from '@/utils/cn';
import Button from '@/components/ui/Button';

type FriendsTab = 'friends' | 'requests' | 'add';

const STATUS_DOT: Record<FriendPresenceStatus, { className: string; label: string }> = {
  in_campaign: { className: 'bg-accent', label: 'Em mesa' },
  online: { className: 'bg-success', label: 'Online' },
  offline: { className: 'bg-ink-muted/40', label: 'Offline' },
};

function Avatar({ url, name }: { url: string | null; name: string }) {
  return (
    <div className="w-10 h-10 rounded-full bg-brand/15 border border-brand/25 flex items-center justify-center overflow-hidden shrink-0 text-sm font-semibold text-brand-ink">
      {url ? (
        <img src={url} alt="" className="w-full h-full object-cover" />
      ) : (
        <span>{name.charAt(0).toUpperCase()}</span>
      )}
    </div>
  );
}

export default function FriendsPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState<FriendsTab>('friends');
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [incoming, setIncoming] = useState<FriendRequestEntry[]>([]);
  const [outgoing, setOutgoing] = useState<FriendRequestEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [invisible, setInvisible] = useState<boolean>(() => readAppearOffline());

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<FriendSearchUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const loadFriends = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await api.getFriends();
      setFriends(data.friends);
      setIncoming(data.incoming);
      setOutgoing(data.outgoing);
    } catch (err) {
      if (!silent) showToast(apiErrorMessage(err) || 'Falha ao carregar amigos', 'error');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadFriends(false);
    const interval = window.setInterval(() => void loadFriends(true), 20_000);
    return () => window.clearInterval(interval);
  }, [loadFriends]);

  useEffect(() => {
    if (tab !== 'add') return;
    const term = query.trim();
    if (!term) {
      setResults([]);
      setHasSearched(false);
      setSearching(false);
      return;
    }

    let active = true;
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.searchFriends(term);
        if (!active) return;
        setResults(res.users);
        setHasSearched(true);
      } catch (err) {
        if (active) showToast(apiErrorMessage(err) || 'Falha ao buscar jogadores', 'error');
      } finally {
        if (active) setSearching(false);
      }
    }, 300);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, tab, showToast]);

  const handleToggleInvisible = async () => {
    const next = !invisible;
    setInvisible(next);
    setAppearOffline(next);
    try {
      await api.updatePresence({ state: 'online', invisible: next });
      showToast(next ? 'Modo invisível ativado — você aparece como Offline.' : 'Você agora aparece como Online.', 'info');
    } catch {
      // PresenceBridge will retry on next heartbeat.
    }
  };

  const handleSendRequest = async (userId: string, name: string) => {
    try {
      const { autoAccepted } = await api.sendFriendRequest(userId);
      setResults((prev) => prev.filter((u) => u.id !== userId));
      showToast(
        autoAccepted
          ? `Você e ${name} agora são amigos!`
          : `Pedido de amizade enviado para ${name}.`,
        'success'
      );
      await loadFriends(true);
    } catch (err) {
      showToast(apiErrorMessage(err) || 'Não foi possível enviar o pedido', 'error');
    }
  };

  const handleAccept = async (friendshipId: string, name: string) => {
    try {
      await api.acceptFriendRequest(friendshipId);
      showToast(`${name} foi adicionado(a) aos seus amigos!`, 'success');
      await loadFriends(true);
    } catch (err) {
      showToast(apiErrorMessage(err) || 'Não foi possível aceitar o pedido', 'error');
    }
  };

  const handleRemove = async (friendshipId: string, msg: string) => {
    try {
      await api.removeFriend(friendshipId);
      showToast(msg, 'info');
      await loadFriends(true);
    } catch (err) {
      showToast(apiErrorMessage(err) || 'Operação falhou', 'error');
    }
  };

  const onlineCount = friends.filter((f) => f.status !== 'offline').length;

  return (
    <div className="min-h-page">
      <header className="border-b border-brand/15 bg-parchment/85 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-brand/15 text-brand-ink shrink-0">
              <Users className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-brand-ink font-heading truncate">
                Amigos
              </h1>
              <p className="text-[13px] text-ink-secondary">
                {onlineCount === 1
                  ? '1 amigo online agora'
                  : `${onlineCount} amigos online agora`}
                {friends.length > 0 ? ` · ${friends.length} no total` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant={invisible ? 'secondary' : 'ghost'}
              onClick={() => void handleToggleInvisible()}
              className="min-h-[44px] px-3.5 text-[13px] inline-flex items-center gap-2 tap-feedback"
              title="Quando ativado, você aparece como Offline para seus amigos"
            >
              {invisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              <span>{invisible ? 'Invisível' : 'Online'}</span>
            </Button>
            <Button
              variant="secondary"
              onClick={() => void loadFriends(false)}
              disabled={loading}
              aria-label="Atualizar lista de amigos"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center tap-feedback"
            >
              <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
            </Button>
          </div>
        </div>
      </header>

      <main id="main-content" className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Tabs */}
        <div role="tablist" aria-label="Abas de amigos" className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'friends'}
            onClick={() => setTab('friends')}
            className={cn(
              'min-h-[44px] px-4 rounded-full border text-[13px] inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors tap-feedback',
              tab === 'friends'
                ? 'bg-brand text-brand-text border-brand font-semibold'
                : 'bg-surface/80 text-ink-secondary border-brand/20 hover:text-ink font-medium'
            )}
          >
            <Users className="w-4 h-4" />
            <span>Meus Amigos ({friends.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'requests'}
            onClick={() => setTab('requests')}
            className={cn(
              'min-h-[44px] px-4 rounded-full border text-[13px] inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors tap-feedback',
              tab === 'requests'
                ? 'bg-brand text-brand-text border-brand font-semibold'
                : 'bg-surface/80 text-ink-secondary border-brand/20 hover:text-ink font-medium'
            )}
          >
            <UserCheck className="w-4 h-4" />
            <span>Pedidos</span>
            {incoming.length > 0 && (
              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-danger-fill text-white">
                {incoming.length}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'add'}
            onClick={() => setTab('add')}
            className={cn(
              'min-h-[44px] px-4 rounded-full border text-[13px] inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors tap-feedback',
              tab === 'add'
                ? 'bg-brand text-brand-text border-brand font-semibold'
                : 'bg-surface/80 text-ink-secondary border-brand/20 hover:text-ink font-medium'
            )}
          >
            <UserPlus className="w-4 h-4" />
            <span>Adicionar Amigo</span>
          </button>
        </div>

        {/* Friends List */}
        {tab === 'friends' && (
          <div className="space-y-3">
            {loading ? (
              <div className="glass-panel p-8 flex items-center justify-center gap-2 text-ink-secondary">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Carregando amigos...</span>
              </div>
            ) : friends.length === 0 ? (
              <div className="glass-panel p-10 text-center space-y-3">
                <Users className="w-10 h-10 mx-auto text-brand-ink/40" />
                <h2 className="text-lg font-semibold text-brand-ink">Nenhum amigo ainda</h2>
                <p className="text-sm text-ink-secondary max-w-md mx-auto">
                  Busque seus colegas pelo nome de exibição para ver quem está online e convidar para mesas em 1 clique.
                </p>
                <Button onClick={() => setTab('add')} className="min-h-[44px] inline-flex items-center gap-2">
                  <UserPlus className="w-4 h-4" />
                  Adicionar Amigo
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {friends.map((friend) => {
                  const dot = STATUS_DOT[friend.status];
                  return (
                    <div
                      key={friend.friendshipId}
                      className="glass-panel p-4 flex items-center gap-3.5"
                    >
                      <div className="relative shrink-0">
                        <Avatar url={friend.avatarUrl} name={friend.displayName} />
                        <span
                          aria-label={dot.label}
                          className={cn(
                            'absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-surface',
                            dot.className
                          )}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-ink truncate">{friend.displayName}</p>
                        <p className="text-[13px] text-ink-secondary truncate">
                          {dot.label}
                          {friend.campaignName ? ` · ${friend.campaignName}` : ''}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        onClick={() => void handleRemove(friend.friendshipId, `${friend.displayName} foi removido(a).`)}
                        aria-label={`Remover ${friend.displayName}`}
                        className="min-h-[40px] min-w-[40px] text-ink-secondary hover:text-danger-ink"
                      >
                        <UserMinus className="w-4 h-4" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Requests */}
        {tab === 'requests' && (
          <div className="space-y-6">
            <section className="space-y-3">
              <h2 className="text-base font-semibold text-brand-ink">Recebidos ({incoming.length})</h2>
              {incoming.length === 0 ? (
                <div className="glass-panel p-6 text-sm text-ink-secondary">
                  Nenhum pedido de amizade pendente.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {incoming.map((req) => (
                    <div key={req.friendshipId} className="glass-panel p-4 flex items-center gap-3">
                      <Avatar url={req.avatarUrl} name={req.displayName} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-ink truncate">{req.displayName}</p>
                        <p className="text-[13px] text-ink-secondary">Quer ser seu amigo</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          onClick={() => void handleAccept(req.friendshipId, req.displayName)}
                          className="min-h-[40px] px-3 inline-flex items-center gap-1.5 text-[13px]"
                        >
                          <Check className="w-4 h-4" />
                          <span>Aceitar</span>
                        </Button>
                        <Button
                          variant="secondary"
                          onClick={() => void handleRemove(req.friendshipId, 'Pedido recusado.')}
                          aria-label={`Recusar pedido de ${req.displayName}`}
                          className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center"
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-3">
              <h2 className="text-base font-semibold text-brand-ink">Enviados ({outgoing.length})</h2>
              {outgoing.length === 0 ? (
                <div className="glass-panel p-6 text-sm text-ink-secondary">
                  Nenhum pedido enviado aguardando resposta.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {outgoing.map((req) => (
                    <div key={req.friendshipId} className="glass-panel p-4 flex items-center gap-3">
                      <Avatar url={req.avatarUrl} name={req.displayName} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-ink truncate">{req.displayName}</p>
                        <p className="text-[13px] text-ink-secondary">Aguardando resposta</p>
                      </div>
                      <Button
                        variant="secondary"
                        onClick={() => void handleRemove(req.friendshipId, 'Pedido cancelado.')}
                        className="min-h-[40px] px-3 text-[13px]"
                      >
                        Cancelar
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* Add Friend */}
        {tab === 'add' && (
          <section className="glass-panel p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-brand-ink">Buscar jogador</h2>
              <p className="text-[13px] text-ink-secondary">
                Digite o nome de exibição do seu amigo. E-mails nunca são exibidos.
              </p>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-ink-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ex.: Lucas, Aria..."
                aria-label="Buscar jogador por nome de exibição"
                className="input-cozy w-full h-11 pl-10 pr-4 text-sm rounded-lg"
              />
            </div>

            {searching && (
              <div className="flex items-center gap-2 text-sm text-ink-secondary">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Buscando...</span>
              </div>
            )}

            {!searching && hasSearched && results.length === 0 && (
              <p className="text-sm text-ink-secondary">
                Nenhum jogador encontrado com esse nome (ou vocês já são amigos).
              </p>
            )}

            {results.length > 0 && (
              <div className="space-y-2">
                {results.map((user) => (
                  <div
                    key={user.id}
                    className="p-3 rounded-lg border border-brand/15 bg-surface/60 flex items-center gap-3"
                  >
                    <Avatar url={user.avatarUrl} name={user.displayName} />
                    <span className="flex-1 text-sm font-medium text-ink truncate">
                      {user.displayName}
                    </span>
                    <Button
                      onClick={() => void handleSendRequest(user.id, user.displayName)}
                      className="min-h-[40px] px-3.5 text-[13px] inline-flex items-center gap-1.5"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Adicionar</span>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
