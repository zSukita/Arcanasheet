import { useEffect, useState } from 'react';
import { useWebSocket } from '@/contexts/WebSocketContext';
import { useToast } from '@/contexts/ToastContext';
import DocumentReader from './DocumentReader';

interface PresentedHandout {
  documentId: string;
  name: string;
  filename: string;
}

/**
 * Listens for GM-triggered `handout.presented` events and opens the shared
 * sandboxed DocumentReader immediately for every connected player.
 */
export default function HandoutPresentOverlay() {
  const { socket } = useWebSocket();
  const { showToast } = useToast();
  const [handout, setHandout] = useState<PresentedHandout | null>(null);

  useEffect(() => {
    if (!socket) return;
    const handlePresented = (data: { documentId: string; name: string; filename: string }) => {
      if (!data?.documentId) return;
      setHandout({ documentId: data.documentId, name: data.name, filename: data.filename });
      showToast(`Pista revelada pelo Mestre: ${data.name}`, 'info');
    };
    socket.onHandoutPresented(handlePresented);
    return () => {
      socket.off('handout.presented', handlePresented);
    };
  }, [socket, showToast]);

  return (
    <DocumentReader
      isOpen={handout !== null}
      onClose={() => setHandout(null)}
      documentId={handout?.documentId ?? null}
      name={handout?.name ?? ''}
      filename={handout?.filename ?? ''}
    />
  );
}
