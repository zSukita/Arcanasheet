import { useState, useEffect, useMemo, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import { useDebounce } from '@/hooks/useDebounce';
import { useAssetDelete } from '@/hooks/useAssetDelete';
import { useNavigate } from 'react-router';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Upload,
  Search,
  Grid3x3,
  List,
  FolderOpen,
  Globe,
  Users,
  User,
  Home,
  AlertCircle,
  X,
  Tag,
  Sparkles,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useAssetsQuery, type AssetListParams } from '@/hooks/queries';
import { Asset, AssetType, AssetScope, PlatformRole } from '../types';
import AssetCard from '../components/assets/AssetCard';
import AssetUploadModal from '../components/assets/AssetUploadModal';
import AssetDetailPanel from '../components/assets/AssetDetailPanel';
import AssetLightboxModal from '../components/assets/AssetLightboxModal';
import TokenMakerModal from '../components/assets/TokenMakerModal';
import Toast from '../components/Toast';
import AssetCardSkeleton from '../components/skeletons/AssetCardSkeleton';
import Button from '@/components/ui/Button';

type ViewMode = 'grid' | 'list';
type FolderScope = 'all' | 'global' | 'user' | 'campaign';

/** One empty list for every render with no page loaded, so the memos below hold. */
const NO_ASSETS: Asset[] = [];

/**
 * Asset Library Page
 * Asset Library Refactor — three-scope model, tag filtering, search UX
 */
export default function AssetLibraryPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [folderScope, setFolderScope] = useState<FolderScope>('all');
  const [selectedType, setSelectedType] = useState<AssetType | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 300);
  const [sortBy, setSortBy] = useState<'name' | 'date' | 'size'>('date');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
  const [tagsExpanded, setTagsExpanded] = useState(false);
  const [isTokenMakerOpen, setIsTokenMakerOpen] = useState(false);
  const [lightboxAssetId, setLightboxAssetId] = useState<string | null>(null);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const [audioProgress, setAudioProgress] = useState(0);
  const [audioTimeLabel, setAudioTimeLabel] = useState('');
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const formatSecs = (sec: number) => {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  useEffect(() => {
    const audio = new Audio();
    audioRef.current = audio;
    const onTime = () => {
      if (audio.duration > 0) {
        setAudioProgress(audio.currentTime / audio.duration);
        setAudioTimeLabel(`${formatSecs(audio.currentTime)} / ${formatSecs(audio.duration)}`);
      }
    };
    const onEnd = () => {
      setPlayingAudioId(null);
      setAudioProgress(0);
      setAudioTimeLabel('');
    };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('ended', onEnd);
    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('ended', onEnd);
      audio.src = '';
      audioRef.current = null;
    };
  }, []);

  const handleToggleAudio = (asset: Asset) => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playingAudioId === asset.id) {
      audio.pause();
      setPlayingAudioId(null);
      return;
    }
    audio.src = api.getAssetUrl(asset.id, 'audio');
    audio.currentTime = 0;
    setAudioProgress(0);
    setAudioTimeLabel('0:00');
    setPlayingAudioId(asset.id);
    void audio.play().catch(() => {
      setPlayingAudioId(null);
    });
  };
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);

  const isAdmin = user?.platformRole === PlatformRole.ADMIN;
  const canUploadGlobal = isAdmin || user?.globalAssetManager === true;

  // Server-side page of assets via react-query — one cache entry per
  // (page, scope, type) combination.
  const queryClient = useQueryClient();
  const scopeParam =
    folderScope === 'global' ? AssetScope.GLOBAL
    : folderScope === 'user' ? AssetScope.USER
    : folderScope === 'campaign' ? AssetScope.CAMPAIGN
    : undefined;
  // Search and sort are the server's, so they cover every page.
  const search = debouncedSearch.trim();
  const assetParams: AssetListParams = {
    page: currentPage,
    limit: 24,
    ...(selectedType !== 'all' ? { type: selectedType } : {}),
    ...(scopeParam ? { scope: scopeParam } : {}),
    ...(search ? { search } : {}),
    ...(sortBy !== 'date' ? { sort: sortBy } : {}),
  };
  const assetsQuery = useAssetsQuery(assetParams);

  const assets = assetsQuery.data?.assets ?? NO_ASSETS;
  const totalPages = assetsQuery.data?.pagination.totalPages ?? 1;
  const totalCount = assetsQuery.data?.pagination.total ?? 0;
  const loading = assetsQuery.isPending;

  useEffect(() => {
    if (assetsQuery.isError) {
      setToast({ message: 'Falha ao carregar recursos', type: 'error' });
    }
  }, [assetsQuery.isError]);

  // Back to the first page, with no tags chosen, when what is asked for changes
  useEffect(() => {
    setCurrentPage(1);
    setSelectedTags([]);
  }, [folderScope, selectedType, search, sortBy]);

  // All unique tags from the current result set
  const availableTags = useMemo(() => {
    const tagSet = new Set<string>();
    assets.forEach((asset) => asset.tags.forEach((t) => tagSet.add(t)));
    return Array.from(tagSet).sort();
  }, [assets]);

  // The tag chips filter the page on screen, as they say; the server has
  // already searched and sorted it.
  const filteredAssets = useMemo(
    () => (selectedTags.length === 0 ? assets : assets.filter((asset) => selectedTags.every((t) => asset.tags.includes(t)))),
    [assets, selectedTags]
  );

  // Uploads/deletes change page counts, so invalidate every cached asset
  // page rather than splicing one page's array locally.
  const handleUploadSuccess = (_newAsset: Asset) => {
    queryClient.invalidateQueries({ queryKey: ['assets'] });
    setIsUploadModalOpen(false);
    setToast({ message: 'Recurso enviado com sucesso!', type: 'success' });
  };

  // A move changes which scope filter and campaign list the asset is in, so
  // the library is fetched again, as after an upload or a delete.
  const handleAssetMoved = (moved: Asset) => {
    queryClient.invalidateQueries({ queryKey: ['assets'] });
    setSelectedAsset(moved);
  };

  // The card and the detail panel each ask "delete this?" first. If the server
  // then says something still uses the asset, this shows where and asks again.
  const assetDelete = useAssetDelete({
    onDeleted: () => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      setSelectedAsset(null);
      setToast({ message: 'Recurso excluído com sucesso', type: 'success' });
    },
    onError: (message) => setToast({ message, type: 'error' }),
  });
  const handleDeleteAsset = assetDelete.deleteAsset;

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  // Whether to show the upload button in the current scope context
  const showUploadButton = folderScope !== 'global' || canUploadGlobal;

  const folderButtons: { key: FolderScope; label: string; icon: React.ReactNode }[] = [
    { key: 'all', label: 'Todos os Recursos', icon: <FolderOpen className="w-4 h-4" /> },
    { key: 'global', label: 'Global', icon: <Globe className="w-4 h-4" /> },
    { key: 'user', label: 'Pessoal', icon: <User className="w-4 h-4" /> },
    { key: 'campaign', label: 'Campanha', icon: <Users className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-page bg-linear-to-br/srgb from-soft-cream via-parchment to-warm-amber/20">
      {/* Header */}
      <div className="bg-moss-green/10 border-b border-moss-green/20">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                onClick={() => navigate('/dashboard')}
                variant="secondary" className="flex items-center gap-2"
                title="Voltar ao Painel"
              >
                <Home className="w-5 h-5" />
                <span className="hidden sm:inline">Painel</span>
              </Button>
              <div>
                <h1 className="text-3xl font-bold text-brand-ink mb-2">Biblioteca de Recursos</h1>
                <p className="text-stone-gray">Gerencie seus mapas, tokens, áudios e avatares</p>
              </div>
            </div>

            {/* Upload button — hidden when viewing Global as non-manager */}
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                onClick={() => setIsTokenMakerOpen(true)}
                className="flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span className="max-sm:sr-only">Criar Token</span>
              </Button>
              {showUploadButton ? (
                <Button
                  onClick={() => setIsUploadModalOpen(true)}
                  className="flex items-center gap-2"
                >
                  <Upload className="w-5 h-5" />
                  <span className="max-sm:sr-only">Enviar Recurso</span>
                </Button>
              ) : (
                <div className="px-4 py-2 text-sm text-ink-secondary italic hidden sm:block">
                  Gerenciado por administradores
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <main id="main-content" className="max-w-7xl mx-auto px-6 py-8">
        {/* Toolbar */}
        <div className="bg-surface/80 border border-ink-muted/25 rounded-xl p-4 mb-4">
          <div className="flex flex-wrap items-center gap-3">
            {/* Search — min 260px, icon inside field, takes full first row if space is tight */}
            <div className="relative flex-1 basis-[260px] min-w-[260px]">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-secondary"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Buscar recursos"
                placeholder="Buscar por nome ou tag..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-10 pl-9 pr-9 bg-paper border border-ink-muted/30 rounded-lg text-sm text-ink placeholder:text-ink-secondary focus:outline-hidden focus:ring-2 focus:ring-brand"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="h-8 w-8 flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 text-ink-secondary hover:text-ink transition-colors"
                  aria-label="Limpar busca"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Filter controls — wrap together onto the second row when space is tight */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Folder Scope */}
              <div className="flex flex-wrap items-center gap-2">
                {folderButtons.map(({ key, label, icon }) => (
                  <Button
                    key={key}
                    onClick={() => setFolderScope(key)}
                    variant={folderScope === key ? 'primary' : 'secondary'}
                    className="h-10 px-3 py-0! flex items-center gap-2 rounded-lg! shrink-0 whitespace-nowrap text-sm"
                  >
                    {icon}
                    <span className="max-sm:sr-only">{label}</span>
                  </Button>
                ))}
              </div>

              {/* Type Filter */}
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value as AssetType | 'all')}
                className="h-10 px-3 bg-paper border border-ink-muted/30 rounded-lg text-sm text-ink focus:outline-hidden focus:ring-2 focus:ring-brand shrink-0"
              >
                <option value="all">Todos os Tipos</option>
                <option value={AssetType.MAP}>Mapas</option>
                <option value={AssetType.TOKEN}>Tokens</option>
                <option value={AssetType.AUDIO}>Áudio</option>
                <option value={AssetType.AVATAR}>Avatares</option>
              </select>

              {/* Sort */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'name' | 'date' | 'size')}
                className="h-10 px-3 bg-paper border border-ink-muted/30 rounded-lg text-sm text-ink focus:outline-hidden focus:ring-2 focus:ring-brand shrink-0"
              >
                <option value="date">Ordenar por Data</option>
                <option value="name">Ordenar por Nome</option>
                <option value="size">Ordenar por Tamanho</option>
              </select>

              {/* View Mode Toggle */}
              <div role="group" aria-label="Modo de visualização" className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`h-10 w-10 shrink-0 flex items-center justify-center rounded-lg transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-brand text-brand-text'
                      : 'bg-paper text-ink-secondary hover:bg-surface border border-ink-muted/30'
                  }`}
                  aria-label="Visualização em grade"
                  aria-pressed={viewMode === 'grid'}
                >
                  <Grid3x3 className="w-5 h-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`h-10 w-10 shrink-0 flex items-center justify-center rounded-lg transition-colors ${
                    viewMode === 'list'
                      ? 'bg-brand text-brand-text'
                      : 'bg-paper text-ink-secondary hover:bg-surface border border-ink-muted/30'
                  }`}
                  aria-label="Visualização em lista"
                  aria-pressed={viewMode === 'list'}
                >
                  <List className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Compact collapsible tag bar + result count */}
        {!loading && (
          <div className="flex flex-col gap-2 mb-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <p className="text-sm text-ink-secondary whitespace-nowrap">
                  {filteredAssets.length === 0
                    ? 'Nenhum recurso encontrado'
                    : filteredAssets.length === totalCount
                    ? `Exibindo ${filteredAssets.length} recurso${filteredAssets.length !== 1 ? 's' : ''}`
                    : `Exibindo ${filteredAssets.length} de ${totalCount} recursos`}
                </p>

                {/* Active selected tags remain visible even while collapsed */}
                {selectedTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    aria-label={`Remover tag ${tag}`}
                    className="inline-flex items-center gap-1 px-2.5 h-7 rounded-full text-xs font-medium bg-moss-green text-brand-text border border-moss-green transition-colors"
                  >
                    <span>{tag}</span>
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                ))}
                {selectedTags.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedTags([])}
                    className="text-xs text-ink-secondary hover:text-ink underline transition-colors"
                  >
                    Limpar tags
                  </button>
                )}
              </div>

              {availableTags.length > 0 && (
                <button
                  type="button"
                  onClick={() => setTagsExpanded((v) => !v)}
                  aria-expanded={tagsExpanded}
                  aria-controls="asset-tags-panel"
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-[13px] font-medium bg-surface/80 text-ink-secondary hover:text-ink border border-ink-muted/25 transition-colors shrink-0"
                >
                  <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tags ({availableTags.length})</span>
                  {tagsExpanded ? (
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              )}
            </div>

            {availableTags.length > 0 && tagsExpanded && (
              <div
                id="asset-tags-panel"
                className="flex flex-nowrap overflow-x-auto no-scrollbar gap-2 py-1 md:flex-wrap md:max-h-24 md:overflow-y-auto"
              >
                {availableTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    aria-pressed={selectedTags.includes(tag)}
                    className={`min-h-[36px] md:min-h-[28px] px-3 md:px-2.5 py-0.5 rounded-full text-[13px] font-medium border transition-colors shrink-0 whitespace-nowrap ${
                      selectedTags.includes(tag)
                        ? 'bg-moss-green text-brand-text border-moss-green'
                        : 'bg-surface/80 text-ink-secondary border-moss-green/25 hover:border-moss-green/50'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Assets Grid/List */}
        {loading ? (
          <div
            className={
              viewMode === 'grid'
                ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6'
                : 'space-y-4'
            }
          >
            {[...Array(8)].map((_, i) => (
              <AssetCardSkeleton key={i} viewMode={viewMode} />
            ))}
          </div>
        ) : toast?.type === 'error' && filteredAssets.length === 0 ? (
          <div className="bg-parchment/50 border border-danger/20 rounded-xl p-12 text-center">
            <AlertCircle className="w-12 h-12 mx-auto mb-4 text-danger-ink" />
            <h2 className="text-lg font-semibold text-brand-ink mb-2">Falha ao carregar recursos</h2>
            <p className="text-stone-gray mb-6 text-sm">Verifique sua conexão e tente novamente.</p>
            <Button onClick={() => assetsQuery.refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : filteredAssets.length === 0 ? (
          <div className="bg-parchment/50 border border-moss-green/20 rounded-xl p-12 text-center">
            <FolderOpen className="w-16 h-16 mx-auto mb-4 text-stone-gray/30" />
            <h2 className="text-xl font-semibold text-brand-ink mb-2">Nenhum recurso encontrado</h2>
            <p className="text-stone-gray mb-6">
              {searchQuery || selectedTags.length > 0
                ? 'Tente ajustar sua busca ou filtros'
                : folderScope === 'global' && !canUploadGlobal
                ? 'Nenhum recurso global foi enviado ainda'
                : 'Envie seu primeiro recurso para começar'}
            </p>
            {!searchQuery && selectedTags.length === 0 && showUploadButton && (
              <Button onClick={() => setIsUploadModalOpen(true)}>
                Enviar Recurso
              </Button>
            )}
          </div>
        ) : (
          <>
            <motion.div
              layout
              className={
                viewMode === 'grid'
                  ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6'
                  : 'space-y-4'
              }
            >
              <AnimatePresence>
                {filteredAssets.map((asset) => (
                  <AssetCard
                    key={asset.id}
                    asset={asset}
                    viewMode={viewMode}
                    onView={() => setSelectedAsset(asset)}
                    onPreview={() => setLightboxAssetId(asset.id)}
                    isPlaying={playingAudioId === asset.id}
                    audioProgress={playingAudioId === asset.id ? audioProgress : 0}
                    audioTimeLabel={playingAudioId === asset.id ? audioTimeLabel : undefined}
                    onToggleAudio={() => handleToggleAudio(asset)}
                    onDelete={handleDeleteAsset}
                  />
                ))}
              </AnimatePresence>
            </motion.div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 mt-8">
                <Button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  variant="secondary" className="disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Anterior
                </Button>
                <span className="px-4 py-2 text-stone-gray">
                  Página {currentPage} de {totalPages}
                </span>
                <Button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  variant="secondary" className="disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Próxima
                </Button>
              </div>
            )}
          </>
        )}
      </main>

      {/* Upload Modal */}
      <AssetUploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onSuccess={handleUploadSuccess}
      />

      {/* Detail Panel, inside AnimatePresence so it slides out as it slides in */}
      <AnimatePresence>
        {selectedAsset && (
          <AssetDetailPanel
            key="asset-detail"
            asset={selectedAsset}
            onClose={() => setSelectedAsset(null)}
            onDelete={handleDeleteAsset}
            onUpdate={handleAssetMoved}
          />
        )}
      </AnimatePresence>

      {/* Lightbox fullscreen image preview */}
      <AssetLightboxModal
        assets={filteredAssets.filter(
          (a) => a.type === AssetType.MAP || a.type === AssetType.TOKEN || a.type === AssetType.AVATAR
        )}
        activeId={lightboxAssetId}
        onClose={() => setLightboxAssetId(null)}
        onSelect={(id) => setLightboxAssetId(id)}
      />

      {/* Token Maker Modal */}
      {isTokenMakerOpen && (
        <TokenMakerModal
          open={isTokenMakerOpen}
          onClose={() => setIsTokenMakerOpen(false)}
          onSaved={() => {
            queryClient.invalidateQueries({ queryKey: ['assets'] });
          }}
          onNotify={(message, type) => setToast({ message, type })}
        />
      )}

      {assetDelete.inUseDialog}

      {/* Toast Notifications */}
      <Toast
        message={toast?.message || ''}
        type={toast?.type || 'info'}
        show={!!toast}
        onClose={() => setToast(null)}
      />
    </div>
  );
}
