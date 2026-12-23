import { useState } from 'react';
import {
  Dices,
  Flame,
  Heart,
  Moon,
  Music2,
  Shield,
  Sun,
  Swords,
  Wifi,
  Zap,
} from 'lucide-react';

interface PreviewToken {
  name: string;
  role: string;
  src: string;
  x: string;
  y: string;
  hpPct: number;
  ring: string;
  hpBar: string;
  hostile?: boolean;
}

interface PreviewScene {
  id: 'necromante' | 'taverna';
  label: string;
  mapTitle: string;
  vibe: 'Noite' | 'Dia';
  image: string;
  overlayStyle: React.CSSProperties;
  track: string;
  tokens: PreviewToken[];
  logs: { who: string; text: string; result: string; accent?: 'gold' | 'red' | 'emerald' }[];
}

const SCENES: PreviewScene[] = [
  {
    id: 'necromante',
    label: 'Câmara do Necromante (Iluminação Dinâmica)',
    mapTitle: 'Câmara do Necromante',
    vibe: 'Noite',
    image: '/preview/map-necromante.jpg',
    overlayStyle: {
      background:
        'radial-gradient(circle at 38% 60%, rgba(255, 190, 92, 0.22) 0%, rgba(12, 20, 18, 0.08) 28%, rgba(6, 12, 10, 0.72) 78%), ' +
        'radial-gradient(circle at 68% 36%, rgba(168, 85, 247, 0.22) 0%, transparent 32%)',
    },
    track: 'Combate Épico',
    tokens: [
      {
        name: 'Aldric',
        role: 'Guerreiro',
        src: '/preview/tok-guerreiro.jpg',
        x: '33%',
        y: '61%',
        hpPct: 100,
        ring: 'border-[#4ade80] shadow-[0_0_16px_rgba(74,222,128,0.45)]',
        hpBar: 'bg-[#4ade80]',
      },
      {
        name: 'Lyra',
        role: 'Maga',
        src: '/preview/tok-maga.jpg',
        x: '21%',
        y: '72%',
        hpPct: 86,
        ring: 'border-[#60a5fa] shadow-[0_0_14px_rgba(96,165,250,0.45)]',
        hpBar: 'bg-[#60a5fa]',
      },
      {
        name: 'Vex',
        role: 'Ladino',
        src: '/preview/tok-ladino.jpg',
        x: '46%',
        y: '48%',
        hpPct: 74,
        ring: 'border-[#facc15] shadow-[0_0_14px_rgba(250,204,21,0.4)]',
        hpBar: 'bg-[#facc15]',
      },
      {
        name: 'Thorin',
        role: 'Clérigo',
        src: '/preview/tok-clerigo.jpg',
        x: '36%',
        y: '78%',
        hpPct: 92,
        ring: 'border-[#e3be71] shadow-[0_0_14px_rgba(227,190,113,0.45)]',
        hpBar: 'bg-[#4ade80]',
      },
      {
        name: 'Malakor',
        role: 'Necromante',
        src: '/preview/tok-necromante.jpg',
        x: '70%',
        y: '34%',
        hpPct: 58,
        ring: 'border-red-500 shadow-[0_0_18px_rgba(239,68,68,0.6)]',
        hpBar: 'bg-red-500',
        hostile: true,
      },
    ],
    logs: [
      { who: 'Aldric', text: 'Espada Longa (Ataque)', result: '19 + 5 = 24', accent: 'gold' },
      { who: 'Lyra', text: 'Mísseis Mágicos', result: '3d4+3 = 11', accent: 'emerald' },
      { who: 'Malakor', text: 'Toque Necrótico', result: 'Falha (1)', accent: 'red' },
    ],
  },
  {
    id: 'taverna',
    label: 'Taverna do Javali Dourado',
    mapTitle: 'Taverna do Javali Dourado',
    vibe: 'Dia',
    image: '/preview/map-taverna.jpg',
    overlayStyle: {
      background:
        'radial-gradient(circle at 50% 45%, rgba(255, 206, 120, 0.16) 0%, rgba(12, 20, 18, 0.05) 55%, rgba(8, 14, 12, 0.48) 100%)',
    },
    track: 'Taverna Aconchegante',
    tokens: [
      {
        name: 'Aldric',
        role: 'Guerreiro',
        src: '/preview/tok-guerreiro.jpg',
        x: '44%',
        y: '54%',
        hpPct: 100,
        ring: 'border-[#4ade80] shadow-[0_0_14px_rgba(74,222,128,0.45)]',
        hpBar: 'bg-[#4ade80]',
      },
      {
        name: 'Lyra',
        role: 'Maga',
        src: '/preview/tok-maga.jpg',
        x: '56%',
        y: '46%',
        hpPct: 100,
        ring: 'border-[#60a5fa] shadow-[0_0_14px_rgba(96,165,250,0.45)]',
        hpBar: 'bg-[#60a5fa]',
      },
      {
        name: 'Vex',
        role: 'Ladino',
        src: '/preview/tok-ladino.jpg',
        x: '29%',
        y: '39%',
        hpPct: 100,
        ring: 'border-[#facc15] shadow-[0_0_14px_rgba(250,204,21,0.4)]',
        hpBar: 'bg-[#facc15]',
      },
      {
        name: 'Thorin',
        role: 'Clérigo',
        src: '/preview/tok-clerigo.jpg',
        x: '64%',
        y: '63%',
        hpPct: 100,
        ring: 'border-[#e3be71] shadow-[0_0_14px_rgba(227,190,113,0.45)]',
        hpBar: 'bg-[#4ade80]',
      },
    ],
    logs: [
      { who: 'Vex', text: 'Teste de Percepção', result: '16 + 4 = 20', accent: 'gold' },
      { who: 'Mestre', text: 'Nova pista adicionada às Notas', result: 'Handout', accent: 'emerald' },
      { who: 'Thorin', text: 'Persuasão com o taverneiro', result: '14 + 2 = 16' },
    ],
  },
];

export default function TabletopPreviewSection() {
  const [activeId, setActiveId] = useState<'necromante' | 'taverna'>('necromante');
  const scene = SCENES.find((s) => s.id === activeId) ?? SCENES[0];

  return (
    <section
      id="preview-mesa"
      aria-labelledby="preview-mesa-title"
      className="mt-16 sm:mt-20 w-full scroll-mt-8"
    >
      {/* Section Heading */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#e3be71]">
            <Flame className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Por dentro da mesa</span>
          </span>
          <h2
            id="preview-mesa-title"
            className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-[#f7efe0]"
            style={{ fontFamily: "'Cinzel', 'Playfair Display', Georgia, serif" }}
          >
            Tudo o que seu grupo precisa em uma só tela
          </h2>
        </div>

        {/* Scene Switcher Pills */}
        <div
          role="tablist"
          aria-label="Escolher cena de exemplo"
          className="inline-flex flex-wrap items-center gap-2 p-1 rounded-xl bg-[#121e1a]/90 border border-[#d4a853]/25"
        >
          {SCENES.map((s) => {
            const isActive = s.id === scene.id;
            return (
              <button
                key={s.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => setActiveId(s.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#e3be71] ${
                  isActive
                    ? 'text-[#14120c] bg-linear-to-b from-[#e3be71] to-[#c6953f] shadow-[0_2px_10px_rgba(212,168,83,0.3)]'
                    : 'text-[#c8d5ce] hover:text-[#f7efe0] hover:bg-[#1a2b25]'
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Simulated Tabletop Frame */}
      <div className="rounded-2xl overflow-hidden border border-[#d4a853]/30 bg-[#0d1613] shadow-[0_24px_70px_rgba(0,0,0,0.6)]">
        {/* Tabletop Top Bar */}
        <div className="px-4 py-2.5 bg-[#121e1a] border-b border-[#d4a853]/20 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex items-center gap-1.5 text-[#f3ead8] font-semibold truncate">
              <span className="w-2 h-2 rounded-full bg-[#e3be71] shrink-0" aria-hidden="true" />
              As Catacumbas do Javali Dourado
            </span>
            <span className="hidden sm:inline text-[#6f8278]">·</span>
            <span className="hidden sm:inline text-[#c5d3cb] truncate">{scene.mapTitle}</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#163126] border border-[#4ade80]/30 text-[#86efac] font-medium">
              <Wifi className="w-3 h-3" aria-hidden="true" />
              Conectado
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#1a2622] border border-[#d4a853]/30 text-[#e5cfa0] font-medium">
              {scene.vibe === 'Noite' ? (
                <Moon className="w-3 h-3 text-[#c4b5fd]" aria-hidden="true" />
              ) : (
                <Sun className="w-3 h-3 text-[#fcd34d]" aria-hidden="true" />
              )}
              {scene.vibe}
            </span>
          </div>
        </div>

        {/* Main Tabletop Split Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Battlemap Viewport */}
          <div className="lg:col-span-8 relative aspect-[16/10] sm:aspect-[16/9] lg:aspect-auto lg:min-h-[420px] overflow-hidden bg-[#0a110f]">
            <img
              src={scene.image}
              alt={`Prévia do mapa ${scene.mapTitle} no Arcanasheet`}
              loading="lazy"
              className="w-full h-full object-cover object-center transition-opacity duration-300"
            />

            {/* Subtle tactical square grid */}
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none opacity-25"
              style={{
                backgroundImage:
                  'linear-gradient(rgba(235, 215, 165, 0.28) 1px, transparent 1px), ' +
                  'linear-gradient(90deg, rgba(235, 215, 165, 0.28) 1px, transparent 1px)',
                backgroundSize: '42px 42px',
              }}
            />

            {/* Dynamic lighting vignette */}
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none transition-all duration-300"
              style={scene.overlayStyle}
            />

            {/* Tokens with HP bars */}
            {scene.tokens.map((tok) => (
              <div
                key={tok.name}
                style={{ left: tok.x, top: tok.y }}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group"
              >
                <div
                  className={`relative w-11 h-11 sm:w-13 sm:h-13 rounded-full overflow-hidden border-2 ${tok.ring} bg-[#0c1412] transition-transform duration-200 group-hover:scale-110`}
                >
                  <img
                    src={tok.src}
                    alt={`Token de ${tok.name} (${tok.role})`}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </div>
                {/* Miniature HP Bar */}
                <div className="mt-1 w-11 sm:w-12 h-1.5 rounded-full bg-[#090f0d]/90 border border-black/70 overflow-hidden">
                  <div
                    className={`h-full ${tok.hpBar} rounded-full`}
                    style={{ width: `${tok.hpPct}%` }}
                  />
                </div>
                <span className="mt-0.5 px-1.5 py-px rounded text-[10px] font-semibold tracking-wide text-[#f7efe0] bg-[#0b1311]/85 border border-[#d4a853]/25 whitespace-nowrap">
                  {tok.name}
                </span>
              </div>
            ))}
          </div>

          {/* Right Compact Sidebar — Character Sheet, Dice Log & Audio */}
          <aside className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-[#d4a853]/20 bg-[#101a17] p-4 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              {/* Compact Sheet Card */}
              <div className="rounded-xl p-3.5 bg-[#15231f] border border-[#d4a853]/25">
                <div className="flex items-center gap-3">
                  <img
                    src="/preview/tok-guerreiro.jpg"
                    alt="Aldric, o Guerreiro"
                    loading="lazy"
                    className="w-11 h-11 rounded-full object-cover border-2 border-[#e3be71]"
                  />
                  <div className="min-w-0">
                    <h3
                      className="text-sm font-bold text-[#f7efe0] truncate"
                      style={{ fontFamily: "'Cinzel', 'Playfair Display', Georgia, serif" }}
                    >
                      Aldric, o Guerreiro
                    </h3>
                    <p className="text-xs text-[#c5d3cb]">Humano · Nível 2</p>
                  </div>
                </div>

                {/* Stats Row */}
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg py-1.5 bg-[#0e1815] border border-[#d4a853]/18">
                    <div className="flex items-center justify-center gap-1 text-[10px] uppercase tracking-wider text-[#b6c6bd]">
                      <Shield className="w-3 h-3 text-[#e3be71]" aria-hidden="true" />
                      CA
                    </div>
                    <div className="text-sm font-bold text-[#f7efe0]">18</div>
                  </div>
                  <div className="rounded-lg py-1.5 bg-[#0e1815] border border-[#d4a853]/18">
                    <div className="flex items-center justify-center gap-1 text-[10px] uppercase tracking-wider text-[#b6c6bd]">
                      <Heart className="w-3 h-3 text-[#4ade80]" aria-hidden="true" />
                      PV
                    </div>
                    <div className="text-sm font-bold text-[#f7efe0]">22/22</div>
                  </div>
                  <div className="rounded-lg py-1.5 bg-[#0e1815] border border-[#d4a853]/18">
                    <div className="flex items-center justify-center gap-1 text-[10px] uppercase tracking-wider text-[#b6c6bd]">
                      <Zap className="w-3 h-3 text-[#60a5fa]" aria-hidden="true" />
                      INI
                    </div>
                    <div className="text-sm font-bold text-[#f7efe0]">+1</div>
                  </div>
                </div>

                {/* Action Button Preview */}
                <div className="mt-2.5 flex items-center justify-between px-3 py-2 rounded-lg bg-[#1b2d27] border border-[#d4a853]/25 text-xs">
                  <span className="flex items-center gap-1.5 font-medium text-[#f3ead8]">
                    <Swords className="w-3.5 h-3.5 text-[#e3be71]" aria-hidden="true" />
                    Espada Longa
                  </span>
                  <span className="font-semibold text-[#e5cfa0] tabular-nums">+5 / 1d8+3</span>
                </div>
              </div>

              {/* Dice / Activity Log */}
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#e5cfa0] mb-2">
                  <Dices className="w-3.5 h-3.5 text-[#e3be71]" aria-hidden="true" />
                  <span>Registro da Sessão</span>
                </div>
                <ul className="space-y-1.5">
                  {scene.logs.map((entry, idx) => (
                    <li
                      key={`${scene.id}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#14201c] border border-[#d4a853]/15 text-xs"
                    >
                      <span className="text-[#c8d5ce] truncate">
                        <strong className="text-[#f3ead8] font-semibold">{entry.who}:</strong>{' '}
                        {entry.text}
                      </span>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded font-semibold tabular-nums ${
                          entry.accent === 'gold'
                            ? 'bg-[#d4a853]/20 text-[#f8e1a6]'
                            : entry.accent === 'red'
                              ? 'bg-red-950/70 text-red-200'
                              : entry.accent === 'emerald'
                                ? 'bg-[#16382b] text-[#86efac]'
                                : 'bg-[#1d2e28] text-[#e5cfa0]'
                        }`}
                      >
                        {entry.result}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Active Soundtrack Bar */}
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#15231f] border border-[#d4a853]/25 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Music2 className="w-4 h-4 text-[#e3be71] shrink-0" aria-hidden="true" />
                <span className="text-[#c5d3cb] truncate">
                  Tocando: <strong className="text-[#f3ead8] font-semibold">{scene.track}</strong>
                </span>
              </div>
              <span className="flex items-end gap-0.5 h-3.5 shrink-0" aria-hidden="true">
                <span className="w-0.5 h-2 bg-[#e3be71] rounded-full animate-pulse" />
                <span className="w-0.5 h-3.5 bg-[#e3be71] rounded-full animate-pulse [animation-delay:150ms]" />
                <span className="w-0.5 h-2.5 bg-[#e3be71] rounded-full animate-pulse [animation-delay:300ms]" />
              </span>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
