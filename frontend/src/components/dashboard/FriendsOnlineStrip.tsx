import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { Users, ArrowRight } from 'lucide-react';
import { api } from '@/services/api';
import type { FriendEntry, FriendPresenceStatus } from '@/types';
import { cn } from '@/utils/cn';

const STATUS_DOT: Record<FriendPresenceStatus, { className: string; label: string }> = {
  in_campaign: { className: 'bg-accent', label: 'Em mesa' },
  online: { className: 'bg-success', label: 'Online' },
  offline: { className: 'bg-ink-muted/40', label: 'Offline' },
};

export default function FriendsOnlineStrip() {
  const navigate = useNavigate();
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [incomingCount, setIncomingCount] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await api.getFriends();
        if (!active) return;
        setFriends(data.friends);
        setIncomingCount(data.incoming.length);
        setLoaded(true);
      } catch {
        // Non-fatal widget.
      }
    };
    void load();
    const interval = window.setInterval(() => void load(), 30_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  if (!loaded) return null;

  const onlineFriends = friends.filter((f) => f.status !== 'offline');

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
              ? friends.length === 0
                ? 'Adicione seus amigos para ver quem está online'
                : 'Nenhum amigo online agora'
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
