/**
 * GmFogControls
 * GM-only fog of war controls panel.
 * Carries the per-map switch: with fog on, the GM reveals or hides regions
 * by dragging a box over the map (the selection snaps to whole grid squares)
 * plus bulk reveal/hide actions; with fog off the panel says so and offers
 * nothing that would change what players see.
 */

import { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export type FogToolMode = 'fog-reveal' | 'fog-hide' | null;

interface GmFogControlsProps {
  fogMode: FogToolMode;
  onFogModeChange: (mode: FogToolMode) => void;
  onRevealAll: () => void;
  onHideAll: () => void;
  /** Whether manual fog applies on this map. */
  fogEnabled: boolean;
  /** The GM ticked or unticked "Fog of war on this map". */
  onFogEnabledChange: (enabled: boolean) => void;
  /**
   * Forget what every player has seen of this map. Absent when the map has
   * no explored memory to forget (lighting off, or the setting off).
   */
  onResetExploration?: () => void;
  /**
   * Called when the panel is folded away, so the tool it holds can be put
   * down with it. Leaving a fog tool armed behind a closed panel means the
   * next drag on the map reveals or hides ground with nothing on screen
   * saying why.
   */
  onCollapse?: () => void;
}

/**
 * A Confirm? state's pulse: a ring round the button, so its label keeps its
 * contrast through the pulse (GmFogControls.test.tsx). Its colour is the fill's.
 */
function ConfirmPulse({ ring }: { ring: 'ring-lime-300' | 'ring-warning' }) {
  return <span aria-hidden="true" className={`absolute inset-0 rounded ring-2 ${ring} animate-pulse pointer-events-none`} />;
}

export default function GmFogControls({
  fogMode,
  onFogModeChange,
  onRevealAll,
  onHideAll,
  fogEnabled,
  onFogEnabledChange,
  onResetExploration,
  onCollapse,
}: GmFogControlsProps) {
  const [confirmRevealAll, setConfirmRevealAll] = useState(false);
  const [confirmHideAll, setConfirmHideAll] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleResetExploration = () => {
    if (!confirmReset) { setConfirmReset(true); return; }
    setConfirmReset(false);
    onResetExploration?.();
  };
  // Folded away to begin with, like the other map tools: a GM arriving at the
  // table wants to see the map, not three open panels over it.
  const [collapsed, setCollapsed] = useState(true);
  const bodyId = useId();

  const handleRevealAll = () => {
    if (!confirmRevealAll) { setConfirmRevealAll(true); return; }
    setConfirmRevealAll(false);
    onRevealAll();
  };

  const handleHideAll = () => {
    if (!confirmHideAll) { setConfirmHideAll(true); return; }
    setConfirmHideAll(false);
    onHideAll();
  };

  return (
    <div className="flex flex-col gap-0 bg-stone-800/90 rounded-lg border border-warm-amber/20 min-w-[160px] overflow-hidden">
      {/* Header with collapse toggle */}
      <button
        type="button"
        aria-expanded={!collapsed}
        aria-controls={bodyId}
        className="touch-target w-full flex items-center justify-between px-2 py-1.5 cursor-pointer hover:bg-stone-700/50 select-none"
        onClick={() => {
          const next = !collapsed;
          setCollapsed(next);
          if (next) onCollapse?.();
        }}
      >
        <span className="text-xs text-amber-300 font-medium uppercase tracking-wide">Névoa de Guerra</span>
        <span className="text-stone-400 text-xs" aria-hidden="true">{collapsed ? '▶' : '▼'}</span>
      </button>
    {!collapsed && (
      <div id={bodyId} className="flex flex-col gap-2 p-2 pt-1">

      {/* The per-map switch. Off puts an armed tool down first: a reveal box
          dragged with fog off would change nothing players can see. */}
      <label className="touch-target flex items-center gap-2 px-1 py-0.5 text-xs text-stone-300 cursor-pointer select-none">
        <input
          type="checkbox"
          className="w-3.5 h-3.5 accent-lime-500"
          checked={fogEnabled}
          onChange={(e) => {
            const next = e.target.checked;
            if (!next) onFogModeChange(null);
            onFogEnabledChange(next);
          }}
          aria-label="Névoa de guerra neste mapa"
        />
        Névoa de guerra neste mapa
      </label>

      {!fogEnabled && (
        <p className="px-1 text-[11px] leading-snug text-stone-400">
          A névoa está desativada. Os jogadores veem o mapa inteiro (a iluminação dinâmica ainda se aplica).
          O que você revelou fica salvo para quando reativá-la.
        </p>
      )}

      {fogEnabled && (<>
      {/* Mode toggle */}
      <div className="flex gap-1">
        <button
          onClick={() => onFogModeChange(fogMode === 'fog-reveal' ? null : 'fog-reveal')}
          className={`touch-target flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded text-xs font-medium transition-colors ${
            fogMode === 'fog-reveal'
              ? 'bg-lime-600/30 text-lime-400 border border-lime-500/50'
              : 'bg-stone-700/50 text-stone-300 border border-stone-600/50 hover:bg-stone-700'
          }`}
          title="Revelar - arraste uma caixa sobre o mapa para revelá-la aos jogadores"
          aria-label="Caixa de revelar névoa"
        >
          <Eye className="w-3.5 h-3.5" />
          Revelar
        </button>
        <button
          onClick={() => onFogModeChange(fogMode === 'fog-hide' ? null : 'fog-hide')}
          className={`touch-target flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded text-xs font-medium transition-colors ${
            fogMode === 'fog-hide'
              ? 'bg-warning/30 text-warning-ink border border-warning/50'
              : 'bg-stone-700/50 text-stone-300 border border-stone-600/50 hover:bg-stone-700'
          }`}
          title="Ocultar - arraste uma caixa sobre o mapa para ocultá-la dos jogadores"
          aria-label="Caixa de ocultar névoa"
        >
          <EyeOff className="w-3.5 h-3.5" />
          Ocultar
        </button>
      </div>

      {/* How-to hint — only while a mode is armed */}
      {fogMode && (
        <p className="px-1 text-[11px] leading-snug text-stone-400">
          Arraste uma caixa sobre o mapa. A seleção se alinha a quadrados inteiros -
          clique em um único quadrado para {fogMode === 'fog-reveal' ? 'revelar' : 'ocultar'} apenas ele.
          <span className="block mt-0.5 text-stone-500">Esc ou arrastar com o botão direito cancela.</span>
        </p>
      )}

      {/* Bulk actions */}
      <div className="flex gap-1 pt-1 border-t border-stone-700/50">
        {/* Each Confirm? state takes dark text on its light fill, readable
            in every theme, and pulses a ring round it, never its label. */}
        <button
          onClick={handleRevealAll}
          className={`touch-target relative flex-1 px-2 py-1 rounded text-xs font-medium transition-colors ${
            confirmRevealAll
              ? 'bg-lime-500 text-stone-900'
              : 'bg-stone-700/50 text-stone-300 border border-stone-600/50 hover:bg-lime-700/30 hover:text-lime-400'
          }`}
          title={confirmRevealAll ? 'Clique novamente para confirmar: revelar o mapa inteiro' : 'Revelar tudo - mostrar o mapa inteiro aos jogadores'}
          aria-label="Revelar o mapa inteiro"
          onBlur={() => setConfirmRevealAll(false)}
        >
          {confirmRevealAll && <ConfirmPulse ring="ring-lime-300" />}
          {confirmRevealAll ? 'Confirmar?' : 'Revelar tudo'}
        </button>
        <button
          onClick={handleHideAll}
          className={`touch-target relative flex-1 px-2 py-1 rounded text-xs font-medium transition-colors ${
            confirmHideAll
              ? 'bg-warning text-stone-900'
              : 'bg-stone-700/50 text-stone-300 border border-stone-600/50 hover:bg-warning/30 hover:text-warning-ink'
          }`}
          title={confirmHideAll ? 'Clique novamente para confirmar: ocultar o mapa inteiro' : 'Ocultar tudo - cobrir o mapa inteiro com névoa'}
          aria-label="Ocultar o mapa inteiro"
          onBlur={() => setConfirmHideAll(false)}
        >
          {confirmHideAll && <ConfirmPulse ring="ring-warning" />}
          {confirmHideAll ? 'Confirmar?' : 'Ocultar tudo'}
        </button>
      </div>
      </>)}

      {/* Explored memory is separate from fog: it is what players' own
          vision has uncovered on a lit map, and only the GM can forget it. */}
      {onResetExploration && (
        <div className="pt-1 border-t border-stone-700/50">
          <button
            onClick={handleResetExploration}
            className={`touch-target relative w-full px-2 py-1 rounded text-xs font-medium transition-colors ${
              confirmReset
                ? 'bg-warning text-stone-900'
                : 'bg-stone-700/50 text-stone-300 border border-stone-600/50 hover:bg-warning/30 hover:text-warning-ink'
            }`}
            title={confirmReset ? 'Clique novamente para confirmar: esquecer o que todos os jogadores viram' : 'Redefinir áreas exploradas: os jogadores esquecem o que já viram deste mapa'}
            aria-label="Redefinir áreas exploradas"
            onBlur={() => setConfirmReset(false)}
          >
            {confirmReset && <ConfirmPulse ring="ring-warning" />}
            {confirmReset ? 'Confirmar?' : 'Redefinir áreas exploradas'}
          </button>
          <p className="px-1 mt-1 text-[10px] leading-snug text-stone-500">
            Esquece o que todos os jogadores já viram deste mapa. A visão atual deles não muda.
          </p>
        </div>
      )}
    </div>
    )}
    </div>
  );
}
