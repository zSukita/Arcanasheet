/**
 * Shown in an editor whose browser was signed out while it held unsaved
 * changes. The page has stayed where it is; signing in again in another tab
 * shares the session with this one, so Save then works.
 */
export default function SignedOutNotice() {
  return (
    <div role="alert" className="mb-4 bg-danger/10 border border-danger/30 rounded-lg p-4">
      <p className="text-sm text-danger-ink font-medium">Sua sessão foi encerrada.</p>
      <p className="text-sm text-ink mt-1">
        Suas alterações continuam aqui, mas não podem ser salvas até você entrar novamente.{' '}
        <a href="/auth/login" target="_blank" rel="noopener noreferrer" className="font-medium underline">
          Entrar em uma nova aba
        </a>
        , depois volte aqui e clique em Salvar.
      </p>
    </div>
  );
}
