import { memo, useState } from 'react';
import { motion } from 'framer-motion';
import { useMotionExit } from '@/utils/motion';
import {
  Eye,
  Trash2,
  Download,
  FileImage,
  FileAudio,
  User,
  MapPin,
  Tag,
  Globe,
  Users,
  FileText,
  Maximize2,
  Play,
  Pause,
} from 'lucide-react';
import { Asset, AssetType, AssetScope } from '../../types';
import { api } from '../../services/api';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import { assetScopeLabel } from '@/utils/assetUrl';
import { formatFileSize } from '@/utils/format';
import { errorSummary } from '@/utils/errors';

interface AssetCardProps {
  asset: Asset;
  viewMode: 'grid' | 'list';
  onView: () => void;
  onPreview?: () => void;
  isPlaying?: boolean;
  audioProgress?: number;
  audioTimeLabel?: string;
  onToggleAudio?: () => void;
  /** Resolves when the first delete request is answered; see useAssetDelete. */
  onDelete: (asset: Asset) => void | Promise<void>;
}

/**
 * AssetCard Component
 * Displays a single asset with thumbnail and actions
 */
function AssetCardInner({
  asset,
  viewMode,
  onView,
  onPreview,
  isPlaying = false,
  audioProgress = 0,
  audioTimeLabel,
  onToggleAudio,
  onDelete,
}: AssetCardProps) {
  const cardExit = useMotionExit({ opacity: 0, scale: 0.9 });
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  // What the asset list says the server will allow: the uploader, the GM of
  // a campaign asset's campaign, or an admin, by the delete route's own rule.
  const canDelete = asset.canChange === true;

  /**
   * Whether this type is shown as a picture. Audio and documents are shown as
   * an icon instead. This used to be an `=== AUDIO` check written twice, so a
   * document fell through to an <img> with no source and rendered as a broken
   * picture.
   */
  const [pictureFailed, setPictureFailed] = useState(false);
  // A picture that fails to load is shown as its type's icon, as audio and
  // documents are. Kept in state: the fallback used to change React's own
  // nodes, which React does not expect.
  const showsPicture =
    !pictureFailed && (asset.type === AssetType.MAP || asset.type === AssetType.TOKEN || asset.type === AssetType.AVATAR);

  // Get asset thumbnail URL
  const getThumbnailUrl = (): string => {
    if (asset.type === AssetType.MAP) {
      return api.getAssetThumbnailUrl(asset.id, 'maps');
    }
    if (asset.type === AssetType.TOKEN) {
      return api.getAssetThumbnailUrl(asset.id, 'tokens');
    }
    // An avatar is served by its owner's id; a deleted account's has none.
    if (asset.type === AssetType.AVATAR) {
      return asset.uploadedById ? api.getAssetUrl(asset.uploadedById, 'avatars') : '';
    }
    // For audio, return a default icon
    return '';
  };

  // Get asset icon
  const getAssetIcon = () => {
    switch (asset.type) {
      case AssetType.MAP:
        return <MapPin className="w-8 h-8 text-accent-ink" />;
      case AssetType.TOKEN:
        return <User className="w-8 h-8 text-brand-ink" />;
      case AssetType.AUDIO:
        return <FileAudio className="w-8 h-8 text-spirit-ink" />;
      case AssetType.AVATAR:
        return <User className="w-8 h-8 text-accent-ink" />;
      case AssetType.DOCUMENT:
        return <FileText className="w-8 h-8 text-brand-ink" />;
      default:
        return <FileImage className="w-8 h-8 text-stone-gray" />;
    }
  };

  // Handle delete with confirmation
  const handleDelete = () => {
    setConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    try {
      await onDelete(asset);
    } catch (error) {
      console.error('Error deleting asset:', errorSummary(error));
    } finally {
      setIsDeleting(false);
      setConfirmOpen(false);
    }
  };

  // Handle download
  const handleDownload = () => {
    window.open(api.getAssetDownloadUrl(asset.id), '_blank', 'noopener,noreferrer');
  };

  const confirmDialog = (
    <ConfirmDialog
      isOpen={confirmOpen}
      title="Excluir Arquivo"
      message={`Tem certeza de que deseja excluir "${asset.name}"? Esta ação não pode ser desfeita.`}
      confirmLabel="Excluir"
      variant="danger"
      isLoading={isDeleting}
      onConfirm={handleConfirmDelete}
      onCancel={() => setConfirmOpen(false)}
    />
  );

  if (viewMode === 'list') {
    return (
      <>
      {confirmDialog}
      <motion.div
        layout
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={cardExit}
        className="bg-parchment/50 border border-moss-green/20 rounded-lg p-4 hover:shadow-lg transition-shadow"
      >
        <div className="flex items-center gap-4">
          {/* Thumbnail */}
          <div className="shrink-0 w-20 h-20 bg-moss-green/10 rounded-lg overflow-hidden flex items-center justify-center">
            {!showsPicture ? (
              getAssetIcon()
            ) : (
              <img
                src={getThumbnailUrl()}
                alt={asset.name}
                loading="lazy"
                className="w-full h-full object-cover"
                onError={() => setPictureFailed(true)}
              />
            )}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <h3 className="text-lg font-semibold text-brand-ink truncate">
              {asset.name}
            </h3>
            <div className="flex items-center gap-3 mt-1 text-sm text-stone-gray">
              <span className="flex items-center gap-1">
                {asset.scope === AssetScope.GLOBAL ? (
                  <Globe className="w-4 h-4" />
                ) : asset.scope === AssetScope.USER ? (
                  <User className="w-4 h-4" />
                ) : (
                  <Users className="w-4 h-4" />
                )}
                {assetScopeLabel(asset.scope)}
              </span>
              <span>{formatFileSize(asset.fileSize, { largest: 'MB' })}</span>
              <span>{asset.type}</span>
            </div>
            {asset.tags.length > 0 && (
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                {asset.tags.slice(0, 3).map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-2 py-1 bg-warm-amber/15 text-accent-ink text-[13px] rounded-md"
                  >
                    <Tag className="w-3 h-3" />
                    {tag}
                  </span>
                ))}
                {asset.tags.length > 3 && (
                  <span className="text-[13px] text-ink-secondary">
                    +{asset.tags.length - 3} mais
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            {asset.type === AssetType.AUDIO && onToggleAudio && (
              <button
                type="button"
                onClick={onToggleAudio}
                className="p-2 rounded-lg bg-brand/15 hover:bg-brand/25 text-brand-ink transition-colors"
                title={isPlaying ? 'Pausar prévia' : 'Ouvir prévia'}
                aria-label={isPlaying ? `Pausar ${asset.name}` : `Ouvir ${asset.name}`}
              >
                {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
              </button>
            )}
            {showsPicture && onPreview && (
              <button
                type="button"
                onClick={onPreview}
                className="p-2 rounded-lg bg-brand/15 hover:bg-brand/25 text-brand-ink transition-colors"
                title="Ampliar imagem"
                aria-label={`Ampliar ${asset.name}`}
              >
                <Maximize2 className="w-5 h-5" />
              </button>
            )}
            <button
              type="button"
              onClick={onView}
              className="p-2 rounded-lg bg-moss-green/10 hover:bg-moss-green/15 text-brand-ink transition-colors"
              title="Ver detalhes"
              aria-label={`Ver ${asset.name}`}
            >
              <Eye className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="p-2 rounded-lg bg-sunset-orange/10 hover:bg-sunset-orange/15 text-accent-ink transition-colors"
              title="Baixar"
              aria-label={`Baixar ${asset.name}`}
            >
              <Download className="w-5 h-5" />
            </button>
            {canDelete && (
              <button
                onClick={handleDelete}
                disabled={isDeleting}
                className="p-2 rounded-lg bg-danger/10 hover:bg-danger/15 text-danger-ink transition-colors disabled:opacity-50"
                title="Excluir"
                aria-label={`Excluir ${asset.name}`}
              >
                <Trash2 className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      </motion.div>
      </>
    );
  }

  // Grid view
  return (
    <>
    {/* Only the shadow is transitioned, as hover changes only that: a CSS
        transition on opacity replayed framer-motion's fade in Firefox. */}
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={cardExit}
      whileHover={{ y: -4 }}
      className="bg-parchment/50 border border-moss-green/20 rounded-xl overflow-hidden shadow-md hover:shadow-xl transition-shadow relative group"
    >
      {/* Thumbnail */}
      <div className="relative w-full h-48 bg-moss-green/10 overflow-hidden">
        {!showsPicture ? (
          <div className="flex items-center justify-center w-full h-full">
            {getAssetIcon()}
          </div>
        ) : (
          <img
            src={getThumbnailUrl()}
            alt={asset.name}
            loading="lazy"
            className="w-full h-full object-cover transition-transform group-hover:scale-110"
            onError={() => setPictureFailed(true)}
          />
        )}

        {/* Scope Badge */}
        <div className="absolute top-2 right-2 px-2 py-1 bg-paper-white backdrop-blur-xs rounded-md text-[13px] font-medium text-ink-secondary flex items-center gap-1">
          {asset.scope === AssetScope.GLOBAL ? (
            <Globe className="w-3 h-3" />
          ) : asset.scope === AssetScope.USER ? (
            <User className="w-3 h-3" />
          ) : (
            <Users className="w-3 h-3" />
          )}
          {assetScopeLabel(asset.scope)}
        </div>

        {/* Actions: over the dimmed picture on hover and while one has
            keyboard focus; always shown on a screen with no hover (touch), as
            a strip in the bottom corner that leaves the picture clear. Hidden,
            the overlay lets clicks through to the card. */}
        <div
          className="absolute inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center gap-3 transition-opacity opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto focus-within:opacity-100 focus-within:pointer-events-auto [@media(hover:none)]:opacity-100 [@media(hover:none)]:pointer-events-auto [@media(hover:none)]:inset-auto [@media(hover:none)]:bottom-2 [@media(hover:none)]:right-2 [@media(hover:none)]:gap-2 [@media(hover:none)]:bg-transparent [@media(hover:none)]:backdrop-blur-none"
        >
          {asset.type === AssetType.AUDIO && onToggleAudio && (
            <button
              type="button"
              onClick={onToggleAudio}
              className="p-3 [@media(hover:none)]:p-2 [@media(hover:none)]:shadow-md bg-paper-white rounded-full hover:bg-surface transition-colors"
              title={isPlaying ? 'Pausar prévia' : 'Ouvir prévia'}
              aria-label={isPlaying ? `Pausar ${asset.name}` : `Ouvir ${asset.name}`}
            >
              {isPlaying ? (
                <Pause className="w-5 h-5 text-brand-ink" aria-hidden="true" />
              ) : (
                <Play className="w-5 h-5 text-brand-ink" aria-hidden="true" />
              )}
            </button>
          )}
          {showsPicture && onPreview && (
            <button
              type="button"
              onClick={onPreview}
              className="p-3 [@media(hover:none)]:p-2 [@media(hover:none)]:shadow-md bg-paper-white rounded-full hover:bg-surface transition-colors"
              title="Ampliar imagem"
              aria-label={`Ampliar ${asset.name}`}
            >
              <Maximize2 className="w-5 h-5 text-brand-ink" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onView}
            className="p-3 [@media(hover:none)]:p-2 [@media(hover:none)]:shadow-md bg-paper-white rounded-full hover:bg-surface transition-colors"
            title="Ver detalhes"
            aria-label={`Ver ${asset.name}`}
          >
            <Eye className="w-5 h-5 text-brand-ink" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="p-3 [@media(hover:none)]:p-2 [@media(hover:none)]:shadow-md bg-paper-white rounded-full hover:bg-surface transition-colors"
            title="Baixar"
            aria-label={`Baixar ${asset.name}`}
          >
            <Download className="w-5 h-5 text-accent-ink" aria-hidden="true" />
          </button>
          {canDelete && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={isDeleting}
              className="p-3 [@media(hover:none)]:p-2 [@media(hover:none)]:shadow-md bg-danger/90 rounded-full hover:bg-danger transition-colors disabled:opacity-50"
              title="Excluir"
              aria-label={`Excluir ${asset.name}`}
            >
              <Trash2 className="w-5 h-5 text-white" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="p-4">
        <h3 className="text-lg font-semibold text-brand-ink truncate mb-2">
          {asset.name}
        </h3>

        <div className="flex items-center justify-between text-sm text-stone-gray mb-3">
          <span className="capitalize">{asset.type.toLowerCase()}</span>
          <span>{formatFileSize(asset.fileSize, { largest: 'MB' })}</span>
        </div>

        {/* Inline audio preview progress bar */}
        {asset.type === AssetType.AUDIO && isPlaying && (
          <div className="mb-3 space-y-1">
            <div className="h-1.5 w-full rounded-full bg-brand/15 overflow-hidden">
              <div
                className="h-full bg-brand transition-[width] duration-150"
                style={{ width: `${Math.min(100, Math.max(0, audioProgress * 100))}%` }}
              />
            </div>
            {audioTimeLabel && (
              <p className="text-[11px] text-ink-secondary font-mono text-right">{audioTimeLabel}</p>
            )}
          </div>
        )}

        {/* Tags */}
        {asset.tags.length > 0 && (
          <div className="flex items-center gap-1 flex-wrap">
            {asset.tags.slice(0, 2).map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 px-2 py-1 bg-warm-amber/15 text-accent-ink text-[13px] rounded-md"
              >
                <Tag className="w-3 h-3" />
                {tag}
              </span>
            ))}
            {asset.tags.length > 2 && (
              <span className="text-[13px] text-ink-secondary">
                +{asset.tags.length - 2}
              </span>
            )}
          </div>
        )}
      </div>
    </motion.div>
    {confirmDialog}
    </>
  );
}

// Memoised so the grid doesn't re-render unchanged cards when the parent
// re-fetches or when a different asset's state changes.
const AssetCard = memo(AssetCardInner);
export default AssetCard;
