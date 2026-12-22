// ============================================
// ApiKeyReveal — the one time a new key is shown
//
// The server keeps only the key's hash, so this is the person's only chance
// to copy it. Escape and the close button do nothing here; Done is the way
// out, so a stray key press cannot throw the key away.
// ============================================

import { useState } from 'react';
import { AlertTriangle, CheckCircle, Copy, KeyRound } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import { copyText } from '@/utils/clipboard';

interface ApiKeyRevealProps {
  /** The key itself, or null when there is nothing to show. */
  secret: string | null;
  name: string;
  /** Whether this replaced an earlier secret, which has stopped working. */
  replaced?: boolean;
  onDone: () => void;
}

export default function ApiKeyReveal({ secret, name, replaced = false, onDone }: ApiKeyRevealProps) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');

  const copy = async () => {
    if (!secret) return;
    const copied = await copyText(secret);
    setCopyState(copied ? 'copied' : 'failed');
    if (copied) setTimeout(() => setCopyState('idle'), 2000);
  };

  const done = () => {
    setCopyState('idle');
    onDone();
  };

  return (
    <Modal
      open={secret !== null}
      onClose={() => undefined}
      closeDisabled
      title={replaced ? 'Sua nova chave' : 'Sua chave de API'}
      icon={KeyRound}
      footer={
        <Button onClick={done} data-autofocus>
          Concluído
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-2 p-3 rounded-lg bg-warm-amber/10 border border-warm-amber/30">
          <AlertTriangle className="w-4 h-4 text-accent-ink shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-xs text-stone-gray font-medium">
            Copie agora. Esta é a única vez que o Arcanasheet exibirá a chave
            {replaced ? ', e a chave anterior deixou de funcionar.' : '.'}
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <p className="text-xs font-semibold text-stone-gray uppercase tracking-wide">{name}</p>
            <button
              type="button"
              onClick={copy}
              className="touch-target flex items-center justify-center gap-1 text-xs text-brand-ink hover:text-brand-ink/80"
            >
              {copyState === 'copied' ? <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
              {copyState === 'copied' ? 'Copiada!' : 'Copiar'}
            </button>
          </div>
          <input
            readOnly
            value={secret ?? ''}
            aria-label="Chave de API"
            onFocus={(e) => e.currentTarget.select()}
            className="input-cozy w-full font-mono text-xs"
          />
          {copyState === 'failed' && (
            <p role="status" className="mt-1.5 text-xs text-danger-ink">
              Falha ao copiar. Selecione a chave e copie manualmente.
            </p>
          )}
        </div>

        <p className="text-xs text-warm-gray">
          Envie-a em cada requisição no cabeçalho <code className="font-mono text-brand-ink">X-API-Key</code>. Mantenha-a
          em segredo: qualquer pessoa com ela poderá fazer tudo o que suas permissões permitirem, em seu nome.
        </p>
      </div>
    </Modal>
  );
}
