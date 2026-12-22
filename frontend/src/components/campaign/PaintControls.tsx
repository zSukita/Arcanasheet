/**
 * PaintControls
 * Paint's panel, while the GM paints a drawn map: the tool, the colour and
 * the second colour, the width, Undo and Redo, Save,
 * Download picture, and Done.
 * It sets no place of its own: it heads the GM's tool stack while Paint is
 * on. On the compact layout PaintStrip offers the same, from the tools,
 * hints and colours written here.
 */

import { useState } from 'react';
import { BrickWall, Circle, Pentagon, Spline, SquareDashed, Stamp, Download, Eraser, Loader2, Minus, PaintBucket, Paintbrush, Pipette, Redo2, Square, Type, Undo2, X } from 'lucide-react';
import { PAINT_COLOURS, pickedColour } from './map/paint/paintColours';
import type { PaintSelectionActions, PaintSettings, PaintTool } from './map/paint/usePaintSurface';
import { PAINT_TOOL_KEYS } from './map/paint/paintToolKeys';
import type { ShapeStyle } from './map/paint/paintShapes';
import { PAINT_STAMPS, STAMP_SIZE, type StampTurn } from './map/paint/paintStamps';
import { PAINT_TEXTURES, type TextureKind } from './map/paint/paintTextures';
import { DRAWING_LIMITS } from '@/constants/drawingLimits';
import { labelFontSize } from './map/drawingGeometry';
import SignedOutNotice from '@/components/common/SignedOutNotice';

/** Each tool's name, as its button is called, its key and its icon. */
export const TOOLS: Record<PaintTool, { label: string; key: string; icon: typeof Paintbrush }> = {
  select: { label: 'Selecionar', key: PAINT_TOOL_KEYS.select, icon: SquareDashed },
  brush: { label: 'Pincel', key: PAINT_TOOL_KEYS.brush, icon: Paintbrush },
  eraser: { label: 'Borracha', key: PAINT_TOOL_KEYS.eraser, icon: Eraser },
  line: { label: 'Linha', key: PAINT_TOOL_KEYS.line, icon: Minus },
  rect: { label: 'Retângulo', key: PAINT_TOOL_KEYS.rect, icon: Square },
  ellipse: { label: 'Elipse', key: PAINT_TOOL_KEYS.ellipse, icon: Circle },
  polygon: { label: 'Polígono', key: PAINT_TOOL_KEYS.polygon, icon: Pentagon },
  curve: { label: 'Curva', key: PAINT_TOOL_KEYS.curve, icon: Spline },
  room: { label: 'Sala', key: PAINT_TOOL_KEYS.room, icon: BrickWall },
  stamp: { label: 'Carimbo', key: PAINT_TOOL_KEYS.stamp, icon: Stamp },
  fill: { label: 'Preencher', key: PAINT_TOOL_KEYS.fill, icon: PaintBucket },
  text: { label: 'Texto', key: PAINT_TOOL_KEYS.text, icon: Type },
  eyedropper: { label: 'Conta-gotas', key: PAINT_TOOL_KEYS.eyedropper, icon: Pipette },
};

export const HINTS: Record<PaintTool, string> = {
  select: 'Arraste uma caixa ao redor de parte da imagem. Arraste por dentro para mover ou por um canto para redimensionar; o espaço anterior fica na cor do mapa. Clique fora ou pressione Enter para soltar.',
  brush: 'Arraste para pintar ou toque para fazer um ponto. Dois dedos, ou o botão direito do mouse, movem o mapa.',
  eraser: 'Arraste para apagar de volta à cor original do mapa.',
  line: 'Arraste de uma ponta à outra. Shift, ou passos de 15 graus, limita a ângulos de 15 graus.',
  rect: 'Arraste de um canto ao outro.',
  ellipse: 'Arraste pela área que ela preenche.',
  polygon: 'Clique ou toque em cada canto; clique no primeiro novamente ou pressione Enter para fechar. Backspace desfaz um canto, Esc descarta.',
  curve: 'Arraste de uma ponta à outra e arraste novamente para curvar; Enter pinta como está, Esc descarta.',
  stamp: 'Clique ou toque em um quadrado para pintar o carimbo escolhido, contornado na cor principal e preenchido com a segunda cor. Girar rotaciona o próximo. Em tela sensível ao toque, deslize um dedo para mover o carimbo e levante para pintar; dois dedos movem o mapa.',
  room: 'Arraste de um canto da grade ao outro: um piso na segunda cor, contornado na cor principal, e suas quatro paredes, adicionadas ao mapa ao salvar.',
  fill: 'Clique ou toque em uma área para preenchê-la com a cor. Arrastar com um dedo move o mapa.',
  text: 'Clique ou toque onde a linha de texto vai ficar, digite e pressione Enter. O tamanho segue a largura.',
  eyedropper: 'Clique ou toque na imagem para capturar a cor desse ponto; a ferramenta anterior volta em seguida.',
};

export const STYLES: ReadonlyArray<{ style: ShapeStyle; label: string }> = [
  { style: 'outline', label: 'Contorno' },
  { style: 'fill', label: 'Preenchido' },
  { style: 'both', label: 'Contorno e preenchimento' },
];

/** A colour's name as the palette gives it, or its #rrggbb. */
export const nameOf = (value: string) => PAINT_COLOURS.find((c) => c.value === value)?.name ?? value;

/** Which of the two colours the palette sets. */
export type Slot = 'colour' | 'second';
export const SLOTS: ReadonlyArray<{ slot: Slot; label: string }> = [
  { slot: 'colour', label: 'Cor' },
  { slot: 'second', label: 'Segunda cor' },
];

export interface PaintControlsProps {
  settings: PaintSettings;
  onSettingsChange: (patch: Partial<PaintSettings>) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  /** Paint not saved, which stays on the map after Done. */
  unsaved: boolean;
  /** Save the picture as the map's. */
  onSave: () => void;
  /** Download the picture as it is now, as a PNG, to keep paint that cannot be saved. */
  onDownload: () => void;
  saving: boolean;
  /** The browser was signed out while there was paint not saved. */
  signedOut?: boolean;
  onClose: () => void;
  /** Select's buttons, shown while Select is chosen: a phone has no Ctrl+C. */
  selection?: PaintSelectionActions;
}

/** The tools a width means nothing to: they paint no line. A stamp has a Size instead. */
export const WIDTHLESS_TOOLS: ReadonlySet<PaintTool> = new Set<PaintTool>(['select', 'fill', 'eyedropper', 'stamp']);

/** A stamp's size, as its slider says it. */
export const squaresLabel = (squares: number) => (squares === 1 ? '1 quadrado' : `${squares} quadrados`);

/** The tools that paint in a texture: the brush, a shape's fill, a room's floor and the fill bucket. */
export const TEXTURED_TOOLS: ReadonlySet<PaintTool> = new Set<PaintTool>(['brush', 'rect', 'ellipse', 'polygon', 'room', 'fill']);

/** The texture a picker's value names, or none. */
export const textureOf = (value: string): TextureKind | null => PAINT_TEXTURES.find((t) => t.kind === value)?.kind ?? null;

/** The next quarter turn, and the angle it shows as. */
export const nextTurn = (turn: StampTurn): StampTurn => ((turn + 1) % 4) as StampTurn;
export const turnLabel = (turn: StampTurn) => `Girar: ${turn * 90}°`;

/** Select's buttons, each with what it needs: a selection, or something to paste. */
export const SELECTION_BUTTONS: ReadonlyArray<{ label: string; act: keyof Omit<PaintSelectionActions, 'has' | 'canPaste'>; needs: 'has' | 'canPaste' | null }> = [
  { label: 'Copiar', act: 'copy', needs: 'has' },
  { label: 'Recortar', act: 'cut', needs: 'has' },
  { label: 'Colar', act: 'paste', needs: 'canPaste' },
  { label: 'Excluir', act: 'remove', needs: 'has' },
  { label: 'Selecionar tudo', act: 'selectAll', needs: null },
];

/** A choice pressed: its own colours win over a button's plain ones (Tailwind's aria-pressed variant). */
const CHOSEN = 'aria-pressed:bg-amber-400/30 aria-pressed:text-amber-100 aria-pressed:border-amber-400/70';

const toolButton = (on: boolean) =>
  `touch-target inline-flex items-center justify-center w-8 h-8 rounded border transition-colors ${
    on ? 'bg-amber-400/30 text-amber-200 border-amber-400/60' : 'bg-stone-700/60 text-stone-300 border-stone-600/50 hover:bg-stone-700'
  }`;

const actionButton = 'touch-target inline-flex items-center justify-center gap-1 px-2 h-8 rounded border text-[11px] bg-stone-700/60 text-stone-300 border-stone-600/50 hover:bg-stone-700 disabled:opacity-40 disabled:cursor-not-allowed';

export default function PaintControls({ settings, onSettingsChange, canUndo, canRedo, onUndo, onRedo, unsaved, onSave, saving, onDownload, signedOut = false, onClose, selection }: PaintControlsProps) {
  const [slot, setSlot] = useState<Slot>('colour');
  const chosen = settings[slot];
  const custom = !PAINT_COLOURS.some((c) => c.value === chosen);
  return (
    <section
      aria-label="Criador de Mapas"
      className="flex flex-col gap-2 p-2 bg-stone-800/90 rounded-lg border border-amber-400/20 w-full text-stone-300"
    >
      {/* Save and Done head the panel, as the phone's strip has them: at the
          foot, under every tool's settings, Save scrolled out of sight. */}
      <div className="flex items-center gap-1.5">
        <h2 className="flex-1 text-xs text-amber-400/70 font-medium uppercase tracking-wide">Criador de Mapas</h2>
        <button
          type="button"
          onClick={onSave}
          disabled={!unsaved || saving}
          className="touch-target inline-flex items-center justify-center gap-1.5 h-7 px-3 rounded border text-[11px] font-semibold bg-amber-400 text-stone-900 border-amber-300 hover:bg-amber-300 disabled:bg-transparent disabled:text-stone-400 disabled:border-stone-600/60 disabled:cursor-not-allowed"
        >
          {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
          {saving ? 'Salvando…' : 'Salvar'}
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Concluir pintura"
          title="Guardar o Criador de Mapas; o que não foi salvo permanece no mapa"
          className="touch-target inline-flex items-center justify-center gap-1 h-7 px-2 rounded border border-stone-600/60 text-[11px] text-stone-300 hover:text-white hover:bg-stone-700"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
          Concluir
        </button>
      </div>
      {unsaved && !saving && (
        <p className="text-[11px] leading-snug text-amber-200/80">Ainda não salvo: visível apenas na sua tela. Concluir mantém no mapa até você salvar.</p>
      )}
      {signedOut && unsaved && <SignedOutNotice />}

      <div className="flex flex-wrap gap-1">
        {(Object.keys(TOOLS) as PaintTool[]).map((tool) => {
          const { label, key, icon: Icon } = TOOLS[tool];
          return (
            <button
              key={tool}
              type="button"
              aria-label={label}
              aria-pressed={settings.tool === tool}
              title={`${label} (${key})`}
              onClick={() => onSettingsChange({ tool })}
              className={toolButton(settings.tool === tool)}
            >
              <Icon className="w-4 h-4" />
            </button>
          );
        })}
        <span className="flex-1" />
        <button type="button" onClick={onUndo} disabled={!canUndo} aria-label="Desfazer" title="Desfazer (Ctrl+Z)" className={actionButton}>
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={onRedo} disabled={!canRedo} aria-label="Refazer" title="Refazer (Ctrl+Y)" className={actionButton}>
          <Redo2 className="w-3.5 h-3.5" />
        </button>
      </div>
      <p className="text-[11px] leading-snug text-stone-400">{HINTS[settings.tool]}</p>
      {TEXTURED_TOOLS.has(settings.tool) && (
        <label className="flex items-center justify-between gap-2 text-[11px]">
          <span className="text-stone-400">Textura</span>
          <select
            value={settings.texture ?? ''}
            onChange={(e) => onSettingsChange({ texture: textureOf(e.target.value) })}
            className="touch-target flex-1 rounded border border-stone-600/50 bg-stone-700/60 px-1.5 py-1 text-stone-200"
          >
            <option value="">Nenhuma</option>
            {PAINT_TEXTURES.map(({ kind, label }) => <option key={kind} value={kind}>{label}</option>)}
          </select>
        </label>
      )}
      {settings.tool === 'stamp' && (
        <div role="group" aria-label="Carimbo" className="flex flex-wrap gap-1">
          {PAINT_STAMPS.map(({ kind, label }) => (
            <button key={kind} type="button" aria-pressed={settings.stamp === kind} onClick={() => onSettingsChange({ stamp: kind })} className={`${actionButton} ${CHOSEN}`}>
              {label}
            </button>
          ))}
          <button type="button" onClick={() => onSettingsChange({ turn: nextTurn(settings.turn) })} className={actionButton}>
            {turnLabel(settings.turn)}
          </button>
          <label className="touch-target flex items-center gap-2 text-[11px] cursor-pointer select-none">
            <input type="checkbox" checked={settings.stampSnap} onChange={(e) => onSettingsChange({ stampSnap: e.target.checked })} className="accent-amber-400" />
            Alinhar à grade
          </label>
        </div>
      )}
      {settings.tool === 'select' && selection && (
        <div role="group" aria-label="Seleção" className="flex flex-wrap gap-1">
          {SELECTION_BUTTONS.map(({ label, act, needs }) => (
            <button key={act} type="button" onClick={() => selection[act]()} disabled={needs !== null && !selection[needs]} className={actionButton}>
              {label}
            </button>
          ))}
        </div>
      )}

      {/* The two colours; the palette sets the one chosen here. The eraser has none: it paints the map's own colour. */}
      {settings.tool !== 'eraser' && <div>
        <div className="flex items-center gap-1 mb-1">
          {SLOTS.map(({ slot: which, label }) => (
            <button
              key={which}
              type="button"
              aria-label={`${label}: ${nameOf(settings[which])}`}
              aria-pressed={slot === which}
              title={`${label}: a paleta define esta cor enquanto estiver selecionada`}
              onClick={() => setSlot(which)}
              className={`touch-target inline-flex items-center gap-1.5 px-1.5 h-7 rounded border text-[10px] ${
                slot === which ? 'border-amber-400/60 bg-amber-400/15 text-amber-100' : 'border-stone-600/50 text-stone-400'
              }`}
            >
              <span className="block w-4 h-4 rounded-sm border border-stone-500" style={{ backgroundColor: settings[which] }} />
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1">
          {PAINT_COLOURS.map((colour) => (
            <button
              key={colour.value}
              type="button"
              aria-label={colour.name}
              aria-pressed={chosen === colour.value}
              title={colour.name}
              onClick={() => onSettingsChange({ [slot]: colour.value })}
              className="touch-target inline-flex items-center justify-center w-6 h-6"
            >
              <span
                className={`block w-5 h-5 rounded-full border-2 ${chosen === colour.value ? 'border-amber-300 scale-110' : 'border-stone-500'}`}
                style={{ backgroundColor: colour.value }}
              />
            </button>
          ))}
          <label className={`touch-target inline-flex items-center justify-center w-6 h-6 rounded-full ${custom ? 'ring-2 ring-amber-300' : ''}`} title="Outra cor">
            <input
              type="color"
              aria-label="Outra cor"
              value={chosen}
              onChange={(e) => {
                const colour = pickedColour(e.target.value);
                if (colour) onSettingsChange({ [slot]: colour });
              }}
              className="w-5 h-5 cursor-pointer border-0 bg-transparent p-0"
            />
          </label>
        </div>
      </div>}

      {settings.tool === 'stamp' ? (
        <label className="flex flex-col gap-0.5">
          <span className="flex justify-between text-[10px] text-stone-400">
            <span>Tamanho</span>
            <span>{squaresLabel(settings.stampSize)}</span>
          </span>
          <input
            type="range"
            aria-label="Tamanho"
            min={STAMP_SIZE.min}
            max={STAMP_SIZE.max}
            step={STAMP_SIZE.step}
            value={settings.stampSize}
            onChange={(e) => onSettingsChange({ stampSize: Number(e.target.value) })}
            className="w-full accent-amber-400 touch-target"
          />
        </label>
      ) : !WIDTHLESS_TOOLS.has(settings.tool) && (
        <label className="flex flex-col gap-0.5">
          <span className="flex justify-between text-[10px] text-stone-400">
            <span>Largura</span>
            <span>{settings.width} px{settings.tool === 'text' ? ` (letras com ${labelFontSize(settings.width)} px de altura)` : ''}</span>
          </span>
          <input
            type="range"
            aria-label="Largura"
            min={DRAWING_LIMITS.minWidth}
            max={DRAWING_LIMITS.maxWidth}
            step={1}
            value={settings.width}
            onChange={(e) => onSettingsChange({ width: Number(e.target.value) })}
            className="w-full accent-amber-400 touch-target"
          />
        </label>
      )}

      {(settings.tool === 'rect' || settings.tool === 'ellipse' || settings.tool === 'polygon') && (
        <fieldset className="flex flex-col gap-0.5">
          <legend className="text-[10px] text-stone-400 mb-0.5">Forma</legend>
          {STYLES.map(({ style, label }) => (
            <label key={style} className="touch-target flex items-center gap-2 text-[11px] cursor-pointer select-none">
              <input
                type="radio"
                name="paint-shape-style"
                checked={settings.style === style}
                onChange={() => onSettingsChange({ style })}
                className="accent-amber-400"
              />
              {label}
            </label>
          ))}
          <p className="text-[10px] text-stone-400">O contorno usa a cor principal; Contorno e preenchimento preenche com a segunda cor.</p>
        </fieldset>
      )}

      {(settings.tool === 'line' || settings.tool === 'rect' || settings.tool === 'ellipse' || settings.tool === 'polygon' || settings.tool === 'curve') && (
        <div className="flex flex-col gap-0.5">
          {settings.tool === 'line' && (
            <label className="touch-target flex items-center gap-2 text-[11px] cursor-pointer select-none">
              <input type="checkbox" checked={settings.straight} onChange={(e) => onSettingsChange({ straight: e.target.checked })} className="accent-amber-400" />
              Passos de 15 graus
            </label>
          )}
          <label className="touch-target flex items-center gap-2 text-[11px] cursor-pointer select-none">
            <input type="checkbox" checked={settings.snap} onChange={(e) => onSettingsChange({ snap: e.target.checked })} className="accent-amber-400" />
            Alinhar à grade
          </label>
        </div>
      )}

      {settings.tool === 'fill' && (
        <label className="flex flex-col gap-0.5">
          <span className="flex justify-between text-[10px] text-stone-400">
            <span>Tolerância</span>
            <span>{settings.tolerance}%</span>
          </span>
          <input
            type="range"
            aria-label="Tolerância"
            min={0}
            max={100}
            step={1}
            value={settings.tolerance}
            onChange={(e) => onSettingsChange({ tolerance: Number(e.target.value) })}
            className="w-full accent-amber-400 touch-target"
          />
          <span className="text-[10px] text-stone-400">Valores maiores incluem cores mais distantes da clicada, como bordas suaves de traços.</span>
        </label>
      )}

      <button
        type="button"
        onClick={onDownload}
        title="Salva a imagem como está agora neste dispositivo, em PNG: uma forma de guardar pinturas que não podem ser salvas no mapa"
        className={`${actionButton} justify-center`}
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        Baixar imagem
      </button>
    </section>
  );
}
