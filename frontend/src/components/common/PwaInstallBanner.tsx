import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import Button from '@/components/ui/Button';

const DISMISS_KEY = 'arcanasheet-pwa-banner-dismissed';

export default function PwaInstallBanner() {
  const { canInstall, isIosSafari, isInstalled, promptInstall } = usePwaInstall();
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  if (isInstalled || dismissed || (!canInstall && !isIosSafari)) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors in private browsing.
    }
  };

  return (
    <div
      role="region"
      aria-label="Instalar Arcanasheet"
      className="glass-panel px-4 py-3 flex items-center gap-3"
    >
      <div className="p-2.5 rounded-xl bg-brand/15 text-brand-ink shrink-0">
        {canInstall ? (
          <Download className="w-5 h-5" aria-hidden="true" />
        ) : (
          <Share className="w-5 h-5" aria-hidden="true" />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-brand-ink">
          Instale o Arcanasheet no seu dispositivo
        </p>
        <p className="text-[13px] text-ink-secondary">
          {canInstall
            ? 'Acesso rápido em tela cheia direto da sua tela inicial.'
            : 'Toque em Compartilhar e depois em "Adicionar à Tela de Início".'}
        </p>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {canInstall && (
          <Button
            onClick={() => void promptInstall()}
            className="min-h-[44px] px-4 text-[13px] font-semibold whitespace-nowrap tap-feedback"
          >
            Instalar App
          </Button>
        )}
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dispensar aviso de instalação"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-ink-secondary hover:text-ink hover:bg-surface transition-colors tap-feedback"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
