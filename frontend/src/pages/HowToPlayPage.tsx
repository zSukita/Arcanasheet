import { useState } from 'react';
import { Link } from 'react-router';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  Crown,
  Dices,
  Headphones,
  Keyboard,
  Map as MapIcon,
  MessageSquare,
  Shield,
  Smartphone,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useInstalledSystems } from '@/hooks/useInstalledSystems';
import { groupedOfferedSystems } from '@/game-systems/registry';
import { DISCORD_INVITE_URL } from '@/constants/community';
import { cn } from '@/utils/cn';
import Button from '@/components/ui/Button';

type GuideTab = 'start' | 'player' | 'gm' | 'mobile';

const TABS: Array<{ id: GuideTab; label: string; icon: typeof Compass }> = [
  { id: 'start', label: 'Começar', icon: Compass },
  { id: 'player', label: 'Jogador', icon: User },
  { id: 'gm', label: 'Mestre (GM)', icon: Crown },
  { id: 'mobile', label: 'Celular e Atalhos', icon: Smartphone },
];

const SHORTCUTS = [
  { keys: 'Setas', does: 'Move o token selecionado (1 quadrado)' },
  { keys: 'Shift + Setas', does: 'Move 5 quadrados de uma vez' },
  { keys: '[  /  ]', does: 'Gira o token selecionado' },
  { keys: ',  /  .', does: 'Alterna entre seus tokens no mapa' },
  { keys: 'Enter', does: 'Abre o menu do token selecionado' },
  { keys: 'Esc', does: 'Solta o token ou fecha a janela aberta' },
  { keys: 'Tab', does: 'Faz um Ping no mapa para todos verem' },
  { keys: '?', does: 'Exibe a lista completa de atalhos' },
];

export default function HowToPlayPage() {
  const { authenticated } = useAuth();
  useInstalledSystems();
  const { builtIn: builtInSystems, packages: installedPackages, flexibleLabel } = groupedOfferedSystems();
  const activeSystems = [...builtInSystems, ...installedPackages];
  const [activeTab, setActiveTab] = useState<GuideTab>('start');

  return (
    <div className="min-h-page flex flex-col">
      {/* Header */}
      <header className="border-b border-brand/15 bg-parchment/85 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to={authenticated ? '/dashboard' : '/'}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-ink-secondary hover:text-ink hover:bg-surface/70 transition-colors tap-feedback shrink-0"
              aria-label={authenticated ? 'Voltar ao Painel' : 'Voltar ao início'}
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </Link>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-brand-ink font-heading truncate">
                Como Jogar
              </h1>
              <p className="text-[13px] text-ink-secondary truncate">
                Guia rápido do Arcanasheet para jogadores e mestres
              </p>
            </div>
          </div>

          <a
            href={DISCORD_INVITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-3.5 inline-flex items-center gap-2 rounded-lg text-[13px] font-semibold bg-brand/10 hover:bg-brand/20 text-brand-ink border border-brand/25 transition-colors shrink-0 tap-feedback"
          >
            <Headphones className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Discord</span>
          </a>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Tab Bar */}
        <div
          role="tablist"
          aria-label="Seções do tutorial"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
        >
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(id)}
                className={cn(
                  'min-h-[44px] px-4 rounded-full border text-[13px] inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors tap-feedback',
                  active
                    ? 'bg-brand text-brand-text border-brand font-semibold'
                    : 'bg-surface/80 text-ink-secondary border-brand/20 hover:text-ink hover:border-brand/40 font-medium'
                )}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab: Começar */}
        {activeTab === 'start' && (
          <div role="tabpanel" className="space-y-4">
            <section className="glass-panel p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-brand/15 text-brand-ink">
                  <Sparkles className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-lg sm:text-xl font-semibold text-brand-ink">
                    1. Crie sua conta em menos de 1 minuto
                  </h2>
                  <p className="text-[13px] text-ink-secondary">
                    Funciona direto no navegador — computador, tablet ou celular.
                  </p>
                </div>
              </div>
              <ol className="space-y-2.5 text-sm sm:text-base text-ink list-decimal list-inside">
                <li>
                  Clique em <strong>Entrar na Mesa</strong> e depois em <strong>Criar conta</strong>.
                </li>
                <li>
                  Escolha seu <strong>Nome de exibição</strong> (é por esse nome que o Mestre vai te convidar), e-mail e senha.
                </li>
                <li>
                  Em <strong>Perfil → Aparência</strong>, escolha entre <strong>16 temas</strong> claros e escuros e sua fonte favorita.
                </li>
              </ol>
            </section>

            <section className="glass-panel p-5 sm:p-6 space-y-3">
              <h2 className="text-lg font-semibold text-brand-ink">
                Sistemas prontos para jogar
              </h2>
              <p className="text-sm text-ink-secondary">
                A plataforma já inclui fichas, modelos e criaturas configuradas para:
              </p>
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-ink-secondary mr-1">
                    Ativos:
                  </span>
                  {activeSystems.map((sys) => (
                    <span
                      key={sys.id}
                      className="px-3 py-1 rounded-full text-[13px] font-medium bg-brand/10 text-brand-ink border border-brand/25"
                    >
                      {sys.label}
                    </span>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-ink-secondary mr-1">
                    Opção genérica:
                  </span>
                  <span className="px-3 py-1 rounded-full text-[13px] font-medium bg-surface/60 text-ink-secondary border border-dashed border-ink-muted/40">
                    {flexibleLabel}
                  </span>
                </div>
              </div>
            </section>

            <section className="glass-panel p-5 sm:p-6 space-y-3">
              <h2 className="text-lg font-semibold text-brand-ink">
                3 aventuras prontas para começar hoje
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {[
                  { title: 'As Catacumbas do Javali Dourado', sys: '5E (SRD 5.1) · 4 mapas · 4 heróis' },
                  { title: 'Eco no Subsolo', sys: 'Ordem Paranormal · 3 mapas · 3 agentes' },
                  { title: 'A Torre da Névoa Rubra', sys: 'Tormenta20 · 3 mapas · 3 heróis' },
                ].map((adv) => (
                  <div
                    key={adv.title}
                    className="p-4 rounded-xl bg-surface/70 border border-brand/15 space-y-1"
                  >
                    <p className="text-sm font-semibold text-brand-ink">{adv.title}</p>
                    <p className="text-[13px] text-ink-secondary">{adv.sys}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* Tab: Jogador */}
        {activeTab === 'player' && (
          <div role="tabpanel" className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="glass-panel p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2.5 text-brand-ink">
                <Users className="w-5 h-5" aria-hidden="true" />
                <h2 className="text-lg font-semibold">Criando seu personagem</h2>
              </div>
              <ul className="space-y-2 text-sm text-ink list-disc list-inside">
                <li>
                  <strong>Jeito rápido:</strong> abra <strong>Modelos</strong>, escolha um personagem pronto do seu sistema e clique em <strong>Copiar para meus personagens</strong>.
                </li>
                <li>
                  <strong>Do zero:</strong> abra <strong>Personagens → Criar Personagem</strong> e personalize tudo.
                </li>
                <li>
                  Use a <strong>barra de abas fixa no topo da ficha</strong> para pular direto entre atributos, perícias, combate e inventário.
                </li>
              </ul>
            </section>

            <section className="glass-panel p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2.5 text-brand-ink">
                <MapIcon className="w-5 h-5" aria-hidden="true" />
                <h2 className="text-lg font-semibold">Entrando e movendo seu token</h2>
              </div>
              <ul className="space-y-2 text-sm text-ink list-disc list-inside">
                <li>
                  Passe seu <strong>Nome de exibição</strong> ao Mestre e aceite o convite em <strong>Convites Pendentes</strong> no Painel.
                </li>
                <li>
                  <strong>No PC:</strong> clique uma vez no token para pegá-lo e clique no quadrado de destino para soltar (ou use as setas).
                </li>
                <li>
                  <strong>No celular:</strong> toque no token e depois no quadrado de destino, ou deslize com o dedo.
                </li>
                <li>
                  Clique em uma porta próxima para abri-la, ou use <strong>Tab</strong> para fazer um Ping no mapa.
                </li>
              </ul>
            </section>

            <section className="glass-panel p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2.5 text-brand-ink">
                <Dices className="w-5 h-5" aria-hidden="true" />
                <h2 className="text-lg font-semibold">Rolando dados em 1 toque</h2>
              </div>
              <ul className="space-y-2 text-sm text-ink list-disc list-inside">
                <li>
                  Na aba <strong>Dados</strong>, escolha <strong>Normal / Vant / Desv</strong>, ajuste o modificador (<strong>− +0 +</strong>) e toque no dado desejado.
                </li>
                <li>
                  Também aceita fórmulas como <code className="font-mono bg-surface px-1.5 py-0.5 rounded">1d20+5</code>, <code className="font-mono bg-surface px-1.5 py-0.5 rounded">4d6kh3</code> ou <code className="font-mono bg-surface px-1.5 py-0.5 rounded">6d6&gt;=5</code>.
                </li>
                <li>
                  Clique em <strong>+ Macros</strong> para salvar seus ataques favoritos, ou role direto clicando nos campos da sua ficha!
                </li>
                <li>
                  Rolagens públicas de <strong>20 Natural</strong> e <strong>1 Natural</strong> são anunciadas automaticamente no Discord.
                </li>
              </ul>
            </section>

            <section className="glass-panel p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2.5 text-brand-ink">
                <MessageSquare className="w-5 h-5" aria-hidden="true" />
                <h2 className="text-lg font-semibold">Chat, sussurros e voz</h2>
              </div>
              <ul className="space-y-2 text-sm text-ink list-disc list-inside">
                <li>
                  Na aba <strong>Chat</strong>, mude o destinatário para mandar <strong>sussurros privados</strong> ao Mestre ou outro jogador.
                </li>
                <li>
                  Para conversar por voz, clique no ícone de fone <strong>Discord</strong> no topo da mesa (ou em <strong>Mais → Discord (Voz)</strong> no celular) e entre em uma das salas de voz.
                </li>
              </ul>
            </section>
          </div>
        )}

        {/* Tab: Mestre */}
        {activeTab === 'gm' && (
          <div role="tabpanel" className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="glass-panel p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2.5 text-brand-ink">
                <Crown className="w-5 h-5" aria-hidden="true" />
                <h2 className="text-lg font-semibold">Campanha e convites</h2>
              </div>
              <ul className="space-y-2 text-sm text-ink list-disc list-inside">
                <li>
                  No Painel, clique em <strong>Criar Campanha</strong> e escolha nome e sistema.
                </li>
                <li>
                  Dentro da mesa, clique em <strong>Convidar Jogador</strong> e busque seus amigos pelo nome de exibição (com opção de avisar por e-mail).
                </li>
                <li>
                  Na aba <strong>Sessão</strong>, clique em <strong>Iniciar Sessão</strong> — um aviso com link direto é enviado automaticamente ao canal <strong>#avisos</strong> do Discord!
                </li>
              </ul>
            </section>

            <section className="glass-panel p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2.5 text-brand-ink">
                <MapIcon className="w-5 h-5" aria-hidden="true" />
                <h2 className="text-lg font-semibold">Mapas, paredes e luz dinâmica</h2>
              </div>
              <ul className="space-y-2 text-sm text-ink list-disc list-inside">
                <li>
                  Na <strong>Biblioteca de Mapas</strong>, troque o mapa ativo, importe imagens ou arquivos <strong>.uvtt</strong> (já com paredes e luzes), ou desenhe um mapa do zero.
                </li>
                <li>
                  Prepare um mapa em segredo enquanto os jogadores continuam no mapa atual.
                </li>
                <li>
                  Adicione paredes, portas, janelas, tochas e <strong>Névoa de Guerra</strong> — cada jogador só vê o que seu token enxerga.
                </li>
              </ul>
            </section>

            <section className="glass-panel p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2.5 text-brand-ink">
                <Shield className="w-5 h-5" aria-hidden="true" />
                <h2 className="text-lg font-semibold">Criaturas, NPCs e combate</h2>
              </div>
              <ul className="space-y-2 text-sm text-ink list-disc list-inside">
                <li>
                  Use a <strong>Biblioteca de Criaturas</strong> (mais de 340 criaturas prontas) para arrastar inimigos direto para o mapa.
                </li>
                <li>
                  Clique com o <strong>botão direito em qualquer token de NPC</strong> para rolar ataques, testes e dano direto da ficha.
                </li>
                <li>
                  Controle a ordem de turnos pela aba <strong>Iniciativa</strong> — o token da vez fica destacado para toda a mesa.
                </li>
              </ul>
            </section>

            <section className="glass-panel p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2.5 text-brand-ink">
                <Sparkles className="w-5 h-5" aria-hidden="true" />
                <h2 className="text-lg font-semibold">Atmosfera e áudio</h2>
              </div>
              <ul className="space-y-2 text-sm text-ink list-disc list-inside">
                <li>
                  Alterne o clima da cena (<em>Amanhecer, Dia, Entardecer, Noite</em>) e efeitos visuais (chuva, névoa, neve, folhas, faíscas).
                </li>
                <li>
                  Toque trilhas sonoras de taverna, masmorra ou combate sincronizadas automaticamente para todos os jogadores.
                </li>
              </ul>
            </section>
          </div>
        )}

        {/* Tab: Celular & Atalhos */}
        {activeTab === 'mobile' && (
          <div role="tabpanel" className="space-y-4">
            <section className="glass-panel p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2.5 text-brand-ink">
                <Smartphone className="w-5 h-5" aria-hidden="true" />
                <h2 className="text-lg font-semibold">Usando no celular (App PWA)</h2>
              </div>
              <ul className="space-y-2 text-sm text-ink list-disc list-inside">
                <li>
                  <strong>Android / Chrome:</strong> toque no botão <strong>Instalar App</strong> que aparece no Painel para abrir em tela cheia como aplicativo.
                </li>
                <li>
                  <strong>iPhone (Safari):</strong> toque em <strong>Compartilhar → Adicionar à Tela de Início</strong>.
                </li>
                <li>
                  <strong>Fora da mesa:</strong> navegue pela barra inferior (<em>Início · Fichas · Recursos · Modelos · Perfil</em>).
                </li>
                <li>
                  <strong>Dentro da mesa:</strong> use <em>Mapa · Chat · Dados · Iniciativa · Grupo · Mais</em>. Em <strong>Mais</strong> ficam Anotações, Sessão, Documentos, Atalhos, Discord (Voz) e ferramentas do Mestre.
                </li>
              </ul>
            </section>

            <section className="glass-panel p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2.5 text-brand-ink">
                <Keyboard className="w-5 h-5" aria-hidden="true" />
                <h2 className="text-lg font-semibold">Atalhos de teclado no mapa (PC)</h2>
              </div>
              <div className="overflow-x-auto -mx-2 px-2">
                <table className="w-full text-sm min-w-[380px]">
                  <thead>
                    <tr className="border-b border-brand/20 text-left text-ink-secondary">
                      <th className="py-2 pr-4 font-semibold">Tecla</th>
                      <th className="py-2 font-semibold">O que faz</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SHORTCUTS.map((row) => (
                      <tr key={row.keys} className="border-b border-brand/10 last:border-0">
                        <td className="py-2.5 pr-4 whitespace-nowrap">
                          <code className="font-mono text-[13px] px-2 py-0.5 rounded bg-surface border border-brand/20 text-brand-ink">
                            {row.keys}
                          </code>
                        </td>
                        <td className="py-2.5 text-ink">{row.does}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* Bottom CTA */}
        <section className="glass-panel p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-center sm:text-left">
            <h2 className="text-lg font-semibold text-brand-ink">Pronto para a sua próxima sessão?</h2>
            <p className="text-[13px] text-ink-secondary">
              Entre na plataforma ou junte-se ao nosso Discord para encontrar grupo.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 shrink-0">
            <a
              href={DISCORD_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-4 inline-flex items-center gap-2 rounded-lg text-[13px] font-semibold border border-brand/30 bg-surface hover:bg-brand/10 text-brand-ink transition-colors tap-feedback"
            >
              <Headphones className="w-4 h-4" aria-hidden="true" />
              Entrar no Discord
            </a>
            <Link to={authenticated ? '/dashboard' : '/auth/login'}>
              <Button className="min-h-[44px] px-5 inline-flex items-center gap-2 text-[13px] font-semibold tap-feedback">
                <span>{authenticated ? 'Ir para o Painel' : 'Entrar na Mesa'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
