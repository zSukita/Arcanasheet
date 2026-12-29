import { lazy, Suspense, useState, useEffect } from 'react';
import { Routes, Route, Navigate, Link, useNavigate } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { Loader2, Map as MapIcon, ScrollText, Music, Dices, ArrowRight } from 'lucide-react';
import { api } from '@/services/api';
import { hasSignedOut } from '@/services/signedOut';
import { queryClient } from '@/lib/queryClient';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { ThemeProvider, useTheme } from '@/contexts/ThemeContext';
import ThemeSyncBridge from '@/contexts/ThemeSyncBridge';
import PresenceBridge from '@/contexts/PresenceBridge';
import { InstalledSystemsBridge } from '@/contexts/InstalledSystemsBridge';
import { useInstalledSystems } from '@/hooks/useInstalledSystems';
import { groupedOfferedSystems } from '@/game-systems/registry';
import { PlatformRole } from '@/types/user.types';
import ProtectedRoute from '@/components/ProtectedRoute';
import ErrorBoundary from '@/components/common/ErrorBoundary';
import { AboutButton } from '@/components/common/AboutDialog';
import ToastContainer from '@/components/common/ToastContainer';
import RollResetNotices from '@/components/character-sheets/package/RollResetNotices';
import { AppNavLayout } from '@/components/layout/AppNavBar';
import { DISCORD_INVITE_URL } from '@/constants/community';

// Lazy-loaded pages — each becomes its own JS chunk so the browser only downloads
// code for the page the user actually visits.
const LoginPage           = lazy(() => import('@/pages/auth/LoginPage'));
const RegisterPage        = lazy(() => import('@/pages/auth/RegisterPage'));
const ForgotPasswordPage  = lazy(() => import('@/pages/auth/ForgotPasswordPage'));
const ResetPasswordPage   = lazy(() => import('@/pages/auth/ResetPasswordPage'));
const ChangePasswordPage  = lazy(() => import('@/pages/auth/ChangePasswordPage'));
const ConfirmedPage       = lazy(() => import('@/pages/auth/ConfirmedPage'));
const MFAVerifyPage       = lazy(() => import('@/pages/auth/MFAVerifyPage'));
const MFASetupPage     = lazy(() => import('@/pages/MFASetupPage'));
const SetupWizardPage  = lazy(() => import('@/pages/SetupWizardPage'));
const DashboardPage    = lazy(() => import('@/pages/DashboardPage'));
const CampaignPage     = lazy(() => import('@/pages/CampaignPage'));
const CharactersPage   = lazy(() => import('@/pages/CharactersPage'));
const CharacterEditorPage = lazy(() => import('@/pages/CharacterEditorPage'));
const AssetLibraryPage = lazy(() => import('@/pages/AssetLibraryPage'));
const DocumentsPage    = lazy(() => import('@/pages/DocumentsPage'));
const CharacterTemplatesPage = lazy(() => import('@/pages/CharacterTemplatesPage'));
const ProfilePage      = lazy(() => import('@/pages/ProfilePage'));
const AdminPage        = lazy(() => import('@/pages/AdminPage'));
const HowToPlayPage    = lazy(() => import('@/pages/HowToPlayPage'));
const FriendsPage      = lazy(() => import('@/pages/FriendsPage'));
const JoinInvitePage   = lazy(() => import('@/pages/JoinInvitePage'));
const ArcaneTabletopScene3D = lazy(() => import('@/components/landing/ArcaneTabletopScene3D'));
import TabletopPreviewSection from '@/components/landing/TabletopPreviewSection';

function MascotImage({ className = '' }: { className?: string }) {
  const { mascotUrl } = useTheme();
  return <img src={mascotUrl} alt="Arcanasheet" className={`object-contain ${className}`} />;
}

/** Minimal full-screen spinner shown while a lazy page chunk loads. */
function PageLoader() {
  return (
    <div
      className="min-h-page flex items-center justify-center bg-linear-to-br/srgb from-soft-cream via-parchment to-warm-amber/20"
      aria-live="polite"
      aria-label="Loading page"
    >
      <Loader2 className="w-8 h-8 text-brand-ink animate-spin" aria-hidden="true" />
    </div>
  );
}

function App() {
  return (
    <ErrorBoundary>
      {/* reducedMotion="user" makes every framer-motion animation (toasts, dice
          pops, modals, error slides) respect the OS "reduce motion" setting —
          transform/layout animations are suppressed, opacity/color kept. */}
      <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
      <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          {/* Sync per-user theme prefs with auth state */}
          <ThemeSyncBridge />
          {/* Broadcast online presence to accepted friends */}
          <PresenceBridge />
          {/* The game systems an administrator installed, while signed in */}
          <InstalledSystemsBridge />
          {/* Skip to main content — WCAG 2.4.1 Bypass Blocks */}
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-9999
                       focus:px-4 focus:py-2 focus:bg-moss-green focus:text-brand-text focus:rounded-lg
                       focus:shadow-lg focus:outline-hidden focus:ring-2 focus:ring-warm-amber"
          >
            Skip to main content
          </a>
          {/* Global toast notifications */}
          <ToastContainer />
          {/* What a roll from the roll picker set back on the character */}
          <RollResetNotices />
          <div className="min-h-page bg-linear-to-br/srgb from-soft-cream via-parchment to-warm-amber/20">
        <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<WelcomePage />} />
          <Route path="/como-jogar" element={<AppNavLayout><HowToPlayPage /></AppNavLayout>} />
          <Route path="/convite/:code" element={<JoinInvitePage />} />
          <Route path="/setup" element={<SetupWizardPage />} />
          <Route path="/auth/login" element={<LoginPage />} />
          <Route path="/auth/register" element={<RegisterPage />} />
          <Route path="/auth/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/accept-invite" element={<ResetPasswordPage invite />} />
          <Route path="/auth/confirmed" element={<ConfirmedPage />} />
          <Route path="/auth/mfa-verify" element={<MFAVerifyPage />} />
          <Route path="/auth/mfa-setup" element={<MFASetupPage />} />
          {/* Signed in, but the account still has to replace an admin-issued
              password — the server rejects everything else until it does */}
          <Route path="/auth/change-password" element={<ChangePasswordPage />} />

          {/* Protected Routes - Require Authentication */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <AppNavLayout>
                  <DashboardPage />
                </AppNavLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/campaigns/:id"
            element={
              <ProtectedRoute>
                <CampaignPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/characters"
            element={
              <ProtectedRoute>
                <AppNavLayout>
                  <CharactersPage />
                </AppNavLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/characters/:id/edit"
            element={
              <ProtectedRoute>
                <AppNavLayout>
                  <CharacterEditorPage />
                </AppNavLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/assets"
            element={
              <ProtectedRoute>
                <AppNavLayout>
                  <AssetLibraryPage />
                </AppNavLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/documents"
            element={
              <ProtectedRoute>
                <AppNavLayout>
                  <DocumentsPage />
                </AppNavLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/character-templates"
            element={
              <ProtectedRoute>
                <AppNavLayout>
                  <CharacterTemplatesPage />
                </AppNavLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <AppNavLayout>
                  <ProfilePage />
                </AppNavLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/friends"
            element={
              <ProtectedRoute>
                <AppNavLayout>
                  <FriendsPage />
                </AppNavLayout>
              </ProtectedRoute>
            }
          />

          {/* Admin-Only Routes */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute requireRole={PlatformRole.ADMIN}>
                <AppNavLayout>
                  <AdminPage />
                </AppNavLayout>
              </ProtectedRoute>
            }
          />

          {/* Catch-all redirect */}
          <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>
          </div>
        </AuthProvider>
      </ToastProvider>
      </ThemeProvider>
      </QueryClientProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}

export function WelcomePage() {
  const { authenticated } = useAuth();
  const navigate = useNavigate();
  const [registrationAllowed, setRegistrationAllowed] = useState(false);
  const [lastRoll, setLastRoll] = useState<number | null>(null);
  const [isRolling, setIsRolling] = useState(false);
  const [rollTrigger, setRollTrigger] = useState(0);
  // null = still checking. On a brand-new install (no admin account yet) the
  // root URL must send the visitor straight to the setup wizard instead of a
  // login prompt they can't use.
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.checkSetupStatus()
      .then((data) => { if (!cancelled) setNeedsSetup(data.needsSetup); })
      // If the status check fails (backend unreachable), don't trap the visitor
      // on a spinner — fall through to the normal welcome screen.
      .catch(() => { if (!cancelled) setNeedsSetup(false); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    api.getRegistrationStatus()
      .then((data) => setRegistrationAllowed(data.allowRegistration))
      .catch(() => setRegistrationAllowed(false));
  }, []);

  // null = still checking. Where people go directly to the sign-in provider,
  // the sign-in page sends them on, so this page hands over to it. A browser
  // where someone signed out, and nobody has signed in since, stays, as on
  // the sign-in page.
  const [skipsToProvider, setSkipsToProvider] = useState<boolean | null>(null);
  useEffect(() => {
    let cancelled = false;
    api.getSignInOptions()
      .then((options) => { if (!cancelled) setSkipsToProvider(options.openid?.autoLaunch === true && !hasSignedOut()); })
      .catch(() => { if (!cancelled) setSkipsToProvider(false); });
    return () => { cancelled = true; };
  }, []);

  if (authenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  // Wait for the setup check before deciding welcome-vs-wizard, so a fresh
  // install never flashes the login screen first.
  if (needsSetup === null || (!needsSetup && skipsToProvider === null)) {
    return <PageLoader />;
  }

  if (needsSetup) {
    return <Navigate to="/setup" replace />;
  }

  if (skipsToProvider) {
    return <Navigate to="/auth/login" replace />;
  }

  useInstalledSystems();
  const { builtIn: builtInSystems, packages: installedPackages, flexibleLabel } = groupedOfferedSystems();
  const activeSystems = [...builtInSystems, ...installedPackages];
  const FEATURES = [
    {
      icon: MapIcon,
      title: 'Mapas e Iluminação Dinâmica',
      desc: 'Névoa de guerra, paredes, portas interativas, tochas e visão por token direto no navegador.',
    },
    {
      icon: ScrollText,
      title: 'Fichas Integradas',
      desc: 'Rolagens direto da ficha, inventário, magias e suporte a pacotes de sistemas customizados.',
    },
    {
      icon: Music,
      title: 'Atmosfera Sincronizada',
      desc: 'Trilhas sonoras, períodos do dia e partículas de clima tocando em sincronia para o grupo.',
    },
    {
      icon: Dices,
      title: 'Mesa em Tempo Real',
      desc: 'Rastreador de iniciativa, chat com sussurros, macros de dados e handouts compartilhados.',
    },
  ];

  return (
    <div
      className="min-h-page relative overflow-x-hidden flex flex-col text-[#f3ead8]"
      style={{
        backgroundColor: '#0c1412',
        backgroundImage:
          'radial-gradient(ellipse 70% 50% at 50% 15%, rgba(212, 168, 83, 0.14), transparent 65%), ' +
          'radial-gradient(ellipse 60% 45% at 85% 80%, rgba(45, 106, 79, 0.18), transparent 65%), ' +
          'linear-gradient(rgba(212, 168, 83, 0.04) 1px, transparent 1px), ' +
          'linear-gradient(90deg, rgba(212, 168, 83, 0.04) 1px, transparent 1px)',
        backgroundSize: '100% 100%, 100% 100%, 48px 48px, 48px 48px',
      }}
    >
      {/* Top minimal bar */}
      <header className="w-full max-w-[1200px] mx-auto px-6 pt-4 pb-2 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <MascotImage className="w-9 h-9" />
          <span
            className="text-lg font-semibold tracking-wide text-[#faf3e4]"
            style={{ fontFamily: "'Cinzel', 'Playfair Display', Georgia, serif" }}
          >
            Arcanasheet
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            to="/como-jogar"
            className="min-h-[44px] px-3.5 py-2 inline-flex items-center rounded-lg text-[15px] font-medium text-[#e8dec8] hover:text-[#ffe9b3] hover:bg-[#1c2d27]/70 transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#d4a853]"
          >
            Como Jogar
          </Link>
          <button
            type="button"
            onClick={() => navigate('/auth/login')}
            className="min-h-[44px] px-4 py-2 rounded-lg text-[15px] font-medium text-[#f0dca8] border border-[#d4a853]/35 bg-[#14201c]/85 hover:bg-[#1c2d27] hover:border-[#d4a853]/65 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#d4a853]"
          >
            Entrar
          </button>
        </div>
      </header>

      {/* Main content — single 1200px container */}
      <main id="main-content" className="w-full max-w-[1200px] mx-auto px-6 pt-3 pb-10 sm:pt-5 sm:pb-14">
        {/* Hero — balanced 55/45 split with equal height */}
        <div className="w-full grid grid-cols-1 lg:grid-cols-[minmax(0,55fr)_minmax(0,45fr)] gap-8 items-stretch">
          {/* Left column — Brand & CTA */}
          <div className="flex flex-col justify-center items-center lg:items-start text-center lg:text-left">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[13px] font-medium tracking-wide text-[#f0dca8] bg-[#16241f]/90 border border-[#d4a853]/35 mb-4">
              <Dices className="w-4 h-4 text-[#e3be71]" aria-hidden="true" />
              <span>Mesa Virtual de RPG · 3D &amp; Tempo Real</span>
            </span>

            <h1
              className="text-3xl sm:text-4xl lg:text-[2.75rem] xl:text-[3.05rem] font-bold leading-[1.12] tracking-tight text-[#faf3e4]"
              style={{ fontFamily: "'Cinzel', 'Playfair Display', Georgia, serif" }}
            >
              Sua mesa de RPG,
              <br className="hidden lg:inline" />{' '}
              <span className="text-[#e8c67a]">direto no navegador</span>
            </h1>

            <p className="mt-4 max-w-xl text-base sm:text-lg leading-relaxed text-[#d6e2db]">
              Mapas com iluminação dinâmica, fichas integradas, trilha sonora e dados em tempo real
              para o seu grupo.
            </p>

            {/* Supported game systems */}
            <div className="mt-5 flex flex-wrap items-center justify-center lg:justify-start gap-1.5">
              <span className="text-[13px] font-semibold tracking-wide text-[#d6e2db] mr-1">
                Sistemas:
              </span>
              <ul
                aria-label="Sistemas de RPG suportados"
                className="flex flex-wrap items-center justify-center lg:justify-start gap-1.5"
              >
                {activeSystems.map((sys) => (
                  <li
                    key={sys.id}
                    className="px-2.5 py-0.5 rounded-full text-[13px] font-medium tracking-wide text-[#f0dca8] bg-[#16241f]/90 border border-[#d4a853]/30 whitespace-nowrap"
                  >
                    {sys.shortLabel}
                  </li>
                ))}
                <li
                  title="Opção genérica sem regras específicas de sistema"
                  className="px-2.5 py-0.5 rounded-full text-[13px] font-medium tracking-wide text-[#d6e2db] bg-[#16241f]/60 border border-dashed border-[#d4a853]/25 whitespace-nowrap"
                >
                  {flexibleLabel}
                </li>
              </ul>
            </div>

            {/* Primary & Secondary CTAs */}
            <div className="mt-7 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => navigate(registrationAllowed ? '/auth/register' : '/auth/login')}
                className="w-full sm:w-auto min-h-[48px] px-7 py-3 rounded-xl font-semibold text-base text-[#14120c] bg-linear-to-b from-[#e3be71] to-[#c6953f] hover:from-[#eccb84] hover:to-[#d3a149] shadow-[0_6px_24px_rgba(212,168,83,0.28)] transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#f3ead8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c1412]"
              >
                <span>{registrationAllowed ? 'Criar conta' : 'Criar campanha'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <a
                href="#preview-mesa"
                className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl font-medium text-base text-[#faf3e4] bg-[#16241f]/85 border border-[#d4a853]/35 hover:bg-[#1e312a] hover:border-[#d4a853]/60 transition-colors flex items-center justify-center focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#d4a853]"
              >
                Ver a mesa por dentro
              </a>
            </div>
          </div>

          {/* Right column — Interactive 3D D20 card matching text block height */}
          <div className="w-full flex">
            <div className="relative w-full h-[340px] lg:h-full lg:min-h-[360px] rounded-2xl border border-[#d4a853]/25 bg-[#0e1916] overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.48)]">
              {/* Top golden hairline accent */}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-px pointer-events-none z-10"
                style={{ background: 'linear-gradient(90deg, transparent, rgba(212,168,83,0.65), transparent)' }}
              />

              <Suspense
                fallback={
                  <div className="w-full h-full flex items-center justify-center">
                    <MascotImage className="w-24 h-24 opacity-80 animate-pulse-soft" />
                  </div>
                }
              >
                <ArcaneTabletopScene3D
                  rollTrigger={rollTrigger}
                  onRollStart={() => setIsRolling(true)}
                  onRoll={(v) => {
                    setIsRolling(false);
                    setLastRoll(v);
                  }}
                />
              </Suspense>

              {/* Bottom overlay bar with live result & roll button */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3 sm:p-3.5 flex items-center justify-between gap-2.5 bg-linear-to-t from-[#0c1412]/90 via-[#0c1412]/45 to-transparent z-30">
                <span
                  aria-live="polite"
                  className={`px-3 py-1.5 rounded-lg text-[13px] font-medium border ${
                    !isRolling && lastRoll === 20
                      ? 'text-[#ffe8a3] bg-[#36280a]/90 border-[#e3be71]/70 shadow-[0_0_16px_rgba(212,168,83,0.35)]'
                      : !isRolling && lastRoll === 1
                        ? 'text-[#fee2e2] bg-[#450a0a]/90 border-[#f87171]/60'
                        : 'text-[#e2ece6] bg-[#121e1a]/90 border-[#d4a853]/25'
                  }`}
                >
                  {isRolling
                    ? 'Rolando d20...'
                    : lastRoll === null
                      ? 'Clique para rolar · Arraste para girar'
                      : lastRoll === 20
                        ? 'Crítico Natural! 20'
                        : lastRoll === 1
                          ? 'Falha Crítica! 1'
                          : `Resultado: d20 → ${lastRoll}`}
                </span>

                <button
                  type="button"
                  onClick={() => setRollTrigger((n) => n + 1)}
                  className="pointer-events-auto shrink-0 min-h-[40px] px-4 py-2 rounded-lg text-[13px] font-semibold text-[#14120c] bg-linear-to-b from-[#e3be71] to-[#c6953f] hover:from-[#eccb84] hover:to-[#d3a149] shadow-[0_4px_14px_rgba(212,168,83,0.28)] transition-all flex items-center gap-1.5 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#f3ead8]"
                >
                  <Dices className="w-4 h-4" aria-hidden="true" />
                  <span>Rolar d20</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Tabletop Product Preview */}
        <TabletopPreviewSection />

        {/* Capabilities Grid */}
        <section
          aria-label="Recursos principais"
          className="mt-12 sm:mt-16 w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="rounded-xl p-5 bg-[#121e1a]/88 border border-[#d4a853]/25 hover:border-[#d4a853]/50 transition-colors"
            >
              <div className="w-10 h-10 rounded-lg bg-[#d4a853]/14 border border-[#d4a853]/30 flex items-center justify-center text-[#e8c67a] mb-3.5">
                <Icon className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="text-base sm:text-lg font-semibold text-[#faf3e4] tracking-wide">
                {title}
              </h2>
              <p className="mt-2 text-base leading-relaxed text-[#d4e0d9]">
                {desc}
              </p>
            </div>
          ))}
        </section>
      </main>

      {/* Footer with AGPLv3 & Game Content Notices */}
      <footer className="mt-auto w-full max-w-[1200px] mx-auto px-6 pb-7 pt-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-base text-[#e2ece6] border-t border-[#d4a853]/25">
        <span>Arcanasheet · Mesa Virtual de RPG auto-hospedada</span>
        <div className="flex items-center gap-5">
          <Link
            to="/como-jogar"
            className="text-base font-medium text-[#f0d898] hover:text-[#ffe9b3] underline-offset-4 hover:underline"
          >
            Como Jogar
          </Link>
          <a
            href={DISCORD_INVITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-base font-medium text-[#f0d898] hover:text-[#ffe9b3] underline-offset-4 hover:underline"
          >
            Discord
          </a>
          <AboutButton className="text-base font-medium text-[#f0d898]! hover:text-[#ffe9b3]! underline-offset-4 hover:underline" />
        </div>
      </footer>
    </div>
  );
}

export default App;
