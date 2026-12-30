// ============================================
// Login Page
// Handles user authentication with email/password
// Supports MFA flow and "Remember Me" functionality
// ============================================

import { useState, useEffect, FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { ArrowLeft, Eye, EyeOff, Loader2, ShieldCheck, Dices, Map as MapIcon } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { isValidEmail } from '@/utils/validation';
import { api } from '@/services/api';
import { AboutButton } from '@/components/common/AboutDialog';
import { apiErrorMessage, apiErrorStatus, apiErrorText } from '@/utils/errors';
import { readSignInNotice, forgetSignInNotice } from '@/services/signInNotice';
import { openidErrorFrom } from '@/services/openidErrors';
import { loadPage } from '@/services/pageLoad';
import { hasSignedOut } from '@/services/signedOut';
import type { SignInOptions } from '@/types';
import { AFTER_SIGN_IN, keepingReturnPath, returnPathFrom } from '@/utils/returnTo';

export default function LoginPage() {
  const { login, authenticated, loading: checkingSignIn, mfaPending } = useAuth();
  const { mascotUrl } = useTheme();
  // The page that sent the visitor here, to go back to once signed in.
  const { search } = useLocation();

  // Form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  // UI state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(() => openidErrorFrom(search));
  // Why this page was opened, when the server said, such as a sign-in that
  // reached its 30-day limit. Shown once: read as the page first renders,
  // and forgotten after.
  const [notice] = useState<string | null>(readSignInNotice);
  useEffect(() => {
    forgetSignInNotice();
  }, []);
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});

  // Registration availability — fetched once on mount
  const [registrationAllowed, setRegistrationAllowed] = useState(false);
  useEffect(() => {
    api.getRegistrationStatus()
      .then((data) => setRegistrationAllowed(data.allowRegistration))
      .catch(() => setRegistrationAllowed(false));
  }, []);

  // What this instance offers besides a password
  const [options, setOptions] = useState<SignInOptions>({ passwordSignIn: true, openid: null });
  const [discordEnabled, setDiscordEnabled] = useState(false);
  useEffect(() => {
    api.getSignInOptions().then(setOptions).catch(() => undefined);
    api.getDiscordAuthStatus().then((d) => setDiscordEnabled(Boolean(d.enabled))).catch(() => undefined);
  }, []);
  const nextTarget = returnPathFrom(search) ?? AFTER_SIGN_IN;
  const providerUrl = `/api/auth/openid/login?next=${encodeURIComponent(nextTarget)}`;
  const discordUrl = `/api/auth/discord/login?next=${encodeURIComponent(nextTarget)}`;

  const discordError = (() => {
    const code = new URLSearchParams(search).get('discord_error');
    if (!code) return null;
    const messages: Record<string, string> = {
      invalid_state: 'A sessão de login com Discord expirou. Tente novamente.',
      no_email: 'Sua conta do Discord precisa ter um e-mail verificado.',
      pending_approval: 'Sua conta ainda aguarda aprovação de um administrador.',
      not_configured: 'Login com Discord não está configurado neste servidor.',
      failed: 'Não foi possível concluir o login com Discord. Tente novamente.',
    };
    return messages[code] ?? messages.failed;
  })();

  // Straight to the provider, unless the page opened with something to read,
  // someone has signed out in this browser and nobody has signed in since,
  // or the address says not to.
  const [staysHere] = useState(
    () => error !== null || notice !== null || hasSignedOut() || new URLSearchParams(search).get('autoLaunch') === '0'
  );
  const launches = options.openid?.autoLaunch === true && !staysHere && !checkingSignIn && !authenticated && !mfaPending;
  useEffect(() => {
    if (launches) loadPage(providerUrl);
  }, [launches, providerUrl]);

  // Redirect if already authenticated (use <Navigate> not navigate() to avoid render-phase state update)
  if (authenticated) {
    return <Navigate to={returnPathFrom(search) ?? AFTER_SIGN_IN} replace />;
  }

  // Redirect to MFA verification if MFA is pending
  if (mfaPending) {
    return <Navigate to={keepingReturnPath('/auth/mfa-verify', search)} replace />;
  }

  /**
   * Validate form fields
   * Returns true if valid, false otherwise
   */
  const validateForm = (): boolean => {
    const errors: { email?: string; password?: string } = {};

    // Validate email
    if (!email) {
      errors.email = 'O e-mail é obrigatório';
    } else if (!isValidEmail(email)) {
      errors.email = 'Digite um endereço de e-mail válido';
    }

    // Validate password
    if (!password) {
      errors.password = 'A senha é obrigatória';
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
      await login(email, password, rememberMe);

      // If MFA is not required, user is logged in and will be redirected by auth check above
      // If MFA is required, mfaPending will be true and user will be redirected to MFA page
    } catch (err) {
      // The reply's sentence (`message`) is for the person; its `error` is a
      // short label, shown only when there is no sentence.
      const serverError = apiErrorMessage(err) || apiErrorText(err);
      if (apiErrorStatus(err) === 429) {
        // The limiter's answer says what happened and when to come back.
        setError(apiErrorMessage(err) || 'Muitas tentativas de login. Tente novamente mais tarde.');
      } else if (serverError) {
        setError(serverError);
      } else if (apiErrorStatus(err) === 401) {
        setError('E-mail ou senha inválidos');
      } else {
        setError('Ocorreu um erro ao entrar. Tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-page relative overflow-x-hidden flex flex-col justify-center px-4 py-8 sm:px-8 bg-linear-to-br/srgb from-soft-cream via-parchment to-warm-amber/20 text-ink">
      <div className="w-full max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left column — Brand showcase (desktop) */}
        <aside className="hidden lg:flex lg:col-span-6 flex-col items-start pr-4 space-y-6">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm text-ink-secondary hover:text-brand-ink transition-colors min-h-[44px]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Voltar ao início</span>
          </Link>

          <div className="flex items-center gap-4">
            <img
              src={mascotUrl}
              alt="Arcanasheet"
              width={72}
              height={72}
              className="w-18 h-18 object-contain"
            />
            <div>
              <p className="text-3xl font-bold tracking-wide text-brand-ink font-heading">
                Arcanasheet
              </p>
              <p className="text-sm text-accent-ink font-medium">Mesa Virtual de RPG</p>
            </div>
          </div>

          <p className="text-base leading-relaxed text-ink-secondary max-w-md">
            Reúna seu grupo em campanhas imersivas com mapas interativos, fichas de personagem,
            trilhas sonoras sincronizadas e rolagens de dados em tempo real.
          </p>

          <ul className="space-y-3 text-sm text-ink-secondary">
            <li className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-lg bg-accent/20 border border-accent/40 flex items-center justify-center text-accent-ink shrink-0">
                <MapIcon className="w-4 h-4" aria-hidden="true" />
              </span>
              <span>Iluminação dinâmica, névoa de guerra e mapas prontos</span>
            </li>
            <li className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-lg bg-accent/20 border border-accent/40 flex items-center justify-center text-accent-ink shrink-0">
                <Dices className="w-4 h-4" aria-hidden="true" />
              </span>
              <span>5E (SRD 5.1), Tormenta20, Fantasia d20, Horror d100 e Livre</span>
            </li>
            <li className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-lg bg-accent/20 border border-accent/40 flex items-center justify-center text-accent-ink shrink-0">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              </span>
              <span>Servidor próprio com dados salvos e backups automáticos</span>
            </li>
          </ul>
        </aside>

        {/* Right column — Theme-aware Login Card */}
        <main
          id="main-content"
          className="lg:col-span-6 w-full max-w-md mx-auto rounded-2xl p-7 sm:p-9 space-y-6 bg-paper/95 border border-ink-muted/25 shadow-xl relative overflow-hidden"
        >
          {/* Mobile back link */}
          <div className="flex items-center justify-between lg:hidden">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-[13px] text-ink-secondary hover:text-brand-ink min-h-[44px]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Início</span>
            </Link>
          </div>

          {/* Header */}
          <div className="text-center space-y-2">
            <div className="flex justify-center lg:hidden mb-3">
              <img
                src={mascotUrl}
                alt="Arcanasheet"
                width={64}
                height={64}
                className="w-16 h-16 object-contain"
              />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-brand-ink font-heading">
              Bem-vindo de volta
            </h1>
            <p className="text-sm text-ink-secondary">
              Entre na sua conta do Arcanasheet
            </p>
          </div>

          {/* Why the sign-in page was opened */}
          {notice && !error && (
            <div role="status" className="bg-info/10 border border-info/30 rounded-xl p-3.5">
              <p className="text-sm text-info-ink">{notice}</p>
            </div>
          )}

          {/* Error Alert */}
          {error && (
            <div role="alert" className="alert-danger rounded-xl p-3.5">
              <p className="text-sm font-medium">{error}</p>
            </div>
          )}

          {/* Login Form */}
          {options.passwordSignIn && (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Email Input */}
              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-ink mb-1.5"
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
                  className={`input-cozy min-h-[46px] rounded-xl text-base sm:text-sm ${
                    fieldErrors.email
                      ? 'border-danger focus:ring-danger'
                      : ''
                  }`}
                  placeholder="seu@email.com"
                  disabled={loading}
                  aria-required="true"
                  aria-invalid={!!fieldErrors.email}
                  aria-describedby={fieldErrors.email ? 'email-error' : undefined}
                />
                {fieldErrors.email && (
                  <p id="email-error" role="alert" className="mt-1.5 text-[13px] text-danger-ink">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              {/* Password Input with Show/Hide toggle */}
              <div>
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-ink mb-1.5"
                >
                  Senha
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, password: undefined }));
                    }}
                    className={`input-cozy min-h-[46px] pr-12 rounded-xl text-base sm:text-sm ${
                      fieldErrors.password
                        ? 'border-danger focus:ring-danger'
                        : ''
                    }`}
                    placeholder="Digite sua senha"
                    disabled={loading}
                    aria-required="true"
                    aria-invalid={!!fieldErrors.password}
                    aria-describedby={fieldErrors.password ? 'password-error' : undefined}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-lg text-ink-secondary hover:text-brand-ink transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p id="password-error" role="alert" className="mt-1.5 text-[13px] text-danger-ink">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              {/* Remember Me & Forgot Password */}
              <div className="flex items-center justify-between pt-1">
                <label
                  htmlFor="remember-me"
                  className="inline-flex items-center gap-2 text-sm text-ink-secondary cursor-pointer select-none min-h-[44px]"
                >
                  <input
                    id="remember-me"
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded-sm border-ink-muted/40 accent-brand focus:ring-brand"
                    disabled={loading}
                  />
                  <span>Lembrar de mim</span>
                </label>

                <Link
                  to="/auth/forgot-password"
                  className="text-sm text-brand-ink hover:underline transition-colors min-h-[44px] inline-flex items-center"
                >
                  Esqueceu a senha?
                </Link>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full min-h-[48px] px-5 py-3 rounded-xl font-semibold text-base disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                    <span>Entrando...</span>
                  </>
                ) : (
                  'Entrar na Mesa'
                )}
              </button>
            </form>
          )}

          {options.openid && (
            <a
              href={providerUrl}
              className="btn-secondary w-full min-h-[46px] flex items-center justify-center px-4 py-2.5 font-medium rounded-xl"
            >
              {options.openid.buttonText || 'Entrar com seu provedor'}
            </a>
          )}

          {discordError && (
            <div role="alert" className="p-3 rounded-lg bg-danger/10 border border-danger/30 text-sm text-danger-ink">
              {discordError}
            </div>
          )}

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

          {/* Register Link — only shown when public registration is enabled */}
          {registrationAllowed && (
            <div className="text-center pt-1">
              <p className="text-sm text-ink-secondary">
                Não tem uma conta?{' '}
                <Link
                  to="/auth/register"
                  className="text-brand-ink hover:underline font-medium transition-colors"
                >
                  Criar conta
                </Link>
              </p>
            </div>
          )}

          <div className="flex justify-center pt-2 border-t border-ink-muted/20">
            <AboutButton />
          </div>
        </main>
      </div>
    </div>
  );
}
