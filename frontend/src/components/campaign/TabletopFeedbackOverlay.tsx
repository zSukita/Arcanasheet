import { useEffect, useRef, useState } from 'react';
import { Crown, Skull, Swords, Volume2 } from 'lucide-react';
import { useWebSocket } from '@/contexts/WebSocketContext';
import { useAuth } from '@/contexts/AuthContext';
import { useCampaign } from '@/contexts/CampaignContext';
import { useCombatState, useTokenListIgnoringMovement } from '@/stores/gameStore';
import { controlsToken } from '@/utils/tokenOwnership';
import {
  playCriticalSound,
  playDiceRollSound,
  playSoundboardEffect,
  playTurnAlertSound,
  SOUNDBOARD_EFFECTS,
  type SoundboardEffectId,
} from '@/utils/tabletopSounds';
import type { DiceRolledEvent } from '@/types';

type BannerState =
  | { kind: 'nat20'; roller: string; expression: string }
  | { kind: 'nat1'; roller: string; expression: string }
  | { kind: 'turn'; name: string }
  | { kind: 'sfx'; label: string };

function detectNaturalD20(event: DiceRolledEvent): 'nat20' | 'nat1' | null {
  const breakdown = event.breakdown as unknown as {
    rolls?: Array<{ sides?: number; results?: number[]; values?: number[]; kept?: number[] }>;
    dice?: Array<{ sides?: number; results?: number[]; values?: number[]; kept?: number[] }>;
    isCritical?: boolean;
  };
  const expr = (event.expression || '').toLowerCase();
  if (!expr.includes('d20')) return null;

  if (breakdown?.isCritical) return 'nat20';

  const groups = breakdown?.rolls ?? breakdown?.dice ?? [];
  for (const g of groups) {
    if (g.sides !== 20) continue;
    const vals = g.kept ?? g.results ?? g.values ?? [];
    if (vals.length === 0) continue;
    // Check if the single active d20 roll landed on 20 or 1
    if (vals.includes(20)) return 'nat20';
    if (vals.includes(1) && vals.length === 1) return 'nat1';
  }
  return null;
}

export default function TabletopFeedbackOverlay() {
  const { socket } = useWebSocket();
  const { user } = useAuth();
  const { userRole } = useCampaign();
  const combatState = useCombatState();
  const tokens = useTokenListIgnoringMovement();

  const [banner, setBanner] = useState<BannerState | null>(null);
  const timerRef = useRef<number | null>(null);
  const lastTurnKeyRef = useRef<string | null>(null);
  const originalTitleRef = useRef<string>('');

  const showBanner = (next: BannerState, durationMs = 3200) => {
    setBanner(next);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setBanner(null), durationMs);
  };

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (originalTitleRef.current) {
        document.title = originalTitleRef.current;
      }
    };
  }, []);

  // Dice roll SFX + Nat 20 / Nat 1 banner
  useEffect(() => {
    if (!socket) return;

    const handleRoll = (data: DiceRolledEvent) => {
      const isMine = !!user && data.userId === user.id;
      if (data.secret && !isMine && userRole !== 'GM') return;

      const nat = detectNaturalD20(data);
      playDiceRollSound();

      if (nat && !data.secret) {
        const roller = data.characterName || data.userName || 'Jogador';
        window.setTimeout(() => playCriticalSound(nat), 150);
        showBanner({ kind: nat, roller, expression: data.expression });
      }
    };

    socket.onDiceRolled(handleRoll);
    return () => {
      socket.off('dice.rolled', handleRoll);
    };
  }, [socket, user, userRole]);

  // Synchronized GM Soundboard SFX
  useEffect(() => {
    if (!socket) return;
    const handleSfx = (data: { soundId: string }) => {
      const meta = SOUNDBOARD_EFFECTS.find((e) => e.id === data.soundId);
      if (!meta) return;
      playSoundboardEffect(meta.id as SoundboardEffectId);
      showBanner({ kind: 'sfx', label: meta.label }, 2000);
    };
    socket.onSoundboardPlayed(handleSfx);
    return () => {
      socket.off('soundboard.played', handleSfx);
    };
  }, [socket]);

  // "É a sua vez!" initiative turn alert
  useEffect(() => {
    if (!combatState?.active || !combatState.currentTokenId || !user) {
      lastTurnKeyRef.current = null;
      return;
    }

    const active = combatState.combatants.find((c) => c.tokenId === combatState.currentTokenId);
    if (!active) return;

    const turnKey = `${combatState.round}:${combatState.currentTokenId}`;
    if (lastTurnKeyRef.current === turnKey) return;
    lastTurnKeyRef.current = turnKey;

    const token = tokens.find((t) => t.id === active.tokenId);
    const isMyTurn = token ? controlsToken(token, user.id, userRole) : false;
    if (!isMyTurn) return;

    playTurnAlertSound();
    showBanner({ kind: 'turn', name: active.name || token?.name || 'Seu personagem' }, 4200);

    if (!originalTitleRef.current) {
      originalTitleRef.current = document.title;
    }
    document.title = `Sua vez! — ${originalTitleRef.current}`;

    const restore = () => {
      if (originalTitleRef.current) {
        document.title = originalTitleRef.current;
      }
    };
    window.addEventListener('focus', restore, { once: true });
    return () => {
      window.removeEventListener('focus', restore);
    };
  }, [combatState, tokens, user, userRole]);

  if (!banner) return null;

  const isNat20 = banner.kind === 'nat20';
  const isNat1 = banner.kind === 'nat1';
  const isSfx = banner.kind === 'sfx';

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-16 z-50 flex justify-center px-4"
    >
      <div
        className={[
          'flex items-center gap-3 rounded-2xl border px-5 py-3 shadow-2xl backdrop-blur-md transition-all',
          isNat20
            ? 'bg-amber-950/90 border-amber-400/70 text-amber-100'
            : isNat1
            ? 'bg-rose-950/90 border-rose-400/70 text-rose-100'
            : 'bg-parchment/95 border-brand/60 text-ink',
        ].join(' ')}
      >
        <div
          className={[
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
            isNat20
              ? 'bg-amber-400/20 text-amber-300'
              : isNat1
              ? 'bg-rose-400/20 text-rose-300'
              : 'bg-brand/15 text-brand-ink',
          ].join(' ')}
        >
          {isNat20 ? (
            <Crown className="h-5 w-5" aria-hidden="true" />
          ) : isNat1 ? (
            <Skull className="h-5 w-5" aria-hidden="true" />
          ) : isSfx ? (
            <Volume2 className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Swords className="h-5 w-5" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-extrabold uppercase tracking-wider">
            {isNat20
              ? 'Crítico! 20 Natural'
              : isNat1
              ? 'Falha Crítica! 1 Natural'
              : isSfx
              ? banner.label
              : 'É a sua vez!'}
          </p>
          <p className="text-xs opacity-90 truncate">
            {banner.kind === 'turn'
              ? `${banner.name} age agora na iniciativa`
              : banner.kind === 'sfx'
              ? 'Efeito sonoro disparado pelo Mestre'
              : `${banner.roller} • ${banner.expression}`}
          </p>
        </div>
      </div>
    </div>
  );
}
