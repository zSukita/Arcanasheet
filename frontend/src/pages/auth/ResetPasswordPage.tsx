// ============================================
// Reset Password Page
// Allows users to set a new password via a valid reset token
// Accessed via /reset-password?token=<uuid>
//
// Also serves invitations at /accept-invite?token=<uuid> (`invite` prop). Same
// token, same endpoint — an invited account has no password yet, so "set one"
// and "reset yours" are the same operation with different wording.
// ============================================

import { useState, FormEvent, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router';
import { KeyRound, ArrowLeft, CheckCircle, AlertCircle } from 'lucide-react';
import authService from '@/services/auth.service';
import Button from '@/components/ui/Button';
import { PASSWORD_REQUIREMENTS } from '@/utils/validation';

interface ResetPasswordPageProps {
  /** Render invitation copy instead of password-reset copy (route: /accept-invite) */
  invite?: boolean;
}

export default function ResetPasswordPage({ invite = false }: ResetPasswordPageProps) {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ password?: string; confirm?: string }>({});

  useEffect(() => {
    if (!token) {
      setError(
        invite
          ? 'Este link de convite é inválido. Peça ao seu administrador para enviar um novo.'
          : 'Este link de redefinição de senha é inválido. Solicite um novo.'
      );
    }
  }, [token, invite]);

  const requirementsMet = PASSWORD_REQUIREMENTS.map((r) => r.test(password));
  const allRequirementsMet = requirementsMet.every(Boolean);

  const validate = (): boolean => {
    const errors: typeof fieldErrors = {};
    if (!password) {
      errors.password = 'A senha é obrigatória';
    } else if (!allRequirementsMet) {
      errors.password = 'A senha não atende aos requisitos';
    }
    if (!confirmPassword) {
      errors.confirm = 'Confirme sua senha';
    } else if (password !== confirmPassword) {
      errors.confirm = 'As senhas não coincidem';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (!validate()) return;

    setError('');
    setLoading(true);
    try {
      await authService.resetPassword(token, password);
      setSuccess(true);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setError(
        msg ||
          (invite
            ? 'Falha ao definir sua senha. Este convite pode ter expirado.'
            : 'Falha ao redefinir a senha. Este link pode ter expirado.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-page flex items-center justify-center bg-linear-to-br/srgb from-soft-cream via-parchment to-warm-amber/20 px-4">
      <main id="main-content" className="glass-panel max-w-md w-full p-8 space-y-6">

        {success ? (
          /* Success state */
          <div className="text-center space-y-4">
            <CheckCircle className="w-14 h-14 text-brand-ink mx-auto" aria-hidden="true" />
            <h1 className="text-2xl font-bold text-brand-ink font-heading">
              {invite ? 'Tudo pronto!' : 'Senha atualizada!'}
            </h1>
            <p className="text-sm text-warm-gray">
              {invite
                ? 'Sua conta está pronta. Entre com a senha que você acabou de escolher.'
                : 'Sua senha foi redefinida com sucesso. Agora você pode entrar com sua nova senha.'}
            </p>
            <Link to="/auth/login" className="btn-primary inline-block px-6 py-2">
              Entrar
            </Link>
          </div>
        ) : !token ? (
          /* Invalid / missing token */
          <div className="text-center space-y-4">
            <AlertCircle className="w-14 h-14 text-danger-ink mx-auto" aria-hidden="true" />
            <h1 className="text-2xl font-bold text-brand-ink font-heading">Link inválido</h1>
            <p className="text-sm text-warm-gray">{error}</p>
            {!invite && (
              <Link
                to="/auth/forgot-password"
                className="inline-flex items-center gap-1.5 text-sm text-brand-ink hover:text-brand-ink/80 font-medium transition-colors"
              >
                Solicitar novo link de redefinição
              </Link>
            )}
          </div>
        ) : (
          /* Form state */
          <>
            <div className="text-center">
              <div className="flex justify-center mb-3">
                <KeyRound className="w-10 h-10 text-brand-ink/70" aria-hidden="true" />
              </div>
              <h1 className="text-2xl font-bold text-brand-ink font-heading">
                {invite ? 'Boas-vindas ao Arcanasheet' : 'Definir nova senha'}
              </h1>
              <p className="mt-2 text-sm text-warm-gray">
                {invite
                  ? 'Escolha uma senha para concluir a configuração da sua conta.'
                  : 'Escolha uma senha forte para sua conta.'}
              </p>
            </div>

            {error && (
              <div role="alert" className="flex items-start gap-2 bg-danger/10 border border-danger/30 rounded-lg p-3">
                <AlertCircle className="w-4 h-4 text-danger-ink mt-0.5 shrink-0" />
                <p className="text-sm text-danger-ink">{error}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {/* New password */}
              <div>
                <label htmlFor="password" className="block text-sm font-medium text-brand-ink mb-1">
                  Nova senha
                </label>
                <input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  autoFocus
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, password: undefined }));
                  }}
                  className={`input-cozy w-full ${fieldErrors.password ? 'border-danger/60 focus:ring-danger' : ''}`}
                  disabled={loading}
                  aria-required="true"
                  aria-invalid={!!fieldErrors.password}
                  aria-describedby="password-requirements"
                />
                {fieldErrors.password && (
                  <p role="alert" className="mt-1 text-xs text-danger-ink">{fieldErrors.password}</p>
                )}
              </div>

              {/* Password requirements checklist */}
              {password.length > 0 && (
                <ul id="password-requirements" className="space-y-1" aria-label="Requisitos de senha">
                  {PASSWORD_REQUIREMENTS.map((req, i) => (
                    <li key={i} className={`flex items-center gap-2 text-xs ${requirementsMet[i] ? 'text-brand-ink' : 'text-warm-gray'}`}>
                      <span aria-hidden="true">{requirementsMet[i] ? '✓' : '○'}</span>
                      {req.label}
                    </li>
                  ))}
                </ul>
              )}

              {/* Confirm password */}
              <div>
                <label htmlFor="confirm-password" className="block text-sm font-medium text-brand-ink mb-1">
                  Confirmar nova senha
                </label>
                <input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, confirm: undefined }));
                  }}
                  className={`input-cozy w-full ${fieldErrors.confirm ? 'border-danger/60 focus:ring-danger' : ''}`}
                  disabled={loading}
                  aria-required="true"
                  aria-invalid={!!fieldErrors.confirm}
                  aria-describedby={fieldErrors.confirm ? 'confirm-error' : undefined}
                />
                {fieldErrors.confirm && (
                  <p id="confirm-error" role="alert" className="mt-1 text-xs text-danger-ink">{fieldErrors.confirm}</p>
                )}
              </div>

              <Button
                type="submit"
                disabled={loading || !allRequirementsMet || password !== confirmPassword}
                className="w-full"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Atualizando...
                  </span>
                ) : (
                  invite ? 'Criar minha conta' : 'Definir nova senha'
                )}
              </Button>
            </form>

            <div className="text-center">
              <Link
                to="/auth/login"
                className="inline-flex items-center gap-1.5 text-sm text-brand-ink hover:text-brand-ink/80 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                Voltar para Entrar
              </Link>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
