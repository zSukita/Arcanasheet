// ============================================
// TokenManager
// GM slide-over panel for adding and managing tokens on the current map
// ============================================

import { DISPOSITION_PICKED } from '@/utils/tokenColours';
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Swords,
  Loader2,
  Eye,
  EyeOff,
  HelpCircle,
  Ghost,
  Map as MapIcon,
  Trash2,
  ChevronRight,
  Plus,
  Upload,
} from 'lucide-react';
import { useCampaign } from '@/contexts/CampaignContext';
import { useGameStore, useTokenListIgnoringMovement } from '@/stores/gameStore';
import api from '@/services/api';
import type { Asset, CreateTokenRequest, Token, TokenDisplayMode } from '@/types';
import { AssetType, AssetScope, TokenLayer, TokenType, TokenDisposition } from '@/types';
import { gmTokenControls } from '@/utils/gmTokenMenu';
import { apiErrorMessage } from '@/utils/errors';
import Button from '@/components/ui/Button';
import SlideOver, { SlideOverClose, SlideOverTitle } from '@/components/ui/SlideOver';
import AssetGrid from '@/components/assets/AssetGrid';
import TokenVisionField from './TokenVisionField';
import RemoveTokenDialog from './RemoveTokenDialog';
import { setTokenFlag } from '@/utils/tokenFlags';
import { tokenControllerStanding } from '@/utils/tokenCopy';
import { assetNameFrom } from '@/utils/assetName';
import { autoPlacement } from './map/viewCentre';
import { creatureHitPointWords, tokenHitPointWords } from '@/game-systems/hitPointWords';
import { useInstalledSystems } from '@/hooks/useInstalledSystems';

// ============================================
// Constants
// ============================================

const SIZE_OPTIONS = [
  { label: 'Pequeno/Médio', sublabel: '1×1', value: { width: 1, height: 1 } },
  { label: 'Grande',     sublabel: '2×2', value: { width: 2, height: 2 } },
  { label: 'Enorme',      sublabel: '3×3', value: { width: 3, height: 3 } },
];

// ============================================
// Props
// ============================================

interface TokenManagerProps {
  isOpen: boolean;
  onClose: () => void;
}

// ============================================
// Component
// ============================================

export default function TokenManager({ isOpen, onClose }: TokenManagerProps) {
  const { campaign, viewedMap } = useCampaign();
  // A creature's hit points are called as the
  // campaign's package calls a creature's, once the page holds its definition.
  useInstalledSystems();
  const hpWords = creatureHitPointWords(campaign?.gameSystem);
  // Manager lists tokens by name/flags — no need to re-render on moves.
  const tokens = useTokenListIgnoringMovement();

  // ── Asset picker state ──
  // The picker grid fetches and searches the pictures itself; these are what
  // was typed into its search box, and pictures uploaded here, shown first.
  const [pictureSearch, setPictureSearch] = useState('');
  const [uploadedPictures, setUploadedPictures] = useState<Asset[]>([]);
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Add-token form state ──
  const [tokenName, setTokenName] = useState('');
  const [tokenSize, setTokenSize] = useState({ width: 1, height: 1 });
  const [tokenLayer, setTokenLayer] = useState<TokenLayer>(TokenLayer.TOKEN);
  const [assignTo, setAssignTo] = useState<string>('none');
  // The character a Player token stands for; empty for none.
  const [characterId, setCharacterId] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  // ── Token type fields ──
  const [tokenType, setTokenType] = useState<TokenType>(TokenType.NPC);
  const [displayMode, setDisplayMode] = useState<TokenDisplayMode>('pog');
  const [disposition, setDisposition] = useState<TokenDisposition>(TokenDisposition.HOSTILE);
  const [hpMax, setHpMax] = useState<number>(0);
  const [tokenNotes, setTokenNotes] = useState('');
  const [showHpBar, setShowHpBar] = useState(true);
  const [initiative, setInitiative] = useState<string>('');
  const [sightRadius, setSightRadius] = useState(0);
  // Placing a token already hidden. Offered for the tokens that are secrets
  // (see utils/gmTokenMenu.ts). An object defaults to hidden, which is what
  // a secret door or a trapped chest wants; a creature defaults to visible, so
  // an ordinary monster is not placed invisible by accident. The form opens on
  // NPC, and the type buttons keep the two in step.
  const [placeHidden, setPlaceHidden] = useState(false);

  // ── Token list action state ──
  const [movingTokenId, setMovingTokenId] = useState<string | null>(null);
  const [isMovingTokenMap, setIsMovingTokenMap] = useState(false);
  const [togglingVisibilityId, setTogglingVisibilityId] = useState<string | null>(null);
  const [togglingLayerId, setTogglingLayerId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  // The token whose Remove button was clicked, until it is confirmed or cancelled.
  const [tokenToRemove, setTokenToRemove] = useState<Token | null>(null);

  const [error, setError] = useState<string | null>(null);

  // Cleared each time the manager opens, as it was when it fetched itself.
  useEffect(() => {
    if (isOpen) setError(null);
  }, [isOpen]);

  // ── Derived values ──
  // Only a player can be given a token; the server refuses a spectator.
  const players = campaign?.memberships?.filter((m) => m.role === 'PLAYER') ?? [];
  const characters = [...(campaign?.characters ?? [])].sort((a, b) => a.name.localeCompare(b.name));
  const ownerName = (userId: string) =>
    campaign?.memberships?.find((m) => m.userId === userId)?.user?.displayName ?? 'unknown owner';
  const pickedCharacter = tokenType === TokenType.PLAYER ? characters.find((c) => c.id === characterId) : undefined;

  // Picking a character names the token after it, unless a name is typed or
  // it still has the last character's, and gives it to the character's owner
  // while they are a player; the GM can change either before placing it.
  const pickCharacter = (id: string) => {
    const previous = characters.find((c) => c.id === characterId);
    const next = characters.find((c) => c.id === id);
    setCharacterId(id);
    if (!next) return;
    if (!tokenName.trim() || tokenName === previous?.name) setTokenName(next.name);
    setAssignTo(players.some((m) => m.userId === next.userId) ? next.userId : 'none');
  };
  const otherMaps = (campaign?.maps ?? []).filter((m) => m.id !== viewedMap?.id);
  const canAdd = !!tokenName.trim() && !!viewedMap;

  // ============================================
  // Add Token
  // ============================================

  const handleSelectAsset = (asset: Asset) => {
    setSelectedAsset(asset);
    // Pre-fill name from asset name only if the field is still empty
    if (!tokenName) setTokenName(asset.name || asset.originalName || '');
  };

  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !campaign) return;
    // Reset file input so the same file can be re-uploaded if needed
    e.target.value = '';

    setIsUploading(true);
    setUploadError(null);

    const baseName = file.name.replace(/\.[^.]+$/, '');
    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', AssetType.TOKEN);
    formData.append('scope', AssetScope.CAMPAIGN);
    formData.append('campaignId', campaign.id);
    formData.append('name', assetNameFrom(baseName));

    try {
      const { asset } = await api.uploadAsset(formData);
      setUploadedPictures((prev) => [asset, ...prev]);
      setSelectedAsset(asset);
      setTokenName((prev) => prev || asset.name || baseName);
    } catch (err) {
      setUploadError(apiErrorMessage(err) || 'Falha no envio - verifique o tipo e o tamanho do arquivo');
    } finally {
      setIsUploading(false);
    }
  }, [campaign]);

  const handleAddToken = useCallback(async () => {
    if (!campaign || !viewedMap || !tokenName.trim()) return;
    setIsAdding(true);
    setError(null);

    // Placed near the middle of what the GM is looking at, on a free square
    // (the server settles it, and numbers a name the map already has).
    try {
      // Build type-specific payload
      const basePayload = {
        name: tokenName.trim(),
        imageUrl: selectedAsset?.id || pickedCharacter?.tokenImageUrl || '',
        ...autoPlacement(viewedMap),
        size: tokenSize,
        type: tokenType,
        displayMode,
        conditions: [] as string[],
      };

      let tokenPayload: CreateTokenRequest;
      if (tokenType === TokenType.PLAYER) {
        tokenPayload = {
          ...basePayload,
          characterId: pickedCharacter?.id ?? null,
          layer: tokenLayer,
          visible: true,
          controlledBy: assignTo !== 'none' ? assignTo : null,
          disposition: null,
          hp: null,
          showHpBar: false,
          notes: '',
          initiative: null,
          sightRadius,
        };
      } else if (tokenType === TokenType.NPC) {
        const hpValue = hpMax > 0 ? { current: hpMax, max: hpMax, temp: 0 } : null;
        tokenPayload = {
          ...basePayload,
          layer: tokenLayer,
          visible: !placeHidden,
          controlledBy: assignTo !== 'none' ? assignTo : null,
          disposition,
          hp: hpValue,
          showHpBar: hpMax > 0 ? showHpBar : false,
          notes: tokenNotes.trim(),
          initiative: initiative !== '' ? parseInt(initiative, 10) : null,
          sightRadius,
        };
      } else {
        // Object
        tokenPayload = {
          ...basePayload,
          layer: TokenLayer.TOKEN,
          visible: !placeHidden,
          controlledBy: null,
          disposition: null,
          hp: null,
          showHpBar: false,
          notes: tokenNotes.trim(),
          initiative: null,
        };
      }

      const result = await api.addToken(campaign.id, viewedMap.id, tokenPayload);

      // Optimistic local update then broadcast so other clients get the new token
      useGameStore.getState().addToken(result.token, viewedMap.id);

      // Reset form (keep asset selected in case GM wants to place another)
      setTokenName('');
      setTokenSize({ width: 1, height: 1 });
      setTokenLayer(TokenLayer.TOKEN);
      setAssignTo('none');
      setCharacterId('');
      setDisplayMode('pog');
      setHpMax(0);
      setTokenNotes('');
      setShowHpBar(true);
      setInitiative('');
      setSightRadius(0);
      setPlaceHidden(tokenType === TokenType.OBJECT);
    } catch (err) {
      setError(apiErrorMessage(err) || 'Falha ao adicionar o token ao mapa');
    } finally {
      setIsAdding(false);
    }
  }, [campaign, viewedMap, selectedAsset, pickedCharacter, tokenName, tokenSize, tokenLayer, assignTo, tokenType, displayMode, disposition, hpMax, tokenNotes, showHpBar, initiative, sightRadius, placeHidden]);

  // ============================================
  // Token List Actions
  // ============================================

  const handleToggleVisibility = async (token: Token) => {
    if (!campaign || !viewedMap) return;
    setTogglingVisibilityId(token.id);
    try {
      await setTokenFlag(campaign.id, viewedMap.id, token, 'visible', !token.visible);
    } catch (err) {
      setError(apiErrorMessage(err) || 'Falha ao alternar a visibilidade do token');
    } finally {
      setTogglingVisibilityId(null);
    }
  };

  const handleToggleObscured = async (token: Token) => {
    if (!campaign || !viewedMap) return;
    setTogglingVisibilityId(token.id);
    try {
      await setTokenFlag(campaign.id, viewedMap.id, token, 'obscured', !token.obscured);
    } catch (err) {
      setError(apiErrorMessage(err) || 'Falha ao alternar a identidade do token');
    } finally {
      setTogglingVisibilityId(null);
    }
  };

  const handleToggleLayer = async (token: Token) => {
    if (!campaign || !viewedMap) return;
    setTogglingLayerId(token.id);
    const newLayer = token.layer === TokenLayer.TOKEN ? TokenLayer.SPIRIT : TokenLayer.TOKEN;
    try {
      await api.updateToken(campaign.id, viewedMap.id, token.id, { layer: newLayer });
      useGameStore.getState().patchToken(token.id, { layer: newLayer }, viewedMap.id);
    } catch (err) {
      setError(apiErrorMessage(err) || 'Falha ao mover o token entre camadas');
    } finally {
      setTogglingLayerId(null);
    }
  };

  const handleMoveToMap = async (token: Token, targetMapId: string) => {
    if (!campaign || !viewedMap) return;
    setIsMovingTokenMap(true);
    setError(null);

    const targetMap = campaign.maps?.find((m) => m.id === targetMapId);
    if (!targetMap) return;

    try {
      // One request: the server moves the token as it is, clamped onto the
      // target map, and tells everyone on this map itself.
      await api.moveTokens(campaign.id, viewedMap.id, [token.id], targetMap.id);

      useGameStore.getState().removeToken(token.id, viewedMap.id);
      setMovingTokenId(null);
    } catch (err) {
      setError(apiErrorMessage(err) || 'Falha ao mover o token para o mapa');
    } finally {
      setIsMovingTokenMap(false);
    }
  };

  const handleDelete = async (token: Token) => {
    if (!campaign || !viewedMap) return;
    setTokenToRemove(null);
    setDeletingId(token.id);
    try {
      await api.deleteToken(campaign.id, viewedMap.id, token.id);
      useGameStore.getState().removeToken(token.id, viewedMap.id);
    } catch (err) {
      setError(apiErrorMessage(err) || 'Falha ao remover o token do mapa');
    } finally {
      setDeletingId(null);
    }
  };

  // ============================================
  // Render
  // ============================================

  return (
    <>
    <SlideOver
      open={isOpen}
      onClose={onClose}
      className="max-w-sm bg-paper-white shadow-2xl overflow-y-auto flex flex-col"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-moss-green/20 bg-parchment/60 sticky top-0 z-10">
        <div className="flex items-center gap-2">
          <Swords className="w-5 h-5 text-brand-ink" />
          <SlideOverTitle className="text-lg font-bold text-brand-ink">Token Manager</SlideOverTitle>
        </div>
        <SlideOverClose className="btn-secondary p-1.5" iconClassName="w-4 h-4" title="Close" />
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {/* Error */}
        {error && (
          <div className="px-4 py-3 bg-danger/10 border border-danger/20 text-danger-ink text-sm rounded-cozy">
            {error}
          </div>
        )}

        {/* ── Section 1: Add Token ── */}
        <section>
          <h3 className="text-sm font-semibold text-stone-gray uppercase tracking-wide mb-3">
            Adicionar Token
          </h3>

          {/* Token Type Selector */}
          <div className="mb-3">
            <label className="text-xs text-stone-gray font-medium block mb-1">
              Tipo de Token
            </label>
            <div className="flex gap-2">
              {([
                { type: TokenType.PLAYER, label: 'Jogador' },
                { type: TokenType.NPC,    label: 'NPC / Criatura' },
                { type: TokenType.OBJECT, label: 'Objeto' },
              ] as const).map(({ type, label }) => (
                <button
                  key={type}
                  onClick={() => { setTokenType(type); setPlaceHidden(type === TokenType.OBJECT); }}
                  className={`flex-1 py-1.5 text-xs rounded-cozy border transition-all ${
                    tokenType === type
                      ? 'border-moss-green bg-moss-green/10 text-brand-ink font-semibold'
                      : 'border-moss-green/20 hover:border-moss-green/40 text-stone-gray'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {tokenType === TokenType.PLAYER && (
              <p className="text-[10px] text-stone-gray/60 mt-1">
                A player token stands for a character: the token opens its sheet and rolls with its numbers. For summoned creatures, use NPC type and assign a player as controller.
              </p>
            )}
          </div>

          {/* The character a Player token stands for */}
          {tokenType === TokenType.PLAYER && (
            <div className="mb-3">
              {characters.length > 0 ? (
                <>
                  <label htmlFor="token-manager-character" className="text-xs text-stone-gray font-medium block mb-1">
                    Personagem
                  </label>
                  <select
                    id="token-manager-character"
                    value={characterId}
                    onChange={(e) => pickCharacter(e.target.value)}
                    className="input-cozy w-full text-sm"
                  >
                    <option value="">Nenhum personagem</option>
                    {characters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({ownerName(c.userId)})
                      </option>
                    ))}
                  </select>
                </>
              ) : (
                <p className="text-[10px] text-stone-gray/60">
                  Ainda não há personagens nesta campanha. Um jogador traz um pela página de Personagens.
                </p>
              )}
            </div>
          )}

          {/* Asset picker grid */}
          <div className="mb-3">
            {/* Hidden file input for inline upload */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />

            <div className="flex items-center justify-between mb-2">
              <p className="text-xs text-stone-gray">Imagem do token <span className="opacity-50">(opcional - usa um marcador se vazio)</span>:</p>
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                title="Enviar uma nova imagem de token"
                className="flex items-center gap-1 text-xs text-brand-ink hover:text-brand-ink/80 disabled:opacity-40 transition-colors"
              >
                {isUploading ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Upload className="w-3 h-3" />
                )}
                {isUploading ? 'Enviando…' : 'Enviar'}
              </button>
            </div>
            {uploadError && (
              <p className="text-[11px] text-danger-ink mb-1.5">{uploadError}</p>
            )}
            <input
              type="search"
              value={pictureSearch}
              onChange={(e) => setPictureSearch(e.target.value)}
              aria-label="Buscar imagens de token"
              placeholder="Buscar por nome ou tag"
              className="input-cozy w-full text-sm mb-1.5"
            />
            <AssetGrid
              type={AssetType.TOKEN}
              search={pictureSearch}
              prepend={uploadedPictures}
              onLoadError={() => setError('Falha ao carregar as imagens de token')}
              emptyMessage="Ainda não há imagens de token. Envie uma acima ou adicione algumas na Biblioteca de Arquivos."
              selectedId={selectedAsset?.id ?? null}
              onSelect={(asset) => (asset ? handleSelectAsset(asset) : setSelectedAsset(null))}
              columns={4}
              maxHeightClass="max-h-44"
              leadingItem={
                <button
                  type="button"
                  onClick={() => setSelectedAsset(null)}
                  title="Usar marcador com letra colorida"
                  className={`relative rounded-cozy overflow-hidden border-2 aspect-square transition-all flex items-center justify-center ${
                    !selectedAsset
                      ? 'border-moss-green ring-2 ring-moss-green/30 bg-ink-muted/25'
                      : 'border-transparent hover:border-moss-green/40 bg-ink-muted/20'
                  }`}
                >
                  <span className="text-lg font-bold text-ink-secondary">?</span>
                  <span className="absolute bottom-0.5 text-[8px] text-ink-muted">None</span>
                </button>
              }
            />
          </div>

          {/* Token Name */}
          <div className="mb-3">
            <label className="text-xs text-stone-gray font-medium block mb-1">
              Nome do Token
            </label>
            <input
              type="text"
              value={tokenName}
              onChange={(e) => setTokenName(e.target.value)}
              placeholder="ex.: Goblin, Mago do Grupo…"
              className="input-cozy w-full text-sm"
            />
          </div>

          {/* Display Mode Selector — all token types */}
          <div className="mb-3">
            <label className="text-xs text-stone-gray font-medium block mb-1">
              Modo de Exibição
            </label>
            <div className="flex gap-2">
              {([
                { mode: 'pog' as TokenDisplayMode,      label: 'Pog',      desc: 'Circular com borda' },
                { mode: 'top-down' as TokenDisplayMode,  label: 'Vista de cima', desc: 'Circular, sem borda' },
                { mode: 'full-art' as TokenDisplayMode,  label: 'Arte completa', desc: 'Retangular com transparência' },
              ] as const).map(({ mode, label, desc }) => (
                <button
                  key={mode}
                  onClick={() => setDisplayMode(mode)}
                  title={desc}
                  className={`flex-1 py-1.5 text-xs rounded-cozy border transition-all ${
                    displayMode === mode
                      ? 'border-moss-green bg-moss-green/10 text-brand-ink font-semibold'
                      : 'border-moss-green/20 hover:border-moss-green/40 text-stone-gray'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-stone-gray/50 mt-1">
              {displayMode === 'pog' && 'Token redondo clássico com anel colorido de disposição.'}
              {displayMode === 'top-down' && 'Recorte circular, ideal para arte vista de cima.'}
              {displayMode === 'full-art' && 'Mostra a imagem inteira incluindo transparência - ótimo para miniaturas e monstros.'}
            </p>
          </div>

          {/* NPC-specific fields */}
          {tokenType === TokenType.NPC && (
            <>
              {/* Disposition */}
              <div className="mb-3">
                <label className="text-xs text-stone-gray font-medium block mb-1">
                  Disposição
                </label>
                <div className="flex gap-2">
                  {([
                    { d: TokenDisposition.FRIENDLY, label: 'Aliado', color: 'teal' },
                    { d: TokenDisposition.NEUTRAL,  label: 'Neutro',  color: 'amber' },
                    { d: TokenDisposition.HOSTILE,  label: 'Hostil',  color: 'red' },
                  ] as const).map(({ d, label, color }) => (
                    <button
                      key={d}
                      onClick={() => setDisposition(d)}
                      className={`flex-1 py-1.5 text-xs rounded-cozy border transition-all ${
                        disposition === d
                          ? color === 'teal'  ? DISPOSITION_PICKED.friendly
                          : color === 'amber' ? DISPOSITION_PICKED.neutral
                          :                    DISPOSITION_PICKED.hostile
                          : 'border-moss-green/20 hover:border-moss-green/40 text-stone-gray'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Hit points' maximum */}
              <div className="mb-3">
                <label className="text-xs text-stone-gray font-medium block mb-1 wrap-anywhere">
                  {hpWords.short} Max <span className="font-normal opacity-60">(0 = no {hpWords.short} bar)</span>
                </label>
                <input
                  type="number"
                  min={0}
                  value={hpMax}
                  onChange={(e) => setHpMax(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="input-cozy w-full text-sm"
                />
                {hpMax > 0 && (
                  <label className="flex items-center gap-2 mt-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showHpBar}
                      onChange={(e) => setShowHpBar(e.target.checked)}
                      className="rounded-sm"
                    />
                    <span className="text-xs text-stone-gray wrap-anywhere">Show {hpWords.short} bar to players</span>
                  </label>
                )}
              </div>

              {/* Initiative */}
              <div className="mb-3">
                <label className="text-xs text-stone-gray font-medium block mb-1">
                  Iniciativa <span className="font-normal opacity-60">(opcional)</span>
                </label>
                <input
                  type="number"
                  value={initiative}
                  onChange={(e) => setInitiative(e.target.value)}
                  placeholder="ex.: 14"
                  className="input-cozy w-full text-sm"
                />
              </div>

              {/* GM Notes */}
              <div className="mb-3">
                <label className="text-xs text-stone-gray font-medium block mb-1">
                  Anotações do Mestre <span className="font-normal opacity-60">(não mostradas aos jogadores)</span>
                </label>
                <textarea
                  value={tokenNotes}
                  onChange={(e) => setTokenNotes(e.target.value)}
                  placeholder="Posto de guarda, guarda a chave…"
                  rows={2}
                  className="input-cozy w-full text-sm resize-none"
                />
              </div>
            </>
          )}

          {/* Hidden on placement — NPCs and objects, the tokens that are secrets */}
          {gmTokenControls(tokenType).placeHidden && (
            <div className="mb-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={placeHidden}
                  onChange={(e) => setPlaceHidden(e.target.checked)}
                  className="rounded-sm"
                />
                <span className="text-xs text-stone-gray">Oculto dos jogadores ao posicionar</span>
              </label>
              <p className="text-[10px] text-stone-gray/50 mt-0.5">
                Revele depois clicando com o botão direito - útil para um monstro esperando numa sala, uma porta secreta, um baú com armadilha.
              </p>
            </div>
          )}

          {/* Object-specific fields */}
          {tokenType === TokenType.OBJECT && (
            <>
              {/* GM Notes */}
              <div className="mb-3">
                <label className="text-xs text-stone-gray font-medium block mb-1">
                  Anotações do Mestre <span className="font-normal opacity-60">(não mostradas aos jogadores)</span>
                </label>
                <textarea
                  value={tokenNotes}
                  onChange={(e) => setTokenNotes(e.target.value)}
                  placeholder="Trancado com chave de ferro…"
                  rows={2}
                  className="input-cozy w-full text-sm resize-none"
                />
              </div>
            </>
          )}

          {/* Size */}
          <div className="mb-3">
            <label className="text-xs text-stone-gray font-medium block mb-1">
              Size (grid cells)
            </label>
            <div className="flex gap-2">
              {SIZE_OPTIONS.map((opt) => {
                const isSelected = tokenSize.width === opt.value.width;
                return (
                  <button
                    key={opt.label}
                    onClick={() => setTokenSize(opt.value)}
                    className={`flex-1 py-1.5 text-center text-xs rounded-cozy border transition-all ${
                      isSelected
                        ? 'border-moss-green bg-moss-green/10 text-brand-ink font-semibold'
                        : 'border-moss-green/20 hover:border-moss-green/40 text-stone-gray'
                    }`}
                  >
                    <span className="block">{opt.label}</span>
                    <span className="block text-[10px] opacity-60">{opt.sublabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Layer (not shown for Object — always placed on material plane) */}
          {tokenType !== TokenType.OBJECT && (
            <div className="mb-3">
              <label className="text-xs text-stone-gray font-medium block mb-1">
                Colocar na Camada
              </label>
              <div className="flex gap-2">
                <button
                  onClick={() => setTokenLayer(TokenLayer.TOKEN)}
                  className={`flex-1 py-1.5 text-xs rounded-cozy border transition-all ${
                    tokenLayer === TokenLayer.TOKEN
                      ? 'border-moss-green bg-moss-green/10 text-brand-ink font-semibold'
                      : 'border-moss-green/20 hover:border-moss-green/40 text-stone-gray'
                  }`}
                >
                  Plano Material
                </button>
                <button
                  onClick={() => setTokenLayer(TokenLayer.SPIRIT)}
                  className={`flex-1 py-1.5 text-xs rounded-cozy border transition-all ${
                    tokenLayer === TokenLayer.SPIRIT
                      ? 'border-spirit-purple bg-spirit-purple/10 text-spirit-ink font-semibold'
                      : 'border-moss-green/20 hover:border-moss-green/40 text-stone-gray'
                  }`}
                >
                  Reino Espiritual
                </button>
              </div>
            </div>
          )}

          {/* Darkvision (NPC and Player only; objects do not see) */}
          {tokenType !== TokenType.OBJECT && (
            <TokenVisionField value={sightRadius} onChange={setSightRadius} feetPerSquare={viewedMap?.feetPerSquare ?? 5} />
          )}

          {/* Assign to player (NPC and Player only) */}
          {tokenType !== TokenType.OBJECT && players.length > 0 && (
            <div className="mb-3">
              <label htmlFor="token-manager-controller" className="text-xs text-stone-gray font-medium block mb-1">
                Controlado por
              </label>
              <select
                id="token-manager-controller"
                value={assignTo}
                onChange={(e) => setAssignTo(e.target.value)}
                className="input-cozy w-full text-sm"
              >
                <option value="none">Ninguém (Mestre controla)</option>
                {players.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.user?.displayName ?? m.userId}
                  </option>
                ))}
              </select>
            </div>
          )}

          {!viewedMap && (
            <p className="text-xs text-warning-ink mb-2">
              Nenhum mapa carregado no momento - carregue um mapa primeiro.
            </p>
          )}

          <Button
            onClick={handleAddToken}
            disabled={!canAdd || isAdding}
            className="w-full flex items-center justify-center gap-2"
          >
            {isAdding ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            {isAdding ? 'Posicionando…' : 'Colocar no Mapa'}
          </Button>
          <p className="text-[10px] text-stone-gray/50 mt-1.5 text-center">
            O token é colocado no centro do mapa - arraste-o para a posição depois.
          </p>
        </section>

        {/* ── Section 2: Tokens on This Map ── */}
        <section>
          <h3 className="text-sm font-semibold text-stone-gray uppercase tracking-wide mb-1">
            Tokens no Mapa
            {tokens.length > 0 && (
              <span className="ml-2 text-xs font-normal normal-case text-stone-gray/60">
                ({tokens.length})
              </span>
            )}
          </h3>

          {!viewedMap ? (
            <p className="text-sm text-stone-gray/70 italic">No map loaded.</p>
          ) : tokens.length === 0 ? (
            <p className="text-sm text-stone-gray/70 italic">
              Ainda não há tokens neste mapa. Adicione um acima.
            </p>
          ) : (
            <div className="space-y-2">
              {tokens.map((token) => {
                const isSpirit = token.layer === TokenLayer.SPIRIT;
                const controller = tokenControllerStanding(token.controlledBy, campaign?.memberships);
                const isTogglingVis = togglingVisibilityId === token.id;
                const isTogglingLyr = togglingLayerId === token.id;
                const isDeleting = deletingId === token.id;
                const isShowingMapPicker = movingTokenId === token.id;

                return (
                  <div key={token.id} className="glass-panel p-3">
                    <div className="flex items-center gap-2">
                      {/* Token avatar */}
                      {token.imageUrl ? (
                        <img
                          src={token.imageUrl}
                          alt={token.name}
                          className="w-9 h-9 rounded-full object-cover shrink-0 border border-moss-green/20"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-stone-gray/10 flex items-center justify-center shrink-0">
                          <Swords className="w-4 h-4 text-stone-gray/30" />
                        </div>
                      )}

                      {/* Name + badges */}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-charcoal truncate">
                          {token.name}
                        </p>
                        <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                              isSpirit
                                ? 'bg-spirit-purple/15 text-spirit-ink'
                                : 'bg-moss-green/10 text-brand-ink'
                            }`}
                          >
                            {isSpirit ? 'Espiritual' : 'Material'}
                          </span>
                          {!token.visible && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-sm font-medium bg-stone-gray/10 text-stone-gray">
                              Oculto
                            </span>
                          )}
                          {controller.kind === 'player' && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-sm font-medium bg-warm-amber/10 text-accent-ink">
                              {controller.name}
                            </span>
                          )}
                          {controller.kind === 'not a player' && (
                            <span
                              className="text-[10px] px-1.5 py-0.5 rounded-sm font-medium bg-stone-gray/10 text-stone-gray"
                              title="Não é mais jogador nesta campanha, então não pode mover este token. Escolha quem o controla em Editar Token."
                            >
                              {controller.name ?? 'Ex-membro'}, não é jogador
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center gap-0.5 shrink-0">
                        {/* Obscure / reveal identity */}
                        <button
                          onClick={() => handleToggleObscured(token)}
                          disabled={isTogglingVis}
                          className="p-1.5 rounded-sm hover:bg-moss-green/10 transition-colors"
                          title={token.obscured ? 'Revelar identidade' : 'Ocultar identidade'}
                          aria-label={token.obscured ? 'Revelar identidade' : 'Ocultar identidade'}
                        >
                          <HelpCircle className={`w-3.5 h-3.5 ${token.obscured ? 'text-brand-ink' : 'text-stone-gray'}`} />
                        </button>

                        {/* Visibility toggle */}
                        <button
                          onClick={() => handleToggleVisibility(token)}
                          disabled={isTogglingVis}
                          className="p-1.5 rounded-sm hover:bg-moss-green/10 transition-colors"
                          title={token.visible ? 'Ocultar dos jogadores' : 'Mostrar aos jogadores'}
                          aria-label={token.visible ? 'Ocultar dos jogadores' : 'Mostrar aos jogadores'}
                        >
                          {isTogglingVis ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-stone-gray" />
                          ) : token.visible ? (
                            <Eye className="w-3.5 h-3.5 text-brand-ink" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5 text-stone-gray/40" />
                          )}
                        </button>

                        {/* Spirit layer toggle. An object keeps to the material
                           plane, as on the map's right-click menu; one already
                           on the spirit layer is offered only the way back. */}
                        {(gmTokenControls(token.type).crossPlanes || isSpirit) && (
                          <button
                            onClick={() => handleToggleLayer(token)}
                            disabled={isTogglingLyr}
                            className="p-1.5 rounded-sm hover:bg-spirit-purple/10 transition-colors"
                            title={isSpirit ? 'Voltar ao Plano Material' : 'Enviar ao Reino Espiritual'}
                            aria-label={isSpirit ? 'Voltar ao Plano Material' : 'Enviar ao Reino Espiritual'}
                          >
                            {isTogglingLyr ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-stone-gray" />
                            ) : (
                              <Ghost
                                className={`w-3.5 h-3.5 ${
                                  isSpirit ? 'text-spirit-ink' : 'text-stone-gray/30'
                                }`}
                              />
                            )}
                          </button>
                        )}

                        {/* Move to another map */}
                        {otherMaps.length > 0 && (
                          <button
                            onClick={() =>
                              setMovingTokenId(isShowingMapPicker ? null : token.id)
                            }
                            className={`p-1.5 rounded transition-colors ${
                              isShowingMapPicker
                                ? 'bg-warm-amber/15 text-accent-ink'
                                : 'hover:bg-warm-amber/10 text-stone-gray/30 hover:text-accent-ink'
                            }`}
                            title="Mover para outro mapa"
                            aria-label="Mover para outro mapa"
                          >
                            <MapIcon className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {/* Delete */}
                        <button
                          onClick={() => setTokenToRemove(token)}
                          disabled={isDeleting}
                          className="p-1.5 rounded-sm hover:bg-danger/10 transition-colors"
                          title="Remover do mapa"
                          aria-label={`Remover ${token.name} do mapa`}
                        >
                          {isDeleting ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-stone-gray" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5 text-danger-ink/60 hover:text-danger-ink transition-colors" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Inline map picker for Move to Map */}
                    {isShowingMapPicker && (
                      <div className="mt-2 pt-2 border-t border-moss-green/10">
                        <p className="text-[11px] text-stone-gray mb-1.5">
                          Mover para qual mapa?
                        </p>
                        {isMovingTokenMap ? (
                          <div className="flex items-center gap-2 text-stone-gray text-xs py-1">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            Movendo token…
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            {otherMaps.map((m) => (
                              <button
                                key={m.id}
                                onClick={() => handleMoveToMap(token, m.id)}
                                className="w-full text-left px-2 py-1.5 text-xs text-charcoal hover:bg-moss-green/10 rounded-sm flex items-center gap-1.5 transition-colors"
                              >
                                <ChevronRight className="w-3 h-3 text-stone-gray/40" />
                                {m.name}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </SlideOver>
    <RemoveTokenDialog
      token={tokenToRemove}
      hitPoints={tokenToRemove ? tokenHitPointWords(tokenToRemove, campaign?.gameSystem).text : undefined}
      onConfirm={() => tokenToRemove && handleDelete(tokenToRemove)}
      onCancel={() => setTokenToRemove(null)}
    />
    </>
  );
}
