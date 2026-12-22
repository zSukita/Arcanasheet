// ============================================
// Sign-in Panel
//
// How people sign in to this instance: with a password, through an OpenID
// Connect provider, or both. Sends only what changed, with the administrator's
// password.
// ============================================

import { useEffect, useId, useState } from 'react';
import { Loader2, LogIn } from 'lucide-react';
import { api } from '@/services/api';
import { apiErrorMessage } from '@/utils/errors';
import Button from '@/components/ui/Button';
import Field from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import CurrentPasswordInput from '@/components/profile/CurrentPasswordInput';
import CurrentPasswordLabel from '@/components/profile/CurrentPasswordLabel';
import type { AdminSignIn, SignInSettings } from '@/types';

type Key = keyof SignInSettings;
type TextKey = { [K in Key]: SignInSettings[K] extends string ? K : never }[Key];
type FlagKey = { [K in Key]: SignInSettings[K] extends boolean ? K : never }[Key];

const PINNED = 'Definido por variável de ambiente.';

/** What the panel calls each setting. */
const LABELS: Record<Key | 'clientSecret' | 'currentPassword', string> = {
  passwordSignIn: 'Login com senha',
  openidEnabled: 'OpenID Connect',
  issuerUrl: 'URL do emissor (Issuer URL)',
  clientId: 'ID do cliente (Client ID)',
  clientSecret: 'Segredo do cliente (Client Secret)',
  buttonText: 'Texto do botão',
  tokenIssuer: 'Emissor do token (Token Issuer)',
  authorizationEndpoint: 'Endpoint de autorização',
  tokenEndpoint: 'Endpoint de token',
  userinfoEndpoint: 'Endpoint de informações do usuário (Userinfo)',
  jwksUri: 'URI JWKS',
  autoRegister: 'Criar contas automaticamente',
  matchBy: 'Vincular contas existentes por e-mail',
  skipTwoFactor: 'Delegar autenticação de dois fatores ao provedor',
  autoLaunch: 'Pular a página de login do Arcanasheet',
  groupsClaim: 'Nome da lista de grupos',
  adminGroup: 'Grupo de administradores',
  userGroup: 'Grupo de usuários',
  permissionsClaim: 'Nome da lista de permissões',
  currentPassword: 'Senha atual',
};

/** The settings in the Endpoints section, which Autopopulate opens when it fills one. */
const ENDPOINT_KEYS: Key[] = ['tokenIssuer', 'authorizationEndpoint', 'tokenEndpoint', 'userinfoEndpoint', 'jwksUri'];

/** A refusal that begins with a setting's key, as the server names it, said by the setting's label. */
function byLabel(message: string): string {
  const [key, ...rest] = message.split(': ');
  return rest.length > 0 && Object.prototype.hasOwnProperty.call(LABELS, key) ? `${LABELS[key as keyof typeof LABELS]}: ${rest.join(': ')}` : message;
}

export default function SignInPanel() {
  const [data, setData] = useState<AdminSignIn | null>(null);
  const [draft, setDraft] = useState<Partial<SignInSettings>>({});
  const [clientSecret, setClientSecret] = useState('');
  const [password, setPassword] = useState('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  // What Autopopulate did, said beside its button: the fields it filled lie in
  // Endpoints, which is closed, so nothing on screen changed by itself.
  const [discovered, setDiscovered] = useState<{ filled: string } | { failed: string } | null>(null);
  const [endpointsOpen, setEndpointsOpen] = useState(false);
  const passwordId = useId();

  useEffect(() => {
    const load = async () => {
      try {
        setData(await api.getAdminSignIn());
      } catch (err) {
        setError(apiErrorMessage(err) || 'Falha ao carregar as configurações de login');
      }
    };
    void load();
  }, []);

  if (!data) return error ? <p role="alert" className="text-sm text-danger-ink">{error}</p> : <Loader2 className="w-5 h-5 animate-spin" aria-label="Carregando" />;

  const form = { ...data.settings, ...draft };
  const pinned = (key: string) => data.pinned.includes(key);
  const set = (changes: Partial<SignInSettings>) => {
    setSaved(false);
    setDraft((prev) => ({ ...prev, ...changes }));
  };
  const changes = Object.fromEntries(Object.entries(draft).filter(([key, value]) => value !== data.settings[key as Key]));
  const passwordStaysOn = data.settings.passwordSignIn && !data.canTurnOffPasswordSignIn;
  const nothing = clientSecret === '' && Object.keys(changes).length === 0;

  const run = async (work: () => Promise<void>, failed: string) => {
    setWorking(true);
    setError('');
    setSaved(false);
    try {
      await work();
    } catch (err) {
      setError(byLabel(apiErrorMessage(err) ?? '') || failed);
    } finally {
      setWorking(false);
    }
  };

  const save = () => run(async () => {
    setData(await api.updateAdminSignIn({
      ...changes,
      ...(clientSecret !== '' && { clientSecret }),
      currentPassword: password,
    }));
    setDraft({});
    setClientSecret('');
    setPassword('');
    setDiscovered(null);
    setSaved(true);
  }, 'Falha ao salvar as configurações de login');

  const autopopulate = async () => {
    setWorking(true);
    setDiscovered(null);
    try {
      const found = await api.discoverSignInProvider(form.issuerUrl);
      const changed = Object.fromEntries(
        Object.entries(found).filter(([key, value]) => !pinned(key) && value !== form[key as Key])
      ) as Partial<SignInSettings>;
      set(changed);
      const labels = (Object.keys(changed) as Key[]).map((key) => LABELS[key]);
      setDiscovered({ filled: labels.join(', ') });
      if (ENDPOINT_KEYS.some((key) => key in changed)) setEndpointsOpen(true);
    } catch (err) {
      setDiscovered({ failed: byLabel(apiErrorMessage(err) ?? '') || 'Falha ao ler as configurações do provedor' });
    } finally {
      setWorking(false);
    }
  };

  const text = (key: TextKey, hint?: string, placeholder?: string) => (
    <Field label={LABELS[key]} hint={pinned(key) ? PINNED : hint}>
      {(props) => <Input {...props} value={form[key]} placeholder={placeholder} disabled={pinned(key)} onChange={(e) => set({ [key]: e.target.value })} />}
    </Field>
  );
  const flag = (key: FlagKey, hint: string, locked = false) => (
    <label className="flex items-start gap-3 text-sm">
      <input type="checkbox" className="mt-1" checked={form[key]} disabled={locked || pinned(key)} onChange={(e) => set({ [key]: e.target.checked })} />
      <span>
        <span className="font-medium text-stone-gray">{LABELS[key]}</span>
        <span className="block text-xs text-warm-gray">{pinned(key) ? PINNED : hint}</span>
      </span>
    </label>
  );

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <h3 className="text-sm font-semibold text-brand-ink flex items-center gap-2">
        <LogIn className="w-4 h-4" aria-hidden="true" /> Login
      </h3>

      {flag(
        'passwordSignIn',
        passwordStaysOn
          ? `Para desativar esta opção, primeiro ${data.openidReady ? '' : 'configure o OpenID Connect abaixo, '}conecte sua conta no seu perfil, saia e entre novamente pelo provedor para confirmar que funciona.`
          : 'Permite que os usuários façam login com e-mail e senha.',
        passwordStaysOn
      )}
      {flag('openidEnabled', 'Permite que os usuários façam login através do seu próprio provedor de identidade.')}

      {form.openidEnabled && (
        <>
          <fieldset className="space-y-4 border-t border-warm-gray/20 pt-4">
            <legend className="text-sm font-semibold text-brand-ink">Provedor</legend>
            {text('issuerUrl', 'Ou o endereço completo do documento de descoberta (discovery document).', 'https://id.exemplo.com')}
            <Button type="button" variant="secondary" disabled={working || form.issuerUrl === ''} onClick={() => void autopopulate()}>Preencher automaticamente</Button>
            {discovered && 'failed' in discovered && <p role="alert" className="text-sm text-danger-ink">{discovered.failed}</p>}
            {discovered && 'filled' in discovered && (
              <p role="status" className="text-sm text-success-ink">
                {discovered.filled === ''
                  ? 'Seu provedor não forneceu nenhuma informação que já não estivesse preenchida.'
                  : `Preenchido a partir do provedor: ${discovered.filled}. Revise os campos e salve para manter.`}
              </p>
            )}
            {text('clientId')}
            <Field label={LABELS.clientSecret} hint={pinned('clientSecret') ? PINNED : data.clientSecretSet ? 'Salvo. Informe um novo valor para substituir.' : 'Armazenado de forma criptografada.'}>
              {(props) => (
                <Input {...props} type="password" autoComplete="off" value={clientSecret} disabled={pinned('clientSecret')} onChange={(e) => setClientSecret(e.target.value)} />
              )}
            </Field>
            {text('buttonText', 'Texto exibido no botão da página de login.', 'Entrar com seu provedor')}
            <p className="text-sm text-stone-gray">
              URI de redirecionamento, para cadastrar no provedor:{' '}
              <code className="font-mono text-xs break-all">{data.redirectUri}</code>
            </p>
            <details className="space-y-4" open={endpointsOpen} onToggle={(e) => setEndpointsOpen(e.currentTarget.open)}>
              <summary className="text-sm text-brand-ink cursor-pointer">Endpoints</summary>
              <p className="text-xs text-warm-gray">Qualquer campo deixado em branco será obtido do provedor a cada acesso.</p>
              {text('tokenIssuer', 'O valor de "iss" nos tokens do provedor, quando diferir da URL do emissor.')}
              {text('authorizationEndpoint')}
              {text('tokenEndpoint')}
              {text('userinfoEndpoint')}
              {text('jwksUri')}
            </details>
          </fieldset>

          <fieldset className="space-y-4 border-t border-warm-gray/20 pt-4">
            <legend className="text-sm font-semibold text-brand-ink">Contas</legend>
            {flag('autoRegister', 'Quem ainda não tiver conta receberá uma no primeiro acesso. A opção Exigir aprovação do administrador continua valendo.')}
            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={form.matchBy === 'email'}
                disabled={pinned('matchBy')}
                onChange={(e) => set({ matchBy: e.target.checked ? 'email' : 'none' })}
              />
              <span>
                <span className="font-medium text-stone-gray">{LABELS.matchBy}</span>
                <span className="block text-xs text-warm-gray">
                  {pinned('matchBy')
                    ? PINNED
                    : 'Apenas para endereços que o provedor informa como verificados. Sem isso, os usuários podem conectar a própria conta no perfil. Uma conta vinculada perde sua senha, configurações de dois fatores e chaves de API, e o usuário não poderá mais alterar o próprio e-mail. Contas de administradores nunca são vinculadas assim: administradores conectam as suas pelo perfil.'}
                </span>
              </span>
            </label>
            {flag('skipTwoFactor', 'Usuários autenticados pelo provedor não precisarão informar um código do Arcanasheet. Ative apenas se o provedor já exigir segundo fator para todos.')}
            {flag('autoLaunch',
              `Os usuários são levados diretamente ao seu provedor para fazer login. Após sair, aquele navegador exibe a página do Arcanasheet até alguém entrar novamente, evitando login automático imediato. Se precisar da página do Arcanasheet, como para entrar com senha, acesse ${window.location.origin}/auth/login?autoLaunch=0`
            )}
            <details className="space-y-4" open={data.settings.groupsClaim !== '' || data.settings.permissionsClaim !== ''}>
              <summary className="text-sm text-brand-ink cursor-pointer">Usar grupos do provedor (opcional)</summary>
              <p className="text-xs text-warm-gray">
                Na maioria dos casos, deixe em branco e gerencie administradores e permissões no Arcanasheet, na aba Usuários. Use isto apenas se o seu provedor já organizar pessoas em grupos.
              </p>
              {text('groupsClaim', 'Como o provedor chama a lista de grupos do usuário ("groups claim"), geralmente: groups. Ao preencher, dois novos campos aparecem abaixo: Grupo de administradores e Grupo de usuários. Apenas quem estiver em um desses grupos poderá entrar.')}
              {form.groupsClaim !== '' && (
                <>
                  {text('adminGroup', 'Todos neste grupo são administradores do Arcanasheet. Se ficar vazio, os grupos não tornam ninguém administrador.')}
                  {text('userGroup', 'Todos neste grupo podem entrar como usuários comuns.', 'user')}
                  <p className="text-xs text-warm-gray">A cada login, os grupos definem novamente o papel, substituindo o que foi definido manualmente em Usuários.</p>
                </>
              )}
              {text('permissionsClaim', 'Use apenas se configurou o provedor para informar quem pode usar chaves de API, gerenciar recursos globais e editar modelos ("permissions claim"). Quando preenchido, quem não tiver nada informado não poderá entrar, exceto administradores.')}
            </details>
          </fieldset>
        </>
      )}

      {!nothing && (
        <div>
          <CurrentPasswordLabel htmlFor={passwordId} className="block text-sm font-semibold text-ink mb-2">Senha atual</CurrentPasswordLabel>
          <CurrentPasswordInput id={passwordId} value={password} onValue={setPassword} className="input-cozy w-full" disabled={working} />
        </div>
      )}
      {error && <p role="alert" className="text-sm text-danger-ink">{error}</p>}
      {saved && <p role="status" className="text-sm text-success-ink">Configurações de login salvas.</p>}
      <Button type="submit" disabled={working || nothing || password === ''}>Salvar configurações de login</Button>
    </form>
  );
}
