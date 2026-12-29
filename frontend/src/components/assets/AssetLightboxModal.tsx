import { useEffect, useState } from 'react';
import { X, ChevronLeft, ChevronRight, Download, Tag } from 'lucide-react';
import { Asset, AssetType } from '@/types';
import { api } from '@/services/api';
import { formatFileSize } from '@/utils/format';

interface AssetLightboxModalProps {
  assets: Asset[];
  activeId: string | null;
  onClose: () => void;
  onSelect: (id: string) => void;
}

function getFullImageUrl(asset: Asset): string {
  if (asset.type === AssetType.MAP) return api.getAssetUrl(asset.id, 'maps');
  if (asset.type === AssetType.TOKEN) return api.getAssetUrl(asset.id, 'tokens');
  if (asset.type === AssetType.AVATAR) {
    return asset.uploadedById ? api.getAssetUrl(asset.uploadedById, 'avatars') : '';
  }
  return '';
}

export default function AssetLightboxModal({
  assets,
  activeId,
  onClose,
  onSelect,
}: AssetLightboxModalProps) {
  const [dimensions, setDimensions] = useState<{ w: number; h: number } | null>(null);

  const index = activeId ? assets.findIndex((a) => a.id === activeId) : -1;
  const asset = index >= 0 ? assets[index] : null;
  const hasPrev = index > 0;
  const hasNext = index >= 0 && index < assets.length - 1;

  useEffect(() => {
    setDimensions(null);
  }, [activeId]);

  useEffect(() => {
    if (!asset) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && hasPrev) onSelect(assets[index - 1].id);
      if (e.key === 'ArrowRight' && hasNext) onSelect(assets[index + 1].id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [asset, assets, index, hasPrev, hasNext, onClose, onSelect]);

  if (!asset) return null;

  const imgUrl = getFullImageUrl(asset);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Prévia de ${asset.name}`}
      className="fixed inset-0 z-50 flex flex-col bg-black/90 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      {/* Top Bar */}
      <div
        className="flex items-center justify-between gap-4 text-white pb-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <h2 className="text-lg font-bold truncate">{asset.name}</h2>
          <p className="text-xs text-white/75 flex flex-wrap items-center gap-2">
            <span className="capitalize">{asset.type.toLowerCase()}</span>
            <span>•</span>
            <span>{formatFileSize(asset.fileSize, { largest: 'MB' })}</span>
            {dimensions && (
              <>
                <span>•</span>
                <span>
                  {dimensions.w} × {dimensions.h} px
                </span>
              </>
            )}
            <span>•</span>
            <span>
              {index + 1} / {assets.length}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => window.open(api.getAssetDownloadUrl(asset.id), '_blank', 'noopener,noreferrer')}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm font-medium transition-colors"
            aria-label={`Baixar ${asset.name}`}
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Baixar</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
            aria-label="Fechar prévia"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Main Image Area */}
      <div
        className="relative flex-1 min-h-0 flex items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        {hasPrev && (
          <button
            type="button"
            onClick={() => onSelect(assets[index - 1].id)}
            aria-label="Imagem anterior"
            className="absolute left-2 sm:left-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/20 transition-colors"
          >
            <ChevronLeft className="w-6 h-6" aria-hidden="true" />
          </button>
        )}

        <img
          src={imgUrl}
          alt={asset.name}
          onLoad={(e) =>
            setDimensions({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })
          }
          className="max-h-full max-w-full rounded-lg object-contain shadow-2xl"
        />

        {hasNext && (
          <button
            type="button"
            onClick={() => onSelect(assets[index + 1].id)}
            aria-label="Próxima imagem"
            className="absolute right-2 sm:right-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/20 transition-colors"
          >
            <ChevronRight className="w-6 h-6" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Footer Info */}
      {(asset.description || asset.tags.length > 0) && (
        <div
          className="pt-3 text-center text-white/85 max-w-3xl mx-auto space-y-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          {asset.description && <p className="text-sm">{asset.description}</p>}
          {asset.tags.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {asset.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 text-xs text-white/90"
                >
                  <Tag className="w-3 h-3" aria-hidden="true" />
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
