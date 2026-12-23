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
  useEffect(() => {
    api.getSignInOptions().then(setOptions).catch(() => undefined);
  }, []);
  const providerUrl = `/api/auth/openid/login?next=${encodeURIComponent(returnPathFrom(search) ?? AFTER_SIGN_IN)}`;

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
    <div
      className="min-h-page relative overflow-x-hidden flex flex-col justify-center px-4 py-8 sm:px-8 text-[#f3ead8]"
      style={{
        backgroundColor: '#0c1412',
        backgroundImage:
          'radial-gradient(ellipse 65% 55% at 25% 30%, rgba(212, 168, 83, 0.13), transparent 65%), ' +
          'radial-gradient(ellipse 60% 50% at 80% 75%, rgba(45, 106, 79, 0.18), transparent 65%), ' +
          'linear-gradient(rgba(212, 168, 83, 0.035) 1px, transparent 1px), ' +
          'linear-gradient(90deg, rgba(212, 168, 83, 0.035) 1px, transparent 1px)',
        backgroundSize: '100% 100%, 100% 100%, 48px 48px, 48px 48px',
      }}
    >
      <div className="w-full max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left column — Brand showcase (desktop) */}
        <aside className="hidden lg:flex lg:col-span-6 flex-col items-start pr-4 space-y-6">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm text-[#a8b8af] hover:text-[#e3be71] transition-colors min-h-[44px]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Voltar ao início</span>
          </Link>

          <div className="flex items-center gap-4">
            <div className="relative">
              <div
                aria-hidden="true"
                className="absolute -inset-3 rounded-full blur-xl opacity-45 pointer-events-none"
                style={{ background: 'radial-gradient(circle, rgba(212,168,83,0.6) 0%, transparent 70%)' }}
              />
              <img
                src={mascotUrl}
                alt="Arcanasheet"
                width={72}
                height={72}
                className="relative w-18 h-18 object-contain drop-shadow-[0_6px_18px_rgba(0,0,0,0.6)]"
              />
            </div>
            <div>
              <p
                className="text-3xl font-bold tracking-wide text-[#f7efe0]"
                style={{ fontFamily: "'Cinzel', 'Playfair Display', Georgia, serif" }}
              >
                Arcanasheet
              </p>
              <p className="text-sm text-[#d4a853]/90">Mesa Virtual de RPG</p>
            </div>
          </div>

          <p className="text-base leading-relaxed text-[#b9c7bf] max-w-md">
            Reúna seu grupo em campanhas imersivas com mapas interativos, fichas de personagem,
            trilhas sonoras sincronizadas e rolagens de dados em tempo real.
          </p>

          <ul className="space-y-3 text-sm text-[#c8d4cd]">
            <li className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-lg bg-[#d4a853]/12 border border-[#d4a853]/25 flex items-center justify-center text-[#e3be71] shrink-0">
                <MapIcon className="w-4 h-4" aria-hidden="true" />
              </span>
              <span>Iluminação dinâmica, névoa de guerra e mapas prontos</span>
            </li>
            <li className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-lg bg-[#d4a853]/12 border border-[#d4a853]/25 flex items-center justify-center text-[#e3be71] shrink-0">
                <Dices className="w-4 h-4" aria-hidden="true" />
              </span>
              <span>D&amp;D 5E, Tormenta20, Fantasia d20, Horror d100 e Livre</span>
            </li>
            <li className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-lg bg-[#d4a853]/12 border border-[#d4a853]/25 flex items-center justify-center text-[#e3be71] shrink-0">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              </span>
              <span>Servidor próprio com dados salvos e backups automáticos</span>
            </li>
          </ul>
        </aside>

        {/* Right column — Grimoire Login Card */}
        <main
          id="main-content"
          className="lg:col-span-6 w-full max-w-md mx-auto rounded-2xl p-7 sm:p-9 space-y-6 bg-[#131f1b]/92 border border-[#d4a853]/25 shadow-[0_20px_60px_rgba(0,0,0,0.55)] backdrop-blur-md relative overflow-hidden"
        >
          {/* Top golden hairline accent */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-px"
            style={{ background: 'linear-gradient(90deg, transparent, rgba(212,168,83,0.7), transparent)' }}
          />

          {/* Mobile back link */}
          <div className="flex items-center justify-between lg:hidden">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs text-[#a8b8af] hover:text-[#e3be71] min-h-[44px]"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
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
                className="w-16 h-16 object-contain drop-shadow-[0_4px_14px_rgba(0,0,0,0.5)]"
              />
            </div>
            <h1
              className="text-2xl sm:text-3xl font-bold text-[#f7efe0]"
              style={{ fontFamily: "'Cinzel', 'Playfair Display', Georgia, serif" }}
            >
              Bem-vindo de volta
            </h1>
            <p className="text-sm text-[#a8b8af]">
              Entre na sua conta do Arcanasheet
            </p>
          </div>

          {/* Why the sign-in page was opened */}
          {notice && !error && (
            <div role="status" className="bg-[#d4a853]/12 border border-[#d4a853]/35 rounded-xl p-3.5">
              <p className="text-sm text-[#f3ead8]">{notice}</p>
            </div>
          )}

          {/* Error Alert */}
          {error && (
            <div role="alert" className="bg-red-950/60 border border-red-400/40 rounded-xl p-3.5">
              <p className="text-sm text-red-200 font-medium">{error}</p>
            </div>
          )}

          {/* Login Form */}
          {options.passwordSignIn && (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Email Input */}
              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-[#e4d9c3] mb-1.5"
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
                  className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl text-base sm:text-sm bg-[#0b1311] text-[#f3ead8] placeholder-[#73857c] border transition-colors focus:outline-hidden focus:ring-2 focus:ring-[#d4a853]/70 ${
                    fieldErrors.email
                      ? 'border-red-400/70 focus:ring-red-400/70'
                      : 'border-[#d4a853]/25 hover:border-[#d4a853]/45'
                  }`}
                  placeholder="seu@email.com"
                  disabled={loading}
                  aria-required="true"
                  aria-invalid={!!fieldErrors.email}
                  aria-describedby={fieldErrors.email ? 'email-error' : undefined}
                />
                {fieldErrors.email && (
                  <p id="email-error" role="alert" className="mt-1.5 text-xs text-red-300">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              {/* Password Input with Show/Hide toggle */}
              <div>
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-[#e4d9c3] mb-1.5"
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
                    className={`w-full min-h-[46px] pl-3.5 pr-12 py-2.5 rounded-xl text-base sm:text-sm bg-[#0b1311] text-[#f3ead8] placeholder-[#73857c] border transition-colors focus:outline-hidden focus:ring-2 focus:ring-[#d4a853]/70 ${
                      fieldErrors.password
                        ? 'border-red-400/70 focus:ring-red-400/70'
                        : 'border-[#d4a853]/25 hover:border-[#d4a853]/45'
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
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-lg text-[#9ab0a4] hover:text-[#e3be71] transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#d4a853]"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p id="password-error" role="alert" className="mt-1.5 text-xs text-red-300">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              {/* Remember Me & Forgot Password */}
              <div className="flex items-center justify-between pt-1">
                <label
                  htmlFor="remember-me"
                  className="inline-flex items-center gap-2 text-sm text-[#b9c7bf] cursor-pointer select-none min-h-[44px]"
                >
                  <input
                    id="remember-me"
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded-sm border-[#d4a853]/40 bg-[#0b1311] accent-[#d4a853] focus:ring-[#d4a853]"
                    disabled={loading}
                  />
                  <span>Lembrar de mim</span>
                </label>

                <Link
                  to="/auth/forgot-password"
                  className="text-sm text-[#e3be71] hover:text-[#f1d596] transition-colors min-h-[44px] inline-flex items-center"
                >
                  Esqueceu a senha?
                </Link>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl font-semibold text-base text-[#14120c] bg-linear-to-b from-[#e3be71] to-[#c6953f] hover:from-[#eccb84] hover:to-[#d3a149] disabled:opacity-60 disabled:cursor-not-allowed shadow-[0_6px_22px_rgba(212,168,83,0.24)] transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#f3ead8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#131f1b]"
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
              className="w-full min-h-[46px] flex items-center justify-center px-4 py-2.5 font-medium border rounded-xl transition-colors border-[#d4a853]/30 text-[#f3ead8] bg-[#192822] hover:bg-[#21352d]"
            >
              {options.openid.buttonText || 'Entrar com seu provedor'}
            </a>
          )}

          {/* Register Link — only shown when public registration is enabled */}
          {registrationAllowed && (
            <div className="text-center pt-1">
              <p className="text-sm text-[#a8b8af]">
                Não tem uma conta?{' '}
                <Link
                  to="/auth/register"
                  className="text-[#e3be71] hover:text-[#f1d596] font-medium transition-colors"
                >
                  Criar conta
                </Link>
              </p>
            </div>
          )}

          <div className="flex justify-center pt-2 border-t border-[#d4a853]/12">
            <AboutButton className="text-[#a8b8af] hover:text-[#e3be71]" />
          </div>
        </main>
      </div>
    </div>
  );
}
