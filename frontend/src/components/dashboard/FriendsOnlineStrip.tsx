import { useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Users, ArrowRight } from 'lucide-react';
import { api } from '@/services/api';
import type { FriendPresenceStatus } from '@/types';
import { cn } from '@/utils/cn';

const STATUS_DOT: Record<FriendPresenceStatus, { className: string; label: string }> = {
  in_campaign: { className: 'bg-accent', label: 'Em mesa' },
  online: { className: 'bg-success', label: 'Online' },
  offline: { className: 'bg-ink-muted/40', label: 'Offline' },
};

export default function FriendsOnlineStrip() {
  const navigate = useNavigate();

  // Shares the same cache entry as AppNavBar's notification badge
  const { data } = useQuery({
    queryKey: ['nav-friends-overview'],
    queryFn: () => api.getFriends(),
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: false,
  });

  if (!data) return null;

  const friends = data.friends;
  const incomingCount = data.incoming.length;
  const onlineFriends = friends.filter((f) => f.status !== 'offline');

  // Compact single-line bar when there are no friends or pending requests yet
  if (friends.length === 0 && incomingCount === 0) {
    return (
      <div className="glass-panel px-4 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-[13px] text-ink-secondary min-w-0">
          <Users className="w-4 h-4 text-success-ink shrink-0" aria-hidden="true" />
          <span className="truncate">Nenhum amigo adicionado ainda</span>
        </div>
        <button
          type="button"
          onClick={() => navigate('/friends')}
          className="text-[13px] font-semibold text-brand-ink hover:underline inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
        >
          <span>Adicionar amigos</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <section className="glass-panel p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3.5">
      <div className="flex items-center gap-3 min-w-0 shrink-0">
        <div className="p-2 rounded-xl bg-success/15 text-success-ink">
          <Users className="w-5 h-5" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-sm font-semibold text-brand-ink flex items-center gap-2">
            <span>Amigos Online</span>
            {incomingCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[11px] font-bold bg-danger-fill text-white">
                +{incomingCount} pedido{incomingCount > 1 ? 's' : ''}
              </span>
            )}
          </h2>
          <p className="text-[13px] text-ink-secondary">
            {onlineFriends.length === 0
              ? 'Nenhum amigo online agora'
              : onlineFriends.length === 1
                ? '1 amigo disponível agora'
                : `${onlineFriends.length} amigos disponíveis agora`}
          </p>
        </div>
      </div>

      {onlineFriends.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar flex-1 min-w-0">
          {onlineFriends.slice(0, 6).map((f) => {
            const dot = STATUS_DOT[f.status];
            return (
              <div
                key={f.friendshipId}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface/80 border border-brand/15 text-[13px] shrink-0"
              >
                <span className={cn('w-2.5 h-2.5 rounded-full', dot.className)} aria-label={dot.label} />
                <span className="font-medium text-ink max-w-[120px] truncate">{f.displayName}</span>
              </div>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={() => navigate('/friends')}
        className="sm:ml-auto min-h-[40px] px-3.5 rounded-lg inline-flex items-center justify-center gap-1.5 text-[13px] font-semibold text-brand-ink bg-brand/10 hover:bg-brand/20 border border-brand/20 transition-colors shrink-0 tap-feedback"
      >
        <span>Gerenciar Amigos</span>
        <ArrowRight className="w-4 h-4" aria-hidden="true" />
      </button>
    </section>
  );
}
