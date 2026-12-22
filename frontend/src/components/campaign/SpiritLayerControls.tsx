// ============================================
// SpiritLayerControls
// GM slide-over panel for spirit layer management
// Spirit Layer Implementation
// ============================================

import { useState, useEffect, useCallback, useRef } from 'react';
import { Eye, EyeOff, Ghost, Layers, Loader2 } from 'lucide-react';
import { useCampaign } from '@/contexts/CampaignContext';
import { useTokenListIgnoringMovement } from '@/stores/gameStore';
import { useWebSocket } from '@/contexts/WebSocketContext';
import campaignService from '@/services/campaign.service';
import type { Token } from '@/types';
import SlideOver, { SlideOverClose, SlideOverTitle } from '@/components/ui/SlideOver';
import { parseSpiritStyle } from '@/utils/styleAllowlists';
import { apiErrorMessage } from '@/utils/errors';

// ============================================
// Spirit Layer Style Options
// ============================================

const SPIRIT_STYLES = [
  {
    id: 'wispy',
    label: 'Bruma',
    description: 'Névoa flutuante - visual etéreo padrão',
    previewColor: 'rgba(180, 210, 230, 0.5)',
    overlayClass: 'spirit-overlay-wispy',
  },
  {
    id: 'ethereal',
    label: 'Etéreo',
    description: 'Brilho prateado-turquesa cintilante',
    previewColor: 'rgba(100, 220, 200, 0.5)',
    overlayClass: 'spirit-overlay-ethereal',
  },
  {
    id: 'shadow',
    label: 'Sombra',
    description: 'Escuro e sinistro - espírito da morte',
    previewColor: 'rgba(30, 10, 60, 0.6)',
    overlayClass: 'spirit-overlay-shadow',
  },
  {
    id: 'dream',
    label: 'Sonho',
    description: 'Violeta oscilante - reino feérico ou psíquico',
    previewColor: 'rgba(140, 80, 220, 0.5)',
    overlayClass: 'spirit-overlay-dream',
  },
  {
    id: 'custom',
    label: 'Personalizado',
    description: 'Sua própria tonalidade para um reino único',
    previewColor: '',
    overlayClass: 'spirit-overlay-custom',
  },
] as const;

type SpiritStyleId = (typeof SPIRIT_STYLES)[number]['id'];

/** How long the veil switch waits for the server's answer before it can be pressed again. */
const VEIL_WAIT_MS = 5000;

/** Effect animation types available for the Custom style */
type CustomEffectId = 'wispy' | 'ethereal' | 'shadow' | 'dream';

const CUSTOM_EFFECTS: { id: CustomEffectId; label: string; description: string }[] = [
  { id: 'wispy',    label: 'Partículas', description: 'Fagulhas ascendentes' },
  { id: 'ethereal', label: 'Cintilância', description: 'Onda luminosa' },
  { id: 'shadow',   label: 'Sombra',     description: 'Névoa escura' },
  { id: 'dream',    label: 'Arco-íris',  description: 'Mudança de cor' },
];


// ============================================
// Helpers
// ============================================

/**
 * Parse style string.
 * Named style:  "wispy" | "ethereal" | "shadow" | "dream"
 * Custom style: "custom:#hexcolor" (legacy) or "custom:#hexcolor:effectId"
 */
function parseStyle(raw: string): { styleId: SpiritStyleId; customColor: string; customEffect: CustomEffectId } {
  // The same parser the map renders with, so the editor and the overlay can
  // never disagree about what a stored style means.
  const { effect, customColor } = parseSpiritStyle(raw);
  if (customColor) return { styleId: 'custom', customColor, customEffect: effect };
  return { styleId: effect, customColor: '#9370DB', customEffect: 'wispy' };
}

function encodeStyle(styleId: SpiritStyleId, customColor: string, customEffect: CustomEffectId = 'wispy'): string {
  return styleId === 'custom' ? `custom:${customColor}:${customEffect}` : styleId;
}

// ============================================
// Component
// ============================================

interface SpiritLayerControlsProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SpiritLayerControls({ isOpen, onClose }: SpiritLayerControlsProps) {
  const { campaign, viewedMap, updateCampaignSpiritLayer, gmViewBothPlanes, setGmViewBothPlanes } = useCampaign();
  // Lists spirit tokens by name — no need to re-render on token movement.
  const tokens = useTokenListIgnoringMovement();
  const { socket } = useWebSocket();

  // Derived state from campaign
  const enabled = campaign?.spiritLayerEnabled ?? false;
  const { styleId: initialStyleId, customColor: initialColor, customEffect: initialEffect } = parseStyle(
    campaign?.spiritLayerStyle ?? 'wispy'
  );

  // Local UI state
  const [selectedStyle, setSelectedStyle] = useState<SpiritStyleId>(initialStyleId);
  const [customColor, setCustomColor] = useState(initialColor);
  const [customEffect, setCustomEffect] = useState<CustomEffectId>(initialEffect);
  const [isSavingStyle, setIsSavingStyle] = useState(false);
  const [isTogglingLayer, setIsTogglingLayer] = useState(false);
  const [tokenTogglingIds, setTokenTogglingIds] = useState<Set<string>>(new Set());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Sync style state when campaign changes (including real-time WS updates)
  useEffect(() => {
    if (!campaign) return;
    const { styleId, customColor: color, customEffect: effect } = parseStyle(campaign.spiritLayerStyle);
    setSelectedStyle(styleId);
    setCustomColor(color);
    setCustomEffect(effect);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- follows the saved style; a refetched campaign with the same style keeps the choice being made
  }, [campaign?.spiritLayerStyle]);

  // Spirit layer tokens from current map
  const spiritTokens: Token[] = tokens.filter((t) => t.layer === 'spirit');

  // ============================================
  // Spirit Layer Toggle
  // ============================================

  // Opening or closing the veil is the server's to do. The page changes when
  // its broadcast arrives (spirit_layer.toggled, sent to every member, this
  // one included), and a refusal comes back as a message; marking it open
  // here first left the page saying so after a refusal. The switch waits
  // meanwhile, for a few seconds at most.
  const handleToggleLayer = useCallback(() => {
    if (!socket || !campaign) return;
    setErrorMsg(null);
    setIsTogglingLayer(true);
    socket.emitSpiritLayerToggle({ visible: !enabled });
  }, [socket, campaign, enabled]);

  useEffect(() => {
    setIsTogglingLayer(false);
  }, [enabled]);

  useEffect(() => {
    if (!isTogglingLayer) return;
    const timer = setTimeout(() => setIsTogglingLayer(false), VEIL_WAIT_MS);
    return () => clearTimeout(timer);
  }, [isTogglingLayer]);

  // ============================================
  // Style Selector
  // ============================================

  // The veil as the page holds it now, for a save that answers after the
  // server has opened or closed it: the answer must not put back the veil
  // as it was when the save began.
  const enabledNow = useRef(enabled);
  useEffect(() => {
    enabledNow.current = enabled;
  }, [enabled]);

  // A style is saved, then announced to the table. The picker shows the
  // choice meanwhile and goes back to the stored style when the save is
  // refused, saying why.
  const saveStyle = async (encoded: string, failure: string) => {
    if (!campaign) return;
    setIsSavingStyle(true);
    setErrorMsg(null);
    try {
      await campaignService.updateCampaign(campaign.id, { spiritLayerStyle: encoded });
      updateCampaignSpiritLayer(enabledNow.current, encoded);
      socket?.emitSpiritLayerStyleChange(encoded);
    } catch (err) {
      const stored = parseStyle(campaign.spiritLayerStyle ?? 'wispy');
      setSelectedStyle(stored.styleId);
      setCustomColor(stored.customColor);
      setCustomEffect(stored.customEffect);
      setErrorMsg(apiErrorMessage(err) || failure);
    } finally {
      setIsSavingStyle(false);
    }
  };

  const handleStyleSelect = (styleId: SpiritStyleId) => {
    setSelectedStyle(styleId);
    void saveStyle(encodeStyle(styleId, customColor, customEffect), 'Falha ao salvar o estilo');
  };

  const handleCustomColorChange = (color: string) => {
    setCustomColor(color);
    void saveStyle(encodeStyle('custom', color, customEffect), 'Falha ao salvar a cor');
  };

  const handleCustomEffectChange = (effect: CustomEffectId) => {
    setCustomEffect(effect);
    void saveStyle(encodeStyle('custom', customColor, effect), 'Falha ao salvar o efeito');
  };

  // ============================================
  // Per-Token Visibility Toggle
  // ============================================

  const handleTokenVisibilityToggle = useCallback(
    async (token: Token) => {
      if (!socket || !viewedMap) return;
      setTokenTogglingIds((prev) => new Set(prev).add(token.id));
      setErrorMsg(null);

      try {
        socket.emitSpiritLayerTokenToggle(viewedMap.id, token.id, !token.visible);
      } catch {
        setErrorMsg('Falha ao alternar a visibilidade do token');
      } finally {
        setTokenTogglingIds((prev) => {
          const next = new Set(prev);
          next.delete(token.id);
          return next;
        });
      }
    },
    [socket, viewedMap]
  );

  // ============================================
  // Render
  // ============================================

  return (
    <SlideOver
      open={isOpen}
      onClose={onClose}
      className="max-w-sm bg-paper-white shadow-2xl overflow-y-auto flex flex-col"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-moss-green/20 bg-parchment/60 sticky top-0 z-10">
        <div className="flex items-center gap-2">
          <Ghost className="w-5 h-5 text-spirit-ink" />
          <SlideOverTitle className="text-lg font-bold text-brand-ink">Camada Espiritual</SlideOverTitle>
        </div>
        <SlideOverClose className="btn-secondary p-1.5" iconClassName="w-4 h-4" title="Fechar" />
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {/* Error */}
        {errorMsg && (
          <div className="px-4 py-3 bg-danger/10 border border-danger/20 text-danger-ink text-sm rounded-cozy">
            {errorMsg}
          </div>
        )}

        {/* Section 1: Spirit Realm Access Toggle */}
        <section>
          <h3 className="text-sm font-semibold text-stone-gray uppercase tracking-wide mb-3">
            Acesso ao Reino Espiritual
          </h3>
          <div className="glass-panel p-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-charcoal">
                {enabled
                  ? 'Reino espiritual revelado a todos os jogadores'
                  : 'Reino espiritual oculto dos jogadores'}
              </p>
              <p className="text-xs text-stone-gray mt-0.5">
                Como Mestre, você sempre enxerga o reino espiritual.
                Ative para permitir que os jogadores atravessem para o plano etéreo.
              </p>
            </div>
            <button
              onClick={handleToggleLayer}
              disabled={isTogglingLayer}
              className={`relative flex items-center gap-2 px-4 py-2 rounded-cozy font-medium text-sm transition-colors ${
                enabled
                  ? 'bg-spirit/15 border border-spirit/40 text-spirit-ink hover:bg-spirit/25'
                  : 'bg-transparent border border-brand text-brand-ink hover:bg-brand hover:text-brand-text focus:outline-hidden focus:ring-2 focus:ring-brand focus:ring-offset-2'
              }`}
              title={enabled ? 'Fechar o véu' : 'Abrir o véu'}
            >
              {isTogglingLayer ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : enabled ? (
                <Eye className="w-4 h-4" />
              ) : (
                <EyeOff className="w-4 h-4" />
              )}
              {enabled ? 'Aberto' : 'Fechado'}
            </button>
          </div>

          {/* GM View Mode toggle */}
          <div className="glass-panel p-4 flex items-center justify-between mt-3">
            <div>
              <p className="text-sm font-medium text-charcoal">Modo de Visão do Mestre</p>
              <p className="text-xs text-stone-gray mt-0.5">
                {gmViewBothPlanes
                  ? 'Vendo ambos os planos ao mesmo tempo (pode ser confuso)'
                  : 'Vendo apenas o plano ativo (visão mais limpa)'}
              </p>
            </div>
            <button
              onClick={() => setGmViewBothPlanes(!gmViewBothPlanes)}
              className={`flex items-center gap-2 px-4 py-2 rounded-cozy font-medium text-sm transition-colors ${
                gmViewBothPlanes
                  ? 'bg-spirit-purple/15 text-spirit-ink hover:bg-spirit-purple/30'
                  : 'bg-transparent border border-brand text-brand-ink hover:bg-brand hover:text-brand-text focus:outline-hidden focus:ring-2 focus:ring-brand focus:ring-offset-2'
              }`}
              title={gmViewBothPlanes ? 'Alternar para visão de plano único' : 'Alternar para visão de plano duplo'}
            >
              <Layers className="w-4 h-4" />
              {gmViewBothPlanes ? 'Plano Duplo' : 'Plano Único'}
            </button>
          </div>
        </section>

        {/* Section 2: Style Selector — the atmosphere of the spirit realm */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-stone-gray uppercase tracking-wide">
              Atmosfera do Reino
            </h3>
            {isSavingStyle && (
              <Loader2 className="w-4 h-4 text-stone-gray animate-spin" />
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {SPIRIT_STYLES.map((style) => {
              const isSelected = selectedStyle === style.id;
              return (
                <button
                  key={style.id}
                  onClick={() => handleStyleSelect(style.id as SpiritStyleId)}
                  aria-pressed={isSelected}
                  className={`text-left p-3 rounded-cozy border-2 transition-all ${
                    isSelected
                      ? 'border-spirit-purple bg-spirit-purple/10'
                      : 'border-moss-green/20 hover:border-moss-green/40 bg-parchment/40'
                  }`}
                >
                  {/* Colour preview swatch */}
                  <div
                    className="w-full h-8 rounded-sm mb-2"
                    style={{
                      background:
                        style.id === 'custom'
                          ? customColor
                          : style.previewColor,
                    }}
                  />
                  <p className="text-xs font-semibold text-charcoal">{style.label}</p>
                  <p className="text-[10px] text-stone-gray leading-tight mt-0.5">
                    {style.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Custom colour + effect pickers */}
          {selectedStyle === 'custom' && (
            <div className="mt-3 space-y-2">
              {/* Colour picker */}
              <div className="glass-panel p-3 flex items-center gap-3">
                <label className="text-sm text-stone-gray font-medium" htmlFor="spirit-hue">
                  Matiz
                </label>
                <input
                  id="spirit-hue"
                  type="color"
                  value={customColor}
                  onChange={(e) => setCustomColor(e.target.value)}
                  onBlur={(e) => handleCustomColorChange(e.target.value)}
                  className="w-10 h-8 rounded-sm cursor-pointer border-none bg-transparent"
                />
                <span className="text-xs text-stone-gray font-mono">{customColor}</span>
              </div>

              {/* Effect type picker */}
              <div className="glass-panel p-3 space-y-2">
                <p className="text-xs font-semibold text-stone-gray uppercase tracking-wide">
                  Efeito
                </p>
                <div className="grid grid-cols-4 gap-1.5">
                  {CUSTOM_EFFECTS.map((eff) => (
                    <button
                      key={eff.id}
                      onClick={() => handleCustomEffectChange(eff.id)}
                      className={`p-2 rounded-cozy border transition-all text-center ${
                        customEffect === eff.id
                          ? 'border-spirit-purple bg-spirit-purple/10 text-spirit-ink'
                          : 'border-moss-green/20 hover:border-moss-green/40 bg-parchment/40 text-stone-gray'
                      }`}
                    >
                      <p className="text-[11px] font-semibold">{eff.label}</p>
                      <p className="text-[9px] leading-tight mt-0.5 opacity-70">{eff.description}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Section 3: Entities in the Spirit Realm */}
        <section>
          <h3 className="text-sm font-semibold text-stone-gray uppercase tracking-wide mb-1">
            Espíritos no Reino
            {spiritTokens.length > 0 && (
              <span className="ml-2 text-xs font-normal text-stone-gray/70 normal-case">
                ({spiritTokens.length} {spiritTokens.length === 1 ? 'presente' : 'presentes'})
              </span>
            )}
          </h3>
          <p className="text-[11px] text-stone-gray/70 mb-3">
            Tokens na camada espiritual. Clique com o botão direito em qualquer token no mapa
            para enviá-lo ao reino espiritual ou trazê-lo de volta ao plano material.
          </p>

          {!viewedMap ? (
            <p className="text-sm text-stone-gray/70 italic">Nenhum mapa carregado.</p>
          ) : spiritTokens.length === 0 ? (
            <p className="text-sm text-stone-gray/70 italic">
              Não há tokens no reino espiritual neste mapa.
              Clique com o botão direito em um token e escolha "Enviar ao Reino Espiritual" para mover um para cá.
            </p>
          ) : (
            <div className="space-y-2">
              {spiritTokens.map((token) => {
                const isToggling = tokenTogglingIds.has(token.id);
                return (
                  <div
                    key={token.id}
                    className="glass-panel flex items-center justify-between p-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Token avatar */}
                      {token.imageUrl ? (
                        <img
                          src={token.imageUrl}
                          alt={token.name}
                          className="w-8 h-8 rounded-full object-cover shrink-0 border border-spirit-purple/30"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-spirit-purple/20 flex items-center justify-center shrink-0">
                          <Ghost className="w-4 h-4 text-spirit-ink" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-charcoal truncate">
                          {token.name}
                        </p>
                        <p className="text-[10px] text-stone-gray">
                          ({token.position.x}, {token.position.y})
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleTokenVisibilityToggle(token)}
                      disabled={isToggling}
                      className={`shrink-0 p-2 rounded-cozy transition-colors ${
                        token.visible
                          ? 'text-brand-ink hover:bg-moss-green/10'
                          : 'text-stone-gray/50 hover:bg-stone-gray/10'
                      }`}
                      title={token.visible ? 'Ocultar token' : 'Mostrar token'}
                    >
                      {isToggling ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : token.visible ? (
                        <Eye className="w-4 h-4" />
                      ) : (
                        <EyeOff className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Info note */}
        <div className="glass-panel px-4 py-3 bg-spirit-purple/5 border-spirit-purple/20 rounded-cozy">
          <p className="text-xs text-stone-gray leading-relaxed">
            A imagem sobreposta do reino espiritual é configurada por mapa na Biblioteca de Mapas.
            Mova tokens entre o reino espiritual e o plano material clicando com o botão direito
            neles no mapa. Tokens no reino espiritual são invisíveis para jogadores
            que não podem ver o reino espiritual.
          </p>
        </div>
      </div>
    </SlideOver>
  );
}
