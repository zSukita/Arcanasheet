import { useEffect, useState } from 'react';
import {
  Shield,
  BookOpen,
  Sparkles,
  Timer,
  Search,
  Copy,
  RefreshCw,
  Play,
  Pause,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import SlideOver, { SlideOverClose, SlideOverTitle } from '@/components/ui/SlideOver';
import { Button } from '@/components/ui';
import { useToast } from '@/contexts/ToastContext';
import { useWebSocket } from '@/contexts/WebSocketContext';
import { playTurnAlertSound, SOUNDBOARD_EFFECTS } from '@/utils/tabletopSounds';

interface GmScreenDrawerProps {
  open: boolean;
  onClose: () => void;
}

type TabKey = 'conditions' | 'generator' | 'sounds' | 'timer';

const CONDITIONS: Array<{ name: string; effect: string }> = [
  { name: 'Agarrado', effect: 'Deslocamento vira 0. Termina se quem agarra ficar incapacitado ou for afastado.' },
  { name: 'Amedrontado', effect: 'Desvantagem em testes e ataques enquanto enxergar a fonte do medo; não pode se aproximar dela.' },
  { name: 'Atordoado', effect: 'Incapacitado, não se move e fala com dificuldade. Falha em testes de Força e Destreza; ataques contra têm vantagem.' },
  { name: 'Caído', effect: 'Só pode rastejar ou gastar metade do deslocamento para levantar. Ataques corpo a corpo têm vantagem; à distância têm desvantagem.' },
  { name: 'Cego', effect: 'Falha em testes que exijam visão. Ataques contra têm vantagem; seus ataques têm desvantagem.' },
  { name: 'Envenenado', effect: 'Desvantagem em jogadas de ataque e testes de atributo.' },
  { name: 'Exausto', effect: 'Penalidade cumulativa em testes, deslocamento reduzido e risco de morte nos níveis mais altos.' },
  { name: 'Incapacitado', effect: 'Não pode realizar ações nem reações.' },
  { name: 'Inconsciente', effect: 'Incapacitado, cai no chão e solta o que segura. Ataques a até 1,5m são críticos automáticos.' },
  { name: 'Invisível', effect: 'Impossível de ver sem sentido especial. Seus ataques têm vantagem; ataques contra têm desvantagem.' },
  { name: 'Paralisado', effect: 'Incapacitado, não se move nem fala. Falha em Força/Destreza; ataques corpo a corpo são críticos automáticos.' },
  { name: 'Petrificado', effect: 'Transformado em pedra. Resistência a todo dano, imune a veneno/doença e falha em Força/Destreza.' },
  { name: 'Surdo', effect: 'Não ouve e falha automaticamente em testes que dependam exclusivamente de audição.' },
];

const STANDARD_CDS = [
  { label: 'Muito Fácil', cd: '5' },
  { label: 'Fácil', cd: '10' },
  { label: 'Médio', cd: '15' },
  { label: 'Difícil', cd: '20' },
  { label: 'Muito Difícil', cd: '25' },
  { label: 'Quase Impossível', cd: '30' },
];

const ORDEM_DT = [
  { label: 'Fácil / Comum', dt: '10–15' },
  { label: 'Médio / Tenso', dt: '20' },
  { label: 'Difícil / Paranormal', dt: '25' },
  { label: 'Extremo / Chefe', dt: '30+' },
];

const FANTASY_FIRST = ['Aldric', 'Lyra', 'Thoren', 'Mirela', 'Kael', 'Soren', 'Elara', 'Dorian', 'Bram', 'Isolde', 'Rowan', 'Vaelen'];
const FANTASY_LAST = ['Valeforte', 'Sombraverde', 'Ferrobranco', 'Corvodourado', 'Pedrafria', 'Alvorada', 'Luaralto', 'Cinzagris'];
const MODERN_FIRST = ['Camila', 'Rafael', 'Henrique', 'Beatriz', 'Thiago', 'Mariana', 'Bruno', 'Helena', 'Diego', 'Fernanda', 'Gustavo', 'Larissa'];
const MODERN_LAST = ['Mendes', 'Carvalho', 'Azevedo', 'Rocha', 'Nogueira', 'Cavalcante', 'Tavares', 'Peixoto', 'Alencar', 'Moreira'];
const TAVERN_ADJ = ['Javali', 'Corvo', 'Lanterna', 'Cálice', 'Dragão', 'Estrela', 'Lobo', 'Chave', 'Âncora', 'Espada'];
const TAVERN_NOUN = ['Dourado', 'Cansado', 'Nebuloso', 'de Prata', 'Esquecido', 'Vermelho', 'da Encruzilhada', 'Sombrio', 'Errante', 'Antigo'];
const PLOT_HOOKS = [
  'Um mensageiro ferido cai diante do grupo repetindo o mesmo nome e entrega um medalhão quente ao toque.',
  'Os sinos da capela local começam a badalar fora de hora — e apenas os personagens parecem ouvir.',
  'Um mercador oferece o dobro do valor se a escolta não abrir a caixa lacrada de ferro sob nenhuma hipótese.',
  'Rastros de botas pesadas terminam bruscamente no meio da estrada, cercados por um cheiro forte de ozônio.',
  'Uma carta anônima marca um encontro à meia-noite no local mais perigoso da cidade, com um segredo do passado de um jogador.',
  'Os animais da vila ficam completamente silenciosos poucos segundos antes de uma névoa gelada invadir a praça.',
];

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export default function GmScreenDrawer({ open, onClose }: GmScreenDrawerProps) {
  const { showToast } = useToast();
  const { socket } = useWebSocket();
  const [tab, setTab] = useState<TabKey>('conditions');
  const [search, setSearch] = useState('');

  // Generator state
  const [fantasyName, setFantasyName] = useState(() => `${pick(FANTASY_FIRST)} ${pick(FANTASY_LAST)}`);
  const [modernName, setModernName] = useState(() => `${pick(MODERN_FIRST)} ${pick(MODERN_LAST)}`);
  const [tavernName, setTavernName] = useState(() => `A Taverna do ${pick(TAVERN_ADJ)} ${pick(TAVERN_NOUN)}`);
  const [plotHook, setPlotHook] = useState(() => pick(PLOT_HOOKS));

  // Timer state
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playTurnAlertSound();
          showToast('Tempo esgotado!', 'info');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, showToast]);

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast('Copiado!', 'success');
    } catch {
      showToast('Não foi possível copiar.', 'error');
    }
  };

  const filteredConditions = CONDITIONS.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return c.name.toLowerCase().includes(q) || c.effect.toLowerCase().includes(q);
  });

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <SlideOver
      open={open}
      onClose={onClose}
      className="flex flex-col w-full max-w-md bg-parchment border-l border-brand/20 shadow-2xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-brand/15 bg-surface/60">
        <div className="flex items-center gap-2.5">
          <Shield className="w-5 h-5 text-brand-ink" aria-hidden="true" />
          <SlideOverTitle className="text-lg font-bold text-ink">Escudo do Mestre</SlideOverTitle>
        </div>
        <SlideOverClose className="p-2 rounded-lg hover:bg-brand/10 text-ink-secondary hover:text-ink transition-colors" />
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-4 gap-1 p-2 border-b border-brand/15 bg-surface/30">
        {(
          [
            { key: 'conditions', label: 'Regras', icon: BookOpen },
            { key: 'generator', label: 'Gerador', icon: Sparkles },
            { key: 'sounds', label: 'Sons', icon: Volume2 },
            { key: 'timer', label: 'Timer', icon: Timer },
          ] as const
        ).map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`h-9 rounded-lg inline-flex items-center justify-center gap-1.5 text-sm font-medium transition-colors ${
              tab === key
                ? 'bg-brand text-brand-text shadow-xs'
                : 'text-ink-secondary hover:text-ink hover:bg-surface'
            }`}
          >
            <Icon className="w-4 h-4" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {tab === 'conditions' && (
          <>
            {/* Quick CD Table */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-brand-ink">
                Dificuldades Padrão (CD)
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {STANDARD_CDS.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-surface/70 border border-brand/10 text-sm"
                  >
                    <span className="text-ink-secondary">{row.label}</span>
                    <strong className="text-ink font-mono">{row.cd}</strong>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-brand-ink">
                Ordem Paranormal (DT Rápida)
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {ORDEM_DT.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-surface/70 border border-brand/10 text-sm"
                  >
                    <span className="text-ink-secondary truncate">{row.label}</span>
                    <strong className="text-ink font-mono shrink-0">{row.dt}</strong>
                  </div>
                ))}
              </div>
            </div>

            {/* Conditions search */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-brand-ink">
                Condições (PT-BR)
              </h3>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-ink-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar condição..."
                  className="w-full h-9 pl-9 pr-3 rounded-lg border border-ink-muted/30 bg-paper text-sm text-ink focus:outline-hidden focus:ring-2 focus:ring-brand"
                />
              </div>
              <div className="space-y-2">
                {filteredConditions.map((c) => (
                  <div key={c.name} className="rounded-lg bg-surface/70 border border-brand/10 p-3">
                    <p className="text-sm font-bold text-ink">{c.name}</p>
                    <p className="text-[13px] text-ink-secondary mt-0.5 leading-snug">{c.effect}</p>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === 'generator' && (
          <div className="space-y-4">
            {[
              {
                label: 'NPC de Fantasia',
                value: fantasyName,
                onRoll: () => setFantasyName(`${pick(FANTASY_FIRST)} ${pick(FANTASY_LAST)}`),
              },
              {
                label: 'NPC Moderno / Ordem Paranormal',
                value: modernName,
                onRoll: () => setModernName(`${pick(MODERN_FIRST)} ${pick(MODERN_LAST)}`),
              },
              {
                label: 'Nome de Taverna / Local',
                value: tavernName,
                onRoll: () => setTavernName(`A Taverna do ${pick(TAVERN_ADJ)} ${pick(TAVERN_NOUN)}`),
              },
              {
                label: 'Gancho Rápido de Cena',
                value: plotHook,
                onRoll: () => setPlotHook(pick(PLOT_HOOKS)),
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-brand/15 bg-surface/70 p-4 space-y-2.5"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-brand-ink">
                  {item.label}
                </p>
                <p className="text-sm text-ink font-medium leading-relaxed">{item.value}</p>
                <div className="flex items-center gap-2 pt-1">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={item.onRoll}
                    icon={RefreshCw}
                    className="h-8 px-3 text-xs"
                  >
                    Sortear
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => copyText(item.value)}
                    icon={Copy}
                    className="h-8 px-3 text-xs"
                  >
                    Copiar
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'sounds' && (
          <div className="space-y-4">
            <p className="text-[13px] text-ink-secondary">
              Clique em um efeito para tocar imediatamente para todos os jogadores conectados na mesa (respeita o botão de mudo individual).
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {SOUNDBOARD_EFFECTS.map((sfx) => (
                <button
                  key={sfx.id}
                  type="button"
                  onClick={() => {
                    if (!socket) {
                      showToast('Conecte-se à mesa para disparar efeitos.', 'error');
                      return;
                    }
                    socket.emitSoundboardPlay(sfx.id);
                  }}
                  className="flex flex-col items-start gap-1 rounded-xl border border-brand/20 bg-surface/70 hover:bg-brand/15 hover:border-brand/40 p-3 text-left transition-colors tap-feedback"
                >
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink">
                    <Volume2 className="w-4 h-4 text-brand-ink shrink-0" aria-hidden="true" />
                    {sfx.label}
                  </span>
                  <span className="text-[11px] font-medium uppercase tracking-wide text-ink-secondary">
                    {sfx.category}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'timer' && (
          <div className="space-y-6 text-center py-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-ink">
                Cronômetro de Cena
              </p>
              <p className="text-5xl font-bold font-mono text-ink tracking-wider tabular-nums py-4">
                {mm}:{ss}
              </p>
            </div>

            <div className="flex items-center justify-center gap-2 flex-wrap">
              {[60, 300, 600, 900].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    setRunning(false);
                    setSecondsLeft(sec);
                  }}
                  className="px-3 h-9 rounded-lg border border-brand/20 bg-surface text-sm font-medium text-ink hover:bg-brand/15 transition-colors"
                >
                  {sec / 60} min
                </button>
              ))}
            </div>

            <div className="flex items-center justify-center gap-3">
              <Button
                type="button"
                onClick={() => setRunning((r) => !r)}
                disabled={secondsLeft === 0}
                icon={running ? Pause : Play}
              >
                {running ? 'Pausar' : 'Iniciar'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setRunning(false);
                  setSecondsLeft(300);
                }}
                icon={RotateCcw}
              >
                Resetar
              </Button>
            </div>
          </div>
        )}
      </div>
    </SlideOver>
  );
}
