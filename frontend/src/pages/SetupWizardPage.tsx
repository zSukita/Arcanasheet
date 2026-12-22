// ============================================
// Setup Wizard Page
// First-time setup for CozyVTT installation
// Multi-step wizard with form validation
// ============================================

import { useState, useEffect, FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { motion, AnimatePresence } from 'framer-motion';
import { useMotionExit } from '@/utils/motion';
import { Shield, Settings, CheckCircle, ArrowRight, ArrowLeft, Loader2 } from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';
import { setupService } from '@/services/setup.service';
import { useAuth } from '@/contexts/AuthContext';
import {
  isValidEmail,
  isStrongPassword,
  getPasswordStrength,
  type PasswordStrength,
} from '@/utils/validation';
import Button from '@/components/ui/Button';
import PasswordStrengthIndicator from '@/components/PasswordStrengthIndicator';
import { apiErrorMessage, apiErrorStatus, apiErrorText, errorSummary } from '@/utils/errors';
import { DISPLAY_NAME_MIN_LENGTH, DISPLAY_NAME_MAX_LENGTH } from '@/constants/accountLimits';

// ============================================
// Types
// ============================================

interface AdminAccountData {
  email: string;
  password: string;
  confirmPassword: string;
  displayName: string;
}

interface SystemConfigData {
  instanceName: string;
  enableRegistration: boolean;
}

// ============================================
// Main Component
// ============================================

export default function SetupWizardPage() {
  const navigate = useNavigate();
  const { adoptSession } = useAuth();
  const { mascotUrl } = useTheme();

  // Step management
  const [currentStep, setCurrentStep] = useState(1);
  const stepExit = useMotionExit({ opacity: 0, x: -20 });
  const totalSteps = 4;

  // Form data
  const [adminData, setAdminData] = useState<AdminAccountData>({
    email: '',
    password: '',
    confirmPassword: '',
    displayName: '',
  });

  const [systemConfig, setSystemConfig] = useState<SystemConfigData>({
    instanceName: 'Arcanasheet',
    enableRegistration: false,
  });

  // The one-time token the backend printed in its log at start (or the
  // SETUP_TOKEN value in .env). The server refuses the wizard without it, so
  // a stranger who reaches a fresh instance first cannot become its admin.
  const [setupToken, setSetupToken] = useState('');

  // UI state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Guard: the wizard is only for a brand-new install. If setup is already
  // complete (an existing install or a container update), never show the form —
  // bounce to the landing page. POST /api/setup/init also rejects
  // re-initialization server-side; this keeps the URL from exposing the wizard.
  const [checkingStatus, setCheckingStatus] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setupService.checkSetupStatus()
      .then((status) => {
        if (cancelled) return;
        if (!status.needsSetup) {
          navigate('/', { replace: true });
        } else {
          setCheckingStatus(false);
        }
      })
      // On a failed check, allow the wizard through — the backend still guards
      // against double-initialization, so this can't corrupt an existing install.
      .catch(() => { if (!cancelled) setCheckingStatus(false); });
    return () => { cancelled = true; };
  }, [navigate]);

  // Password strength
  const passwordStrength = adminData.password
    ? getPasswordStrength(adminData.password)
    : null;

  // ============================================
  // Validation
  // ============================================

  const validateStep2 = (): boolean => {
    const errors: Record<string, string> = {};

    // Setup token
    if (!setupToken.trim()) {
      errors.setupToken = 'O token de configuração é obrigatório';
    }

    // Display name
    if (adminData.displayName.trim().length < DISPLAY_NAME_MIN_LENGTH) {
      errors.displayName = 'O nome de exibição é obrigatório';
    } else if (adminData.displayName.trim().length > DISPLAY_NAME_MAX_LENGTH) {
      errors.displayName = `O nome de exibição deve ter no máximo ${DISPLAY_NAME_MAX_LENGTH} caracteres`;
    }

    // Email
    if (!adminData.email) {
      errors.email = 'O e-mail é obrigatório';
    } else if (!isValidEmail(adminData.email)) {
      errors.email = 'Informe um endereço de e-mail válido';
    }

    // Password
    if (!adminData.password) {
      errors.password = 'A senha é obrigatória';
    } else if (!isStrongPassword(adminData.password)) {
      errors.password =
        'A senha deve ter pelo menos 12 caracteres, com letra maiúscula, minúscula, número e caractere especial';
    }

    // Confirm password
    if (!adminData.confirmPassword) {
      errors.confirmPassword = 'Confirme sua senha';
    } else if (adminData.password !== adminData.confirmPassword) {
      errors.confirmPassword = 'As senhas não coincidem';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const validateStep3 = (): boolean => {
    const errors: Record<string, string> = {};

    if (!systemConfig.instanceName) {
      errors.instanceName = 'O nome da instância é obrigatório';
    } else if (systemConfig.instanceName.length < 2) {
      errors.instanceName = 'O nome da instância deve ter pelo menos 2 caracteres';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // ============================================
  // Navigation
  // ============================================

  const handleNext = () => {
    setError(null);
    setFieldErrors({});

    // Validate current step
    if (currentStep === 2 && !validateStep2()) {
      return;
    }
    if (currentStep === 3 && !validateStep3()) {
      return;
    }

    if (currentStep < totalSteps) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handleBack = () => {
    setError(null);
    setFieldErrors({});
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  // ============================================
  // Submit
  // ============================================

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      // Call setup initialization endpoint.
      //
      // The system configuration step travels with the admin's details: it was
      // collected and shown back on the review screen but never sent, so every
      // instance came up with the defaults no matter what was chosen.
      const { user } = await setupService.initializeSetup({
        setupToken: setupToken.trim(),
        email: adminData.email,
        password: adminData.password,
        displayName: adminData.displayName,
        instanceName: systemConfig.instanceName,
        allowRegistration: systemConfig.enableRegistration,
      });

      // Take up the session the server just created. `refreshUser()` cannot do
      // this — it returns early while the context still thinks nobody is signed
      // in, which is exactly the state we are in here, so the navigation below
      // used to hit the route guard and bounce the new admin to the login page.
      adoptSession(user);

      // Redirect to dashboard
      navigate('/dashboard');
    } catch (err) {
      console.error('Setup error:', errorSummary(err));

      const serverError = apiErrorText(err);
      if (serverError) {
        setError(apiErrorMessage(err) || serverError);
      } else if (apiErrorStatus(err) === 400) {
        setError('A configuração inicial já foi concluída');
      } else {
        setError('Ocorreu um erro durante a configuração inicial. Tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  };

  // ============================================
  // Render Steps
  // ============================================

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return <Step1Welcome />;
      case 2:
        return (
          <Step2AdminAccount
            data={adminData}
            setData={setAdminData}
            setupToken={setupToken}
            setSetupToken={setSetupToken}
            fieldErrors={fieldErrors}
            passwordStrength={passwordStrength}
          />
        );
      case 3:
        return (
          <Step3SystemConfig
            data={systemConfig}
            setData={setSystemConfig}
            fieldErrors={fieldErrors}
          />
        );
      case 4:
        return <Step4Review adminData={adminData} systemConfig={systemConfig} />;
      default:
        return null;
    }
  };

  // ============================================
  // Main Render
  // ============================================

  // Don't flash the wizard while we confirm this is actually a fresh install.
  if (checkingStatus) {
    return (
      <div
        className="min-h-page flex items-center justify-center bg-linear-to-br/srgb from-soft-cream via-parchment to-warm-amber/20"
        aria-live="polite"
        aria-label="Verificando status da configuração inicial"
      >
        <Loader2 className="w-8 h-8 text-brand-ink animate-spin" aria-hidden="true" />
      </div>
    );
  }

  return (
    <div className="min-h-page flex items-center justify-center bg-linear-to-br/srgb from-soft-cream via-parchment to-warm-amber/20 px-4 py-8">
      <div className="glass-panel max-w-3xl w-full p-8 space-y-6">
        {/* Header */}
        <div className="text-center">
          <div className="flex justify-center mb-4">
            <img src={mascotUrl} alt="Arcanasheet" className="w-20 h-20 object-contain animate-pulse-soft" />
          </div>
          <h1 className="text-4xl font-bold text-brand-ink font-heading">
            Configuração Inicial do Arcanasheet
          </h1>
          <p className="mt-2 text-warm-gray">
            Vamos preparar sua mesa virtual de RPG
          </p>
        </div>

        {/* Progress Indicator */}
        <div className="flex items-center justify-center gap-2">
          {[1, 2, 3, 4].map((step) => (
            <div
              key={step}
              className={`h-2 rounded-full transition-all ${
                step === currentStep
                  ? 'w-12 bg-warm-amber'
                  : step < currentStep
                  ? 'w-8 bg-moss-green'
                  : 'w-8 bg-warm-gray/20'
              }`}
            />
          ))}
        </div>

        {/* Error Alert */}
        {error && (
          <div className="bg-spirit-red/10 border border-spirit-red/30 rounded-lg p-4">
            <p className="text-sm text-danger-ink font-medium">{error}</p>
          </div>
        )}

        {/* Step Content */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={stepExit}
            transition={{ duration: 0.3 }}
          >
            {renderStep()}
          </motion.div>
        </AnimatePresence>

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between pt-6 border-t border-warm-gray/20">
          <Button
            type="button"
            onClick={handleBack}
            disabled={currentStep === 1 || loading}
            variant="secondary" className={`flex items-center gap-2 ${
            currentStep === 1 ? 'invisible' : ''
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar
          </Button>

          {currentStep < totalSteps ? (
            <Button
              type="button"
              onClick={handleNext}
              disabled={loading}
              className="flex items-center gap-2"
            >
              Avançar
              <ArrowRight className="w-4 h-4" />
            </Button>
          ) : (
            <form onSubmit={handleSubmit} className="inline">
              <Button
                type="submit"
                disabled={loading}
                className="flex items-center gap-2"
              >
                {loading ? (
                  <>
                    <svg
                      className="animate-spin h-4 w-4"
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
                    Concluindo configuração...
                  </>
                ) : (
                  <>
                    Concluir configuração
                    <CheckCircle className="w-4 h-4" />
                  </>
                )}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================
// Step 1: Welcome
// ============================================

function Step1Welcome() {
  return (
    <div className="space-y-6 text-center">
      <div className="flex justify-center gap-4">
        <Shield className="w-12 h-12 text-spirit-ink" />
        <Settings className="w-12 h-12 text-brand-ink" />
      </div>

      <div>
        <h2 className="text-2xl font-bold text-brand-ink mb-3">
          Bem-vindo ao Arcanasheet!
        </h2>
        <p className="text-stone-gray max-w-xl mx-auto">
          Este assistente vai guiar você na configuração da sua mesa virtual de RPG
          auto-hospedada para campanhas envolventes e narrativas.
        </p>
      </div>

      <div className="glass-panel p-6 text-left space-y-4 bg-warm-amber/5">
        <h3 className="font-semibold text-brand-ink">O que vamos configurar:</h3>
        <ul className="space-y-2 text-sm text-stone-gray">
          <li className="flex items-start gap-2">
            <CheckCircle className="w-5 h-5 text-brand-ink shrink-0 mt-0.5" />
            <span>Criar sua conta de administrador</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle className="w-5 h-5 text-brand-ink shrink-0 mt-0.5" />
            <span>Definir as configurações básicas do sistema</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle className="w-5 h-5 text-brand-ink shrink-0 mt-0.5" />
            <span>Concluir o processo de instalação</span>
          </li>
        </ul>
      </div>

      <p className="text-sm text-warm-gray">
        Este processo leva cerca de 2 minutos. Clique em Avançar para começar.
      </p>
    </div>
  );
}

// ============================================
// Step 2: Admin Account
// ============================================

interface Step2Props {
  data: AdminAccountData;
  setData: (data: AdminAccountData) => void;
  setupToken: string;
  setSetupToken: (token: string) => void;
  fieldErrors: Record<string, string>;
  passwordStrength: PasswordStrength | null;
}

function Step2AdminAccount({ data, setData, setupToken, setSetupToken, fieldErrors, passwordStrength }: Step2Props) {
  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold text-brand-ink mb-2">
          Criar Conta de Administrador
        </h2>
        <p className="text-sm text-stone-gray">
          Esta conta terá acesso completo ao sistema
        </p>
      </div>

      <div className="space-y-4">
        {/* Setup token */}
        <div className="glass-panel p-4 bg-warm-amber/5">
          <label htmlFor="setupToken" className="block text-sm font-medium text-brand-ink mb-1">
            Token de configuração
          </label>
          <input
            id="setupToken"
            type="text"
            value={setupToken}
            onChange={(e) => setSetupToken(e.target.value)}
            className={`input-cozy w-full font-mono ${
              fieldErrors.setupToken ? 'border-spirit-red' : ''
            }`}
            placeholder="Cole o token exibido no log do backend"
            autoComplete="off"
            spellCheck={false}
          />
          <p className="mt-1 text-xs text-stone-gray">
            Comprova que você administra este servidor. Encontre-o no log do backend, na linha que começa com
            &quot;Setup is not complete&quot;: execute <code className="font-mono">docker compose logs backend</code> no
            servidor. Se definiu SETUP_TOKEN no seu arquivo .env, informe esse valor.
          </p>
          {fieldErrors.setupToken && (
            <p className="mt-1 text-xs text-danger-ink">{fieldErrors.setupToken}</p>
          )}
        </div>

        {/* Display Name */}
        <div>
          <label htmlFor="displayName" className="block text-sm font-medium text-brand-ink mb-1">
            Nome de exibição
          </label>
          <input
            id="displayName"
            type="text"
            value={data.displayName}
            onChange={(e) => setData({ ...data, displayName: e.target.value })}
            className={`input-cozy w-full ${
              fieldErrors.displayName ? 'border-spirit-red' : ''
            }`}
            placeholder="Seu nome"
            maxLength={DISPLAY_NAME_MAX_LENGTH}
          />
          {fieldErrors.displayName && (
            <p className="mt-1 text-xs text-danger-ink">{fieldErrors.displayName}</p>
          )}
        </div>

        {/* Email */}
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-brand-ink mb-1">
            Endereço de e-mail
          </label>
          <input
            id="email"
            type="email"
            value={data.email}
            onChange={(e) => setData({ ...data, email: e.target.value })}
            className={`input-cozy w-full ${
              fieldErrors.email ? 'border-spirit-red' : ''
            }`}
            placeholder="admin@exemplo.com"
          />
          {fieldErrors.email && (
            <p className="mt-1 text-xs text-danger-ink">{fieldErrors.email}</p>
          )}
        </div>

        {/* Password */}
        <div>
          <label htmlFor="password" className="block text-sm font-medium text-brand-ink mb-1">
            Senha
          </label>
          <input
            id="password"
            type="password"
            value={data.password}
            onChange={(e) => setData({ ...data, password: e.target.value })}
            className={`input-cozy w-full ${
              fieldErrors.password ? 'border-spirit-red' : ''
            }`}
            placeholder="Pelo menos 12 caracteres"
          />
          {fieldErrors.password && (
            <p className="mt-1 text-xs text-danger-ink">{fieldErrors.password}</p>
          )}

          <PasswordStrengthIndicator password={data.password} strength={passwordStrength} />
        </div>

        {/* Confirm Password */}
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
            value={data.confirmPassword}
            onChange={(e) => setData({ ...data, confirmPassword: e.target.value })}
            className={`input-cozy w-full ${
              fieldErrors.confirmPassword ? 'border-spirit-red' : ''
            }`}
            placeholder="Digite sua senha novamente"
          />
          {fieldErrors.confirmPassword && (
            <p className="mt-1 text-xs text-danger-ink">{fieldErrors.confirmPassword}</p>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================
// Step 3: System Configuration
// ============================================

interface Step3Props {
  data: SystemConfigData;
  setData: (data: SystemConfigData) => void;
  fieldErrors: Record<string, string>;
}

function Step3SystemConfig({ data, setData, fieldErrors }: Step3Props) {
  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold text-brand-ink mb-2">
          Configuração do Sistema
        </h2>
        <p className="text-sm text-stone-gray">
          Personalize sua instância do Arcanasheet
        </p>
      </div>

      <div className="space-y-4">
        {/* Instance Name */}
        <div>
          <label
            htmlFor="instanceName"
            className="block text-sm font-medium text-brand-ink mb-1"
          >
            Nome da instância
          </label>
          <input
            id="instanceName"
            type="text"
            value={data.instanceName}
            onChange={(e) => setData({ ...data, instanceName: e.target.value })}
            className={`input-cozy w-full ${
              fieldErrors.instanceName ? 'border-spirit-red' : ''
            }`}
            placeholder="Arcanasheet"
          />
          <p className="mt-1 text-xs text-warm-gray">
            Exibido na aba do navegador e nos e-mails enviados pela instância
          </p>
          {fieldErrors.instanceName && (
            <p className="mt-1 text-xs text-danger-ink">{fieldErrors.instanceName}</p>
          )}
        </div>

        {/* Enable Registration */}
        <div className="glass-panel p-4 bg-warm-amber/5">
          <div className="flex items-start gap-3">
            <input
              id="enableRegistration"
              type="checkbox"
              checked={data.enableRegistration}
              onChange={(e) =>
                setData({ ...data, enableRegistration: e.target.checked })
              }
              className="mt-1 h-4 w-4 text-accent-ink focus:ring-warm-amber border-warm-gray/30 rounded-sm"
            />
            <div className="flex-1">
              <label
                htmlFor="enableRegistration"
                className="block text-sm font-medium text-brand-ink cursor-pointer"
              >
                Permitir cadastro público
              </label>
              <p className="mt-1 text-xs text-stone-gray">
                Permite que qualquer pessoa crie uma conta nesta instância. Você pode alterar
                isso depois nas configurações do sistema.
              </p>
              <p className="mt-2 text-xs text-accent-ink font-medium">
                ⚠️ Recomendado: mantenha desativado em instâncias privadas
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================
// Step 4: Review
// ============================================

interface Step4Props {
  adminData: AdminAccountData;
  systemConfig: SystemConfigData;
}

function Step4Review({ adminData, systemConfig }: Step4Props) {
  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold text-brand-ink mb-2">
          Revisar e Confirmar
        </h2>
        <p className="text-sm text-stone-gray">
          Revise suas configurações antes de concluir a configuração inicial
        </p>
      </div>

      <div className="space-y-4">
        {/* Admin Account */}
        <div className="glass-panel p-4 bg-moss-green/5">
          <h3 className="font-semibold text-brand-ink mb-3 flex items-center gap-2">
            <Shield className="w-5 h-5" />
            Conta de Administrador
          </h3>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-warm-gray">Nome de exibição:</dt>
              <dd className="text-brand-ink font-medium">{adminData.displayName}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-warm-gray">E-mail:</dt>
              <dd className="text-brand-ink font-medium">{adminData.email}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-warm-gray">Senha:</dt>
              <dd className="text-stone-gray">••••••••••••</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-warm-gray">Token de configuração:</dt>
              <dd className="text-stone-gray">Informado</dd>
            </div>
          </dl>
        </div>

        {/* System Configuration */}
        <div className="glass-panel p-4 bg-warm-amber/5">
          <h3 className="font-semibold text-brand-ink mb-3 flex items-center gap-2">
            <Settings className="w-5 h-5" />
            Configuração do Sistema
          </h3>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-warm-gray">Nome da instância:</dt>
              <dd className="text-brand-ink font-medium">{systemConfig.instanceName}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-warm-gray">Cadastro público:</dt>
              <dd
                className={`font-medium ${
                  systemConfig.enableRegistration ? 'text-accent-ink' : 'text-stone-gray'
                }`}
              >
                {systemConfig.enableRegistration ? 'Ativado' : 'Desativado'}
              </dd>
            </div>
          </dl>
        </div>

        {/* Confirmation Message */}
        <div className="glass-panel p-4 border-2 border-moss-green/30">
          <p className="text-sm text-stone-gray text-center">
            Clique em <span className="font-medium text-brand-ink">Concluir configuração</span> para
            criar sua conta de administrador e finalizar a instalação. Você será conectado
            automaticamente e redirecionado para o painel.
          </p>
        </div>
      </div>
    </div>
  );
}
