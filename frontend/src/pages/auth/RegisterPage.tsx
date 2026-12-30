// ============================================
// Register Page
// Handles new user registration
// Includes password strength validation and confirmation
// ============================================

import { useEffect, useState, FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { AFTER_SIGN_IN, returnPathFrom } from '@/utils/returnTo';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/services/api';
import {
  isValidEmail,
  isStrongPassword,
  getPasswordStrength,
} from '@/utils/validation';
import Button from '@/components/ui/Button';
import PasswordStrengthIndicator from '@/components/PasswordStrengthIndicator';
import { apiErrorMessage, apiErrorStatus, apiErrorText } from '@/utils/errors';
import { DISPLAY_NAME_MIN_LENGTH, DISPLAY_NAME_MAX_LENGTH } from '@/constants/accountLimits';

export default function RegisterPage() {
  const { register, authenticated } = useAuth();
  const { search } = useLocation();

  // Form state
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // UI state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingApproval, setPendingApproval] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    displayName?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
  }>({});

  // Whether this server takes registrations: not when they are turned off,
  // or when nobody signs in with a password. The form shows until the
  // server has said, and stays if the request fails. The server answers
  // closed when it cannot read its own settings, and refuses a registration
  // sent while closed whatever this page shows.
  const [closed, setClosed] = useState(false);
  const [discordEnabled, setDiscordEnabled] = useState(false);
  useEffect(() => {
    let cancelled = false;
    api.getRegistrationStatus()
      .then((data) => { if (!cancelled) setClosed(!data.allowRegistration); })
      .catch(() => undefined);
    api.getDiscordAuthStatus()
      .then((data) => { if (!cancelled) setDiscordEnabled(Boolean(data.enabled)); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const discordUrl = `/api/auth/discord/login?next=${encodeURIComponent(returnPathFrom(search) ?? AFTER_SIGN_IN)}`;

  // Password strength
  const passwordStrength = password ? getPasswordStrength(password) : null;

  // Redirect if already authenticated. <Navigate>, since a navigate()
  // during the first render is ignored and left a blank page.
  if (authenticated) {
    return <Navigate to={returnPathFrom(search) ?? AFTER_SIGN_IN} replace />;
  }

  /**
   * Validate form fields
   * Returns true if valid, false otherwise
   */
  const validateForm = (): boolean => {
    const errors: {
      displayName?: string;
      email?: string;
      password?: string;
      confirmPassword?: string;
    } = {};

    // Validate display name
    if (displayName.trim().length < DISPLAY_NAME_MIN_LENGTH) {
      errors.displayName = 'O nome de exibição é obrigatório';
    } else if (displayName.trim().length > DISPLAY_NAME_MAX_LENGTH) {
      errors.displayName = `O nome de exibição deve ter no máximo ${DISPLAY_NAME_MAX_LENGTH} caracteres`;
    }

    // Validate email
    if (!email) {
      errors.email = 'O e-mail é obrigatório';
    } else if (!isValidEmail(email)) {
      errors.email = 'Digite um endereço de e-mail válido';
    }

    // Validate password
    if (!password) {
      errors.password = 'A senha é obrigatória';
    } else if (!isStrongPassword(password)) {
      errors.password =
        'A senha deve ter pelo menos 12 caracteres, incluindo maiúscula, minúscula, número e caractere especial';
    }

    // Validate confirm password
    if (!confirmPassword) {
      errors.confirmPassword = 'Confirme sua senha';
    } else if (password !== confirmPassword) {
      errors.confirmPassword = 'As senhas não coincidem';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  /**
   * Handle form submission
   */
  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    // Validate form
    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);
      const result = await register(email, password, displayName);

      if (result.pendingApproval) {
        // Account submitted — waiting for admin approval
        setPendingApproval(true);
        return;
      }
      // On success, user is logged in and will be redirected by auth check above
    } catch (err) {
      // The reply's sentence (`message`) says why, such as an email already
      // registered; its `error` is a short label, shown only without one.
      const serverError = apiErrorMessage(err) || apiErrorText(err);
      if (apiErrorStatus(err) === 403) {
        setError(apiErrorMessage(err) || 'O cadastro está desativado no momento.');
      } else if (apiErrorStatus(err) === 429) {
        setError(apiErrorMessage(err) || 'Muitas tentativas de cadastro. Tente novamente mais tarde.');
      } else if (serverError) {
        setError(serverError);
      } else if (apiErrorStatus(err) === 409) {
        setError('Já existe uma conta com este e-mail');
      } else {
        setError('Ocorreu um erro durante o cadastro. Tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  };

  if (pendingApproval) {
    return (
      <div className="min-h-page flex items-center justify-center bg-linear-to-br/srgb from-soft-cream via-parchment to-warm-amber/20 px-4">
        <div className="glass-panel max-w-md w-full p-8 space-y-4 text-center">
          <div className="w-16 h-16 rounded-full bg-warning/10 flex items-center justify-center mx-auto">
            <span className="text-3xl">&#9203;</span>
          </div>
          <h1 className="text-2xl font-bold text-brand-ink font-heading">Cadastro enviado</h1>
          <p className="text-warm-gray text-sm">
            Sua conta foi criada e está <strong>aguardando aprovação do administrador</strong>. Você poderá entrar assim que um administrador aprovar sua conta.
          </p>
          <Link to="/auth/login" className="btn-primary inline-block">
            Voltar para Entrar
          </Link>
        </div>
      </div>
    );
  }

  if (closed) {
    return (
      <div className="min-h-page flex items-center justify-center bg-linear-to-br/srgb from-soft-cream via-parchment to-warm-amber/20 px-4">
        <main id="main-content" className="glass-panel max-w-md w-full p-8 space-y-4 text-center">
          <h1 className="text-2xl font-bold text-brand-ink font-heading">Cadastros fechados</h1>
          <p className="text-warm-gray text-sm">Este servidor não está aceitando novas contas por aqui. Solicite uma ao administrador.</p>
          <Link to="/auth/login" className="btn-primary inline-block">
            Voltar para Entrar
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-page flex items-center justify-center bg-linear-to-br/srgb from-soft-cream via-parchment to-warm-amber/20 px-4">
      <div className="glass-panel max-w-md w-full p-8 space-y-6">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-3xl font-bold text-brand-ink font-heading">
            Criar conta
          </h1>
          <p className="mt-2 text-sm text-warm-gray">
            Junte-se ao Arcanasheet e comece sua aventura
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div role="alert" className="bg-spirit-red/10 border border-spirit-red/30 rounded-lg p-4">
            <p className="text-sm text-danger-ink font-medium">{error}</p>
          </div>
        )}

        {/* Register Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Display Name Input */}
          <div>
            <label
              htmlFor="displayName"
              className="block text-sm font-medium text-brand-ink mb-1"
            >
              Nome de exibição
            </label>
            <input
              id="displayName"
              type="text"
              autoComplete="name"
              value={displayName}
              onChange={(e) => {
                setDisplayName(e.target.value);
                setFieldErrors((prev) => ({ ...prev, displayName: undefined }));
              }}
              className={`input-cozy w-full ${
                fieldErrors.displayName
                  ? 'border-spirit-red focus:ring-spirit-red'
                  : ''
              }`}
              placeholder="Seu nome"
              disabled={loading}
              maxLength={DISPLAY_NAME_MAX_LENGTH}
              aria-required="true"
              aria-invalid={!!fieldErrors.displayName}
              aria-describedby={fieldErrors.displayName ? 'displayName-error' : undefined}
            />
            {fieldErrors.displayName && (
              <p id="displayName-error" role="alert" className="mt-1 text-xs text-danger-ink">
                {fieldErrors.displayName}
              </p>
            )}
          </div>

          {/* Email Input */}
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-brand-ink mb-1"
            >
              E-mail
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setFieldErrors((prev) => ({ ...prev, email: undefined }));
              }}
              className={`input-cozy w-full ${
                fieldErrors.email ? 'border-spirit-red focus:ring-spirit-red' : ''
              }`}
              placeholder="seu@email.com"
              disabled={loading}
              aria-required="true"
              aria-invalid={!!fieldErrors.email}
              aria-describedby={fieldErrors.email ? 'reg-email-error' : undefined}
            />
            {fieldErrors.email && (
              <p id="reg-email-error" role="alert" className="mt-1 text-xs text-danger-ink">{fieldErrors.email}</p>
            )}
          </div>

          {/* Password Input */}
          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-brand-ink mb-1"
            >
              Senha
            </label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setFieldErrors((prev) => ({ ...prev, password: undefined }));
              }}
              className={`input-cozy w-full ${
                fieldErrors.password
                  ? 'border-spirit-red focus:ring-spirit-red'
                  : ''
              }`}
              placeholder="Pelo menos 12 caracteres"
              disabled={loading}
              aria-required="true"
              aria-invalid={!!fieldErrors.password}
              aria-describedby={[
                fieldErrors.password ? 'reg-password-error' : '',
                password ? 'password-strength' : '',
              ].filter(Boolean).join(' ') || undefined}
            />
            {fieldErrors.password && (
              <p id="reg-password-error" role="alert" className="mt-1 text-xs text-danger-ink">
                {fieldErrors.password}
              </p>
            )}

            <PasswordStrengthIndicator id="password-strength" aria-live="polite" password={password} strength={passwordStrength} />
          </div>

          {/* Confirm Password Input */}
          <div>
            <label
              htmlFor="confirmPassword"
              className="block text-sm font-medium text-brand-ink mb-1"
            >
              Confirmar senha
            </label>
            <input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setFieldErrors((prev) => ({
                  ...prev,
                  confirmPassword: undefined,
                }));
              }}
              className={`input-cozy w-full ${
                fieldErrors.confirmPassword
                  ? 'border-spirit-red focus:ring-spirit-red'
                  : ''
              }`}
              placeholder="Digite sua senha novamente"
              disabled={loading}
            />
            {fieldErrors.confirmPassword && (
              <p className="mt-1 text-xs text-danger-ink">
                {fieldErrors.confirmPassword}
              </p>
            )}
          </div>

          {/* Submit Button */}
          <Button
            type="submit"
            disabled={loading}
            className="w-full"
          >
            {loading ? (
              <span className="flex items-center justify-center">
                <svg
                  className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  ></circle>
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  ></path>
                </svg>
                Criando conta...
              </span>
            ) : (
              'Criar conta'
            )}
          </Button>
        </form>

        {discordEnabled && (
          <a
            href={discordUrl}
            className="w-full min-h-[46px] flex items-center justify-center gap-2.5 px-4 py-2.5 font-semibold rounded-xl text-white bg-[#5865F2] hover:bg-[#4752C4] transition-colors shadow-sm"
          >
            <svg className="w-5 h-5 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028ZM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418Zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418Z" />
            </svg>
            <span>Entrar com Discord</span>
          </a>
        )}

        {/* Login Link */}
        <div className="text-center">
          <p className="text-sm text-warm-gray">
            Já tem uma conta?{' '}
            <Link
              to="/auth/login"
              className="text-brand-ink hover:text-brand-ink/80 font-medium transition-colors"
            >
              Entrar
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
