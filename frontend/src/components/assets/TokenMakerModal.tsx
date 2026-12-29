import { useEffect, useRef, useState } from 'react';
import { Upload, Download, Save, RotateCcw, Sparkles } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import { Button } from '@/components/ui';
import { api } from '@/services/api';
import { useToast } from '@/contexts/ToastContext';
import { AssetScope, AssetType } from '@/types';
import { apiErrorMessage } from '@/utils/errors';

interface TokenMakerModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

type RingStyleId = 'gold' | 'iron' | 'crimson' | 'emerald' | 'obsidian' | 'none';

const RING_STYLES: ReadonlyArray<{ id: RingStyleId; label: string; swatch: string }> = [
  { id: 'gold', label: 'Dourado', swatch: 'linear-gradient(135deg,#f6d365,#b8860b)' },
  { id: 'iron', label: 'Ferro', swatch: 'linear-gradient(135deg,#cfd8dc,#546e7a)' },
  { id: 'crimson', label: 'Paranormal', swatch: 'linear-gradient(135deg,#ff5f6d,#7a0c1b)' },
  { id: 'emerald', label: 'Élfico', swatch: 'linear-gradient(135deg,#34d399,#065f46)' },
  { id: 'obsidian', label: 'Obsidiana', swatch: 'linear-gradient(135deg,#334155,#0f172a)' },
  { id: 'none', label: 'Sem borda', swatch: 'transparent' },
];

const CANVAS_SIZE = 512;

export default function TokenMakerModal({ open, onClose, onSaved }: TokenMakerModalProps) {
  const { showToast } = useToast();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  const [hasImage, setHasImage] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [ringStyle, setRingStyle] = useState<RingStyleId>('gold');
  const [name, setName] = useState('');
  const [tags, setTags] = useState('token,personagem');
  const [saving, setSaving] = useState(false);

  const drawCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const half = CANVAS_SIZE / 2;
    const ringWidth = ringStyle === 'none' ? 0 : 28;
    const clipRadius = half - ringWidth / 2 - 4;

    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // Circular clipped portrait
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, clipRadius, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    if (imgRef.current) {
      const img = imgRef.current;
      const baseScale = Math.max((clipRadius * 2) / img.width, (clipRadius * 2) / img.height);
      const drawW = img.width * baseScale * zoom;
      const drawH = img.height * baseScale * zoom;
      ctx.drawImage(img, half - drawW / 2 + offset.x, half - drawH / 2 + offset.y, drawW, drawH);
    } else {
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      ctx.fillStyle = '#9ca3af';
      ctx.font = '600 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Envie uma imagem', half, half);
    }
    ctx.restore();

    // Decorative border ring
    if (ringStyle !== 'none') {
      const grad = ctx.createLinearGradient(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      if (ringStyle === 'gold') {
        grad.addColorStop(0, '#fef08a');
        grad.addColorStop(0.5, '#d4af37');
        grad.addColorStop(1, '#784f08');
      } else if (ringStyle === 'iron') {
        grad.addColorStop(0, '#e2e8f0');
        grad.addColorStop(0.5, '#64748b');
        grad.addColorStop(1, '#1e293b');
      } else if (ringStyle === 'crimson') {
        grad.addColorStop(0, '#fb7185');
        grad.addColorStop(0.5, '#be123c');
        grad.addColorStop(1, '#4c0519');
      } else if (ringStyle === 'emerald') {
        grad.addColorStop(0, '#6ee7b7');
        grad.addColorStop(0.5, '#059669');
        grad.addColorStop(1, '#064e3b');
      } else {
        grad.addColorStop(0, '#64748b');
        grad.addColorStop(0.5, '#1e293b');
        grad.addColorStop(1, '#020617');
      }

      ctx.beginPath();
      ctx.arc(half, half, half - ringWidth / 2 - 4, 0, Math.PI * 2);
      ctx.lineWidth = ringWidth;
      ctx.strokeStyle = grad;
      ctx.stroke();

      // Inner hairline highlight
      ctx.beginPath();
      ctx.arc(half, half, half - ringWidth - 4, 0, Math.PI * 2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = ringStyle === 'gold' ? 'rgba(255,248,220,0.65)' : 'rgba(255,255,255,0.35)';
      ctx.stroke();
    }
  };

  useEffect(() => {
    if (open) drawCanvas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, hasImage, zoom, offset, ringStyle]);

  const loadFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        imgRef.current = img;
        setHasImage(true);
        setZoom(1);
        setOffset({ x: 0, y: 0 });
        if (!name.trim()) {
          setName(file.name.replace(/\.[^.]+$/, ''));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasImage) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(name.trim() || 'token').toLowerCase().replace(/\s+/g, '-')}.png`;
      a.click();
      URL.revokeObjectURL(url);
    }, 'image/png');
  };

  const handleSave = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasImage) {
      showToast('Envie uma imagem antes de salvar.', 'error');
      return;
    }
    const cleanName = name.trim() || 'Token Personalizado';
    setSaving(true);
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('Falha ao gerar PNG');

      const file = new File([blob], `${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'token'}.png`, {
        type: 'image/png',
      });
      const formData = new FormData();
      formData.append('type', AssetType.TOKEN);
      formData.append('scope', AssetScope.USER);
      formData.append('name', cleanName);
      if (tags.trim()) formData.append('tags', tags.trim());
      formData.append('file', file);

      await api.uploadAsset(formData);
      showToast('Token salvo na sua Biblioteca!', 'success');
      onSaved();
      onClose();
    } catch (err) {
      showToast(apiErrorMessage(err) || 'Erro ao salvar o token.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Criador de Tokens"
      icon={Sparkles}
      size="md"
      closeDisabled={saving}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={handleDownload} disabled={!hasImage || saving} icon={Download}>
            Baixar PNG
          </Button>
          <Button type="button" onClick={handleSave} disabled={!hasImage} loading={saving} icon={Save}>
            {saving ? 'Salvando...' : 'Salvar na Biblioteca'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-5 items-center sm:items-start">
          {/* Interactive Preview Canvas */}
          <div className="flex flex-col items-center gap-2 shrink-0">
            <canvas
              ref={canvasRef}
              width={CANVAS_SIZE}
              height={CANVAS_SIZE}
              onPointerDown={(e) => {
                if (!hasImage) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                dragRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
              }}
              onPointerMove={(e) => {
                if (!dragRef.current) return;
                const scale = CANVAS_SIZE / 240;
                setOffset({
                  x: dragRef.current.ox + (e.clientX - dragRef.current.x) * scale,
                  y: dragRef.current.oy + (e.clientY - dragRef.current.y) * scale,
                });
              }}
              onPointerUp={() => { dragRef.current = null; }}
              className="w-[240px] h-[240px] rounded-full cursor-grab active:cursor-grabbing touch-none border border-brand/25 bg-[repeating-conic-gradient(#1f2937_0%_25%,#111827_0%_50%)] bg-[length:24px_24px]"
            />
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) loadFile(file);
                }}
              />
              <Button
                type="button"
                variant="secondary"
                icon={Upload}
                onClick={() => fileInputRef.current?.click()}
                className="h-8 px-3 text-xs"
              >
                {hasImage ? 'Trocar Imagem' : 'Escolher Imagem'}
              </Button>
              {hasImage && (
                <button
                  type="button"
                  onClick={() => { setZoom(1); setOffset({ x: 0, y: 0 }); }}
                  title="Centralizar imagem"
                  className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-ink-muted/30 hover:bg-surface text-ink-secondary"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Controls */}
          <div className="flex-1 w-full space-y-3.5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1">
                Nome do Token
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Lyra, Goblin Arqueiro..."
                className="w-full h-9 px-3 rounded-lg border border-ink-muted/30 bg-paper text-sm text-ink focus:outline-hidden focus:ring-2 focus:ring-brand"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1">
                Zoom ({zoom.toFixed(1)}×)
              </label>
              <input
                type="range"
                min={0.5}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                disabled={!hasImage}
                className="w-full accent-brand"
              />
              <p className="text-[11px] text-ink-muted mt-0.5">Arraste a imagem no círculo para enquadrar.</p>
            </div>

            <div>
              <span className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5">
                Estilo da Borda
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {RING_STYLES.map((style) => (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => setRingStyle(style.id)}
                    className={`flex items-center gap-1.5 px-2 h-8 rounded-lg border text-xs font-medium transition-colors ${
                      ringStyle === style.id
                        ? 'border-brand bg-brand/15 text-brand-ink'
                        : 'border-ink-muted/25 bg-surface/60 text-ink-secondary hover:text-ink'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-white/40 shrink-0"
                      style={{ background: style.swatch }}
                    />
                    <span className="truncate">{style.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1">
                Tags (separadas por vírgula)
              </label>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="token, personagem, herói"
                className="w-full h-9 px-3 rounded-lg border border-ink-muted/30 bg-paper text-sm text-ink focus:outline-hidden focus:ring-2 focus:ring-brand"
              />
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
