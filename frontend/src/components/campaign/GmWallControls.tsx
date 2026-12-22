/**
 * GmWallControls
 * GM-only wall segment drawing tool controls panel.
 * Supports wall type selection, snap-to-grid, delete mode,
 * custom wall color, split mode, erase brush, brush paint tool,
 * and inline type picker for selected segments.
 */

import { useEffect, useId, useRef, useState } from 'react';
import type { WallType } from '@/types/walls';

export type WallToolMode = 'wall-draw' | 'wall-select' | 'wall-split' | 'wall-erase' | 'wall-polygon' | 'wall-brush' | null;

export const WALL_PRESET_COLORS = [
  { label: 'Laranja (padrão)', value: '#f97316' },
  { label: 'Branco', value: '#ffffff' },
  { label: 'Amarelo', value: '#facc15' },
  { label: 'Ciano', value: '#22d3ee' },
  { label: 'Vermelho', value: '#ef4444' },
  { label: 'Verde', value: '#4ade80' },
];

export interface GmWallControlsProps {
  wallMode: WallToolMode;
  onWallModeChange: (mode: WallToolMode) => void;
  onCollapse?: () => void;
  wallType: WallType;
  onWallTypeChange: (type: WallType) => void;
  snapToGrid: boolean;
  onSnapToGridChange: (snap: boolean) => void;
  snapToEndpoint: boolean;
  onSnapToEndpointChange: (snap: boolean) => void;
  wallCount: number;
  onClearAll: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  wallColor: string;
  onWallColorChange: (color: string) => void;
  selectedSegmentType?: WallType | null;
  onSelectedTypeChange?: (type: WallType) => void;
  /** How many walls the Select tool holds, of whatever types. */
  selectedCount?: number;
  onDeleteSelected?: () => void;
  /** A click or a box adds to the selection, as Shift does. */
  addToSelection?: boolean;
  onAddToSelectionChange?: (on: boolean) => void;
  /** A line is being drawn: Done ends it, as a double-click or Esc does. */
  lineInProgress?: boolean;
  onFinishLine?: () => void;
  /** Corners placed of a polygon not yet closed. */
  polygonCorners?: number;
  /** Close the polygon, as a double-click does; Cancel drops it, as Esc does. */
  onClosePolygon?: () => void;
  onDropPolygon?: () => void;
  selectedEndpoint?: { x: number; y: number } | null;
  onMergeEndpoint?: () => void;
  brushSize?: number;
  onBrushSizeChange?: (v: number) => void;
}

const WALL_TYPE_COLORS: Record<WallType, string> = {
  'wall':        'bg-orange-500/20 text-orange-400 border-orange-500/50',
  'door-closed': 'bg-violet-500/20 text-violet-400 border-violet-500/50',
  'door-open':   'bg-green-500/20 text-green-400 border-green-500/50',
  'door-locked': 'bg-red-500/20 text-red-400 border-red-500/50',
  'window':      'bg-blue-400/20 text-blue-300 border-blue-400/50',
};

const WALL_TYPE_LABELS: Record<WallType, string> = {
  'wall':        'Parede',
  'door-closed': 'Porta',
  'door-open':   'Porta Aberta',
  'door-locked': 'Trancada',
  'window':      'Janela',
};

const ALL_WALL_TYPES: WallType[] = ['wall', 'door-closed', 'door-open', 'door-locked', 'window'];

/** Done, which ends a line or closes a polygon. */
const FINISH_BUTTON = 'touch-target px-2 py-1.5 rounded text-xs font-medium transition-colors border bg-emerald-600/30 text-emerald-300 border-emerald-500/50 hover:bg-emerald-600/40 disabled:opacity-40 disabled:cursor-not-allowed';

export default function GmWallControls({
  wallMode,
  onWallModeChange,
  wallType,
  onWallTypeChange,
  snapToGrid,
  onSnapToGridChange,
  snapToEndpoint,
  onSnapToEndpointChange,
  wallCount,
  onClearAll,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  wallColor,
  onWallColorChange,
  selectedSegmentType,
  onSelectedTypeChange,
  selectedCount = 0,
  onDeleteSelected,
  addToSelection = false,
  onAddToSelectionChange,
  lineInProgress = false,
  onFinishLine,
  polygonCorners = 0,
  onClosePolygon,
  onDropPolygon,
  selectedEndpoint,
  onMergeEndpoint,
  brushSize = 20,
  onBrushSizeChange,
  onCollapse,
}: GmWallControlsProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  // Done, and Cancel for a polygon, come in under the mode buttons as the
  // first point is placed. The stack is capped and scrolls on a short
  // screen, which left them out of sight; each time they appear they are
  // brought into view, and left alone while they stay.
  const finishing = (wallMode === 'wall-draw' && lineInProgress && !!onFinishLine) || (wallMode === 'wall-polygon' && polygonCorners > 0);
  const finishRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (finishing) finishRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [finishing]);
  // Folded away to begin with, like the other map tools: a GM arriving at the
  // table wants to see the map, not three open panels over it.
  const [collapsed, setCollapsed] = useState(true);
  const bodyId = useId();

  const handleClearAll = () => {
    if (!confirmClear) { setConfirmClear(true); return; }
    setConfirmClear(false);
    onClearAll();
  };

  const toggleMode = (mode: WallToolMode) => {
    onWallModeChange(wallMode === mode ? null : mode);
  };

  return (
    <div className="flex flex-col gap-0 bg-stone-800/90 rounded-lg border border-warm-amber/20 min-w-[200px] overflow-hidden">
      {/* Header with collapse toggle */}
      <button
        type="button"
        aria-expanded={!collapsed}
        aria-controls={bodyId}
        className="w-full flex items-center justify-between px-2 py-1.5 cursor-pointer hover:bg-stone-700/50 select-none"
        onClick={() => {
          const next = !collapsed;
          setCollapsed(next);
          if (next) onCollapse?.();
        }}
      >
        <span className="text-xs text-amber-300 font-medium uppercase tracking-wide">
          Paredes
          {wallCount > 0 && (
            <>{' '}<span className="text-stone-400 normal-case">({wallCount})</span></>
          )}
        </span>
        <span className="text-stone-400 text-xs" aria-hidden="true">{collapsed ? '▶' : '▼'}</span>
      </button>

      {!collapsed && (
        <div id={bodyId} className="flex flex-col gap-2 p-2 pt-1">
          {/* Mode buttons: Draw / Select / Split / Erase */}
          <div className="grid grid-cols-2 gap-1">
            <button
              onClick={() => toggleMode('wall-draw')}
              className={`px-2 py-1.5 rounded text-xs font-medium transition-colors border ${
                wallMode === 'wall-draw'
                  ? 'bg-orange-600/30 text-orange-400 border-orange-500/50'
                  : 'bg-stone-700/50 text-stone-300 border-stone-600/50 hover:bg-stone-700'
              }`}
              title="Desenhar paredes - clique para marcar pontos, clique duas vezes para concluir"
              aria-label="Modo desenhar parede"
            >
              ✏️ Desenhar
            </button>
            <button
              onClick={() => toggleMode('wall-select')}
              className={`px-2 py-1.5 rounded text-xs font-medium transition-colors border ${
                wallMode === 'wall-select'
                  ? 'bg-sky-600/30 text-sky-400 border-sky-500/50'
                  : 'bg-stone-700/50 text-stone-300 border-stone-600/50 hover:bg-stone-700'
              }`}
              title="Selecione um segmento de parede para alterar seu tipo ou excluí-lo"
              aria-label="Modo selecionar parede"
            >
              ↗ Selecionar
            </button>
            <button
              onClick={() => toggleMode('wall-split')}
              className={`px-2 py-1.5 rounded text-xs font-medium transition-colors border ${
                wallMode === 'wall-split'
                  ? 'bg-yellow-600/30 text-yellow-400 border-yellow-500/50'
                  : 'bg-stone-700/50 text-stone-300 border-stone-600/50 hover:bg-stone-700'
              }`}
              title="Dividir um segmento de parede - passe o mouse sobre uma parede para pré-visualizar o ponto de corte, clique para dividir"
              aria-label="Modo dividir parede"
            >
              ✂ Dividir
            </button>
            <button
              onClick={() => toggleMode('wall-erase')}
              className={`px-2 py-1.5 rounded text-xs font-medium transition-colors border ${
                wallMode === 'wall-erase'
                  ? 'bg-red-600/30 text-red-400 border-red-500/50'
                  : 'bg-stone-700/50 text-stone-300 border-stone-600/50 hover:bg-stone-700'
              }`}
              title="Apagar paredes - arraste para apagar vários segmentos com o pincel"
              aria-label="Modo apagar parede"
            >
              🗑 Apagar
            </button>
          </div>
          {/* Polygon + Brush mode */}
          <div className="grid grid-cols-2 gap-1">
            <button
              onClick={() => toggleMode('wall-polygon')}
              className={`px-2 py-1.5 rounded text-xs font-medium transition-colors border ${
                wallMode === 'wall-polygon'
                  ? 'bg-emerald-600/30 text-emerald-400 border-emerald-500/50'
                  : 'bg-stone-700/50 text-stone-300 border-stone-600/50 hover:bg-stone-700'
              }`}
              title="Modo polígono - clique nos cantos para desenhar o perímetro fechado de uma sala"
              aria-label="Modo parede poligonal"
            >
              ⬡ Polígono
            </button>
            <button
              onClick={() => toggleMode('wall-brush')}
              className={`px-2 py-1.5 rounded text-xs font-medium transition-colors border ${
                wallMode === 'wall-brush'
                  ? 'bg-teal-600/30 text-teal-400 border-teal-500/50'
                  : 'bg-stone-700/50 text-stone-300 border-stone-600/50 hover:bg-stone-700'
              }`}
              title="Modo pincel - pinte sobre paredes para traçá-las. Use alinhar à grade para paredes retas."
              aria-label="Modo pincel de parede"
            >
              🖌 Pincel
            </button>
          </div>

          {/* What a double-click or Esc ends, as buttons: a finger or a pen
              has no Esc, and a double tap is easy to miss. A line's walls
              are sent click by click, so only a polygon has anything to
              cancel. These and the controls below are named by what they
              show, so a voice command finds them; the longer wording is
              the tooltip. */}
          {wallMode === 'wall-draw' && lineInProgress && onFinishLine && (
            <div ref={finishRef}>
              <button
                type="button"
                onClick={onFinishLine}
                className={`w-full ${FINISH_BUTTON}`}
                title="Concluir a linha, como clique duplo ou Esc"
              >
                Concluir
              </button>
            </div>
          )}
          {wallMode === 'wall-polygon' && polygonCorners > 0 && (
            <div ref={finishRef} className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={onClosePolygon}
                disabled={polygonCorners < 3}
                className={FINISH_BUTTON}
                title={polygonCorners < 3 ? 'Marque pelo menos três cantos primeiro' : 'Fechar a forma, como clique duplo'}
              >
                Concluir
              </button>
              <button
                type="button"
                onClick={onDropPolygon}
                className="touch-target px-2 py-1.5 rounded text-xs font-medium transition-colors border bg-stone-700/50 text-stone-300 border-stone-600/50 hover:bg-stone-700"
                title="Descartar os cantos, como Esc"
              >
                Cancelar
              </button>
            </div>
          )}

          {/* Brush size slider (brush mode) */}
          {wallMode === 'wall-brush' && onBrushSizeChange && (
            <div className="flex flex-col gap-0.5">
              <div className="flex justify-between text-xs text-stone-400 px-1">
                <span>Tamanho do pincel</span>
                <span>{brushSize}px</span>
              </div>
              <input
                type="range"
                min={8}
                max={60}
                step={2}
                value={brushSize}
                onChange={(e) => onBrushSizeChange(Number(e.target.value))}
                className="w-full accent-teal-500"
                aria-label="Tamanho do pincel para pintar paredes"
              />
            </div>
          )}

          {/* The selection: its type, when it is all one, and Delete, for
              any selection, as the Delete key. */}
          {wallMode === 'wall-select' && selectedCount > 0 && (
            <div className="flex flex-col gap-1 pt-1 border-t border-sky-500/30">
              {selectedSegmentType != null && (
                <>
                  <span className="text-xs text-sky-300 px-1">Alterar tipo</span>
                  <div className="grid grid-cols-2 gap-1">
                    {ALL_WALL_TYPES.map((t) => (
                      <button
                        key={t}
                        onClick={() => onSelectedTypeChange?.(t)}
                        className={`px-2 py-1 rounded text-xs font-medium transition-colors border ${
                          selectedSegmentType === t
                            ? WALL_TYPE_COLORS[t]
                            : 'bg-stone-700/50 text-stone-400 border-stone-600/50 hover:bg-stone-700'
                        }`}
                        aria-label={`Definir tipo: ${WALL_TYPE_LABELS[t]}`}
                      >
                        {WALL_TYPE_LABELS[t]}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <button
                onClick={onDeleteSelected}
                className="w-full touch-target px-2 py-1 mt-0.5 rounded-sm text-xs font-medium bg-red-700/30 text-red-400 border border-red-500/40 hover:bg-red-700/50 transition-colors"
                title={selectedCount === 1 ? 'Excluir o segmento de parede selecionado' : `Excluir os ${selectedCount} segmentos de parede selecionados`}
              >
                {selectedCount === 1 ? 'Excluir segmento' : `Excluir ${selectedCount} segmentos`}
              </button>
            </div>
          )}

          {/* Shift's adding to the selection, for a finger or a pen. */}
          {wallMode === 'wall-select' && onAddToSelectionChange && (
            <label className="flex items-center gap-2 px-1 cursor-pointer touch-target" title="Adicionar à seleção, como Shift">
              <input
                type="checkbox"
                checked={addToSelection}
                onChange={(e) => onAddToSelectionChange(e.target.checked)}
                className="accent-sky-500"
              />
              <span className="text-xs text-stone-300">Adicionar à seleção</span>
            </label>
          )}

          {/* Selected endpoint — merge option (wall-select mode, endpoint clicked) */}
          {wallMode === 'wall-select' && selectedEndpoint != null && selectedSegmentType == null && (
            <div className="flex flex-col gap-1 pt-1 border-t border-sky-500/30">
              <span className="text-xs text-sky-300 px-1">Ponto selecionado</span>
              <button
                onClick={onMergeEndpoint}
                className="w-full px-2 py-1 rounded-sm text-xs font-medium bg-sky-700/30 text-sky-300 border border-sky-500/40 hover:bg-sky-700/50 transition-colors"
                aria-label="Unir segmentos de parede neste ponto"
              >
                Unir ponto
              </button>
              <span className="text-[10px] text-stone-300 px-1">Remove este ponto e une os dois segmentos em uma parede reta</span>
            </div>
          )}

          {/* Wall type selector (draw, polygon, brush modes) */}
          {(wallMode === 'wall-draw' || wallMode === 'wall-polygon' || wallMode === 'wall-brush') && (
            <div className="flex flex-col gap-1">
              <span className="text-xs text-stone-400 px-1">Tipo de desenho</span>
              <div className="grid grid-cols-2 gap-1">
                {ALL_WALL_TYPES.map((t) => (
                  <button
                    key={t}
                    onClick={() => onWallTypeChange(t)}
                    className={`px-2 py-1 rounded text-xs font-medium transition-colors border ${
                      wallType === t
                        ? WALL_TYPE_COLORS[t]
                        : 'bg-stone-700/50 text-stone-400 border-stone-600/50 hover:bg-stone-700'
                    }`}
                    aria-label={`Tipo de parede: ${WALL_TYPE_LABELS[t]}`}
                  >
                    {WALL_TYPE_LABELS[t]}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Undo / Redo buttons */}
          {(onUndo || onRedo) && (
            <div className="flex gap-1">
              <button
                onClick={onUndo}
                disabled={!canUndo}
                className="flex-1 px-2 py-1 rounded-sm text-xs font-medium bg-stone-700/50 text-stone-300 border border-stone-600/50 hover:bg-stone-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                title="Desfazer o último canto, a linha em andamento ou a última alteração de parede (Ctrl+Z)"
                aria-label="Desfazer edição de parede"
              >
                ↩ Desfazer
              </button>
              <button
                onClick={onRedo}
                disabled={!canRedo}
                className="flex-1 px-2 py-1 rounded-sm text-xs font-medium bg-stone-700/50 text-stone-300 border border-stone-600/50 hover:bg-stone-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                title="Refazer alteração de parede (Ctrl+Y)"
                aria-label="Refazer edição de parede"
              >
                ↪ Refazer
              </button>
            </div>
          )}

          {/* Wall color picker */}
          <div className="flex flex-col gap-1">
            <span className="text-xs text-stone-400 px-1">Cor da parede</span>
            <div className="flex gap-1 flex-wrap px-1">
              {WALL_PRESET_COLORS.map((c) => (
                <button
                  key={c.value}
                  onClick={() => onWallColorChange(c.value)}
                  title={c.label}
                  className="w-5 h-5 rounded-full border-2 transition-transform hover:scale-110"
                  style={{
                    backgroundColor: c.value,
                    borderColor: wallColor === c.value ? '#fff' : 'transparent',
                  }}
                  aria-label={`Cor da parede: ${c.label}`}
                />
              ))}
              <input
                type="color"
                value={wallColor}
                onChange={(e) => onWallColorChange(e.target.value)}
                className="w-5 h-5 rounded-sm cursor-pointer border-0 bg-transparent p-0"
                title="Cor personalizada da parede"
                aria-label="Seletor de cor personalizada da parede"
              />
            </div>
          </div>

          {/* Snap to grid */}
          <label className="flex items-center gap-2 px-1 cursor-pointer">
            <input
              type="checkbox"
              checked={snapToGrid}
              onChange={(e) => {
                onSnapToGridChange(e.target.checked);
                if (e.target.checked) onSnapToEndpointChange(false);
              }}
              className="accent-warm-amber"
              aria-label="Alinhar pontos da parede à grade"
            />
            <span className="text-xs text-stone-300">Alinhar à grade</span>
          </label>

          {/* Snap to nearest endpoint — only available when grid snap is off */}
          <label className={`flex items-center gap-2 px-1 ${snapToGrid ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}>
            <input
              type="checkbox"
              checked={snapToEndpoint}
              disabled={snapToGrid}
              onChange={(e) => onSnapToEndpointChange(e.target.checked)}
              className="accent-warm-amber"
              aria-label="Alinhar pontos da parede à extremidade mais próxima"
            />
            <span className="text-xs text-stone-300">Alinhar à extremidade</span>
          </label>

          {/* Clear all */}
          {wallCount > 0 && (
            <div className="pt-1 border-t border-stone-700/50">
              <button
                onClick={handleClearAll}
                className={`w-full px-2 py-1 rounded text-xs font-medium transition-colors ${
                  confirmClear
                    ? 'bg-red-500 text-white animate-pulse'
                    : 'bg-stone-700/50 text-stone-300 border border-stone-600/50 hover:bg-red-700/30 hover:text-red-400'
                }`}
                title={confirmClear ? 'Clique novamente para confirmar: excluir todas as paredes' : 'Excluir todos os segmentos de parede'}
                aria-label="Limpar todos os segmentos de parede"
                onBlur={() => setConfirmClear(false)}
              >
                {confirmClear ? 'Confirmar limpar tudo?' : `Limpar tudo (${wallCount})`}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
