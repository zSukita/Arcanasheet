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
}

interface PreviewScene {
  id: 'necromante' | 'taverna';
  label: string;
  labelSuffix?: string;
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
    label: 'Câmara do Necromante',
    labelSuffix: ' (Iluminação Dinâmica)',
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
      { who: 'Mestre', text: 'Nova pista nas Notas', result: 'Handout', accent: 'emerald' },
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
      className="mt-14 sm:mt-16 w-full max-w-[88rem] mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-8"
    >
      {/* Section Heading aligned with main content width */}
      <div className="max-w-6xl mx-auto mb-5">
        <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold uppercase tracking-[0.14em] text-[#e8c67a]">
          <Flame className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Por dentro da mesa</span>
        </span>
        <h2
          id="preview-mesa-title"
          className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-[#faf3e4]"
          style={{ fontFamily: "'Cinzel', 'Playfair Display', Georgia, serif" }}
        >
          Tudo o que seu grupo precisa em uma só tela
        </h2>
      </div>

      {/* Horizontal Tabs right above the wider tabletop preview */}
      <div
        role="tablist"
        aria-label="Escolher cena de exemplo"
        className="flex flex-wrap sm:flex-nowrap items-center gap-1 sm:gap-2 border-b border-[#d4a853]/25 mb-0"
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
              className={`relative whitespace-nowrap px-3 sm:px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-medium transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#e3be71] ${
                isActive
                  ? 'text-[#faf3e4] border-b-2 border-[#e3be71] bg-[#14221d]/70 rounded-t-lg'
                  : 'text-[#c8d5ce] border-b-2 border-transparent hover:text-[#faf3e4] hover:bg-[#121e1a]/50 rounded-t-lg'
              }`}
            >
              {s.label}
              {s.labelSuffix && <span className="hidden sm:inline">{s.labelSuffix}</span>}
            </button>
          );
        })}
      </div>

      {/* Simulated Tabletop Frame (wider than surrounding sections) */}
      <div className="rounded-b-2xl rounded-tr-2xl overflow-hidden border border-t-0 border-[#d4a853]/30 bg-[#0d1613] shadow-[0_24px_70px_rgba(0,0,0,0.62)]">
        {/* Tabletop Top Bar */}
        <div className="px-4 sm:px-5 py-3 bg-[#121e1a] border-b border-[#d4a853]/20 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[13px]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex items-center gap-2 text-[#faf3e4] font-semibold truncate">
              <span className="w-2 h-2 rounded-full bg-[#e3be71] shrink-0" aria-hidden="true" />
              As Catacumbas do Javali Dourado
            </span>
            <span className="hidden sm:inline text-[#8fa399]">·</span>
            <span className="hidden sm:inline text-[#dce6e0] truncate">{scene.mapTitle}</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#163126] border border-[#4ade80]/35 text-[#9af5ba] font-medium">
              <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
              Conectado
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#1a2622] border border-[#d4a853]/35 text-[#f0dca8] font-medium">
              {scene.vibe === 'Noite' ? (
                <Moon className="w-3.5 h-3.5 text-[#c4b5fd]" aria-hidden="true" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-[#fcd34d]" aria-hidden="true" />
              )}
              {scene.vibe}
            </span>
          </div>
        </div>

        {/* Main Tabletop Split Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Battlemap Viewport */}
          <div className="lg:col-span-8 xl:col-span-9 relative aspect-[16/10] sm:aspect-[16/9] lg:aspect-auto lg:min-h-[460px] overflow-hidden bg-[#0a110f]">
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
                  className={`relative w-8 h-8 sm:w-14 sm:h-14 rounded-full overflow-hidden border-2 ${tok.ring} bg-[#0c1412] transition-transform duration-200 group-hover:scale-110`}
                >
                  <img
                    src={tok.src}
                    alt={`Token de ${tok.name} (${tok.role})`}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </div>
                {/* Miniature HP Bar */}
                <div className="mt-0.5 sm:mt-1 w-8 sm:w-13 h-1 sm:h-1.5 rounded-full bg-[#090f0d]/90 border border-black/70 overflow-hidden">
                  <div
                    className={`h-full ${tok.hpBar} rounded-full`}
                    style={{ width: `${tok.hpPct}%` }}
                  />
                </div>
                <span className="mt-0.5 px-1.5 sm:px-2 py-px rounded text-[9px] sm:text-[11px] font-semibold tracking-wide text-[#faf3e4] bg-[#0b1311]/90 border border-[#d4a853]/30 whitespace-nowrap">
                  {tok.name}
                </span>
              </div>
            ))}
          </div>

          {/* Right Compact Sidebar — Character Sheet, Dice Log & Audio */}
          <aside className="lg:col-span-4 xl:col-span-3 border-t lg:border-t-0 lg:border-l border-[#d4a853]/20 bg-[#101a17] p-4 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              {/* Compact Sheet Card */}
              <div className="rounded-xl p-3.5 bg-[#15231f] border border-[#d4a853]/28">
                <div className="flex items-center gap-3">
                  <img
                    src="/preview/tok-guerreiro.jpg"
                    alt="Aldric, o Guerreiro"
                    loading="lazy"
                    className="w-11 h-11 rounded-full object-cover border-2 border-[#e3be71]"
                  />
                  <div className="min-w-0">
                    <h3
                      className="text-sm font-bold text-[#faf3e4] truncate"
                      style={{ fontFamily: "'Cinzel', 'Playfair Display', Georgia, serif" }}
                    >
                      Aldric, o Guerreiro
                    </h3>
                    <p className="text-xs text-[#d6e2db]">Humano · Nível 2</p>
                  </div>
                </div>

                {/* Stats Row */}
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg py-1.5 bg-[#0e1815] border border-[#d4a853]/22">
                    <div className="flex items-center justify-center gap-1 text-[11px] font-medium uppercase tracking-wider text-[#d4e0d9]">
                      <Shield className="w-3 h-3 text-[#e3be71]" aria-hidden="true" />
                      CA
                    </div>
                    <div className="text-sm font-bold text-[#faf3e4]">18</div>
                  </div>
                  <div className="rounded-lg py-1.5 bg-[#0e1815] border border-[#d4a853]/22">
                    <div className="flex items-center justify-center gap-1 text-[11px] font-medium uppercase tracking-wider text-[#d4e0d9]">
                      <Heart className="w-3 h-3 text-[#4ade80]" aria-hidden="true" />
                      PV
                    </div>
                    <div className="text-sm font-bold text-[#faf3e4]">22/22</div>
                  </div>
                  <div className="rounded-lg py-1.5 bg-[#0e1815] border border-[#d4a853]/22">
                    <div className="flex items-center justify-center gap-1 text-[11px] font-medium uppercase tracking-wider text-[#d4e0d9]">
                      <Zap className="w-3 h-3 text-[#60a5fa]" aria-hidden="true" />
                      INI
                    </div>
                    <div className="text-sm font-bold text-[#faf3e4]">+1</div>
                  </div>
                </div>

                {/* Action Button Preview */}
                <div className="mt-2.5 flex items-center justify-between px-3 py-2 rounded-lg bg-[#1b2d27] border border-[#d4a853]/28 text-xs sm:text-[13px]">
                  <span className="flex items-center gap-1.5 font-medium text-[#faf3e4]">
                    <Swords className="w-3.5 h-3.5 text-[#e3be71]" aria-hidden="true" />
                    Espada Longa
                  </span>
                  <span className="font-semibold text-[#f0dca8] tabular-nums">+5 / 1d8+3</span>
                </div>
              </div>

              {/* Dice / Activity Log */}
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#f0dca8] mb-2">
                  <Dices className="w-3.5 h-3.5 text-[#e3be71]" aria-hidden="true" />
                  <span>Registro da Sessão</span>
                </div>
                <ul className="space-y-1.5">
                  {scene.logs.map((entry, idx) => (
                    <li
                      key={`${scene.id}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#14201c] border border-[#d4a853]/18 text-xs sm:text-[13px]"
                    >
                      <span className="text-[#dce6e0] truncate">
                        <strong className="text-[#faf3e4] font-semibold">{entry.who}:</strong>{' '}
                        {entry.text}
                      </span>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded font-semibold tabular-nums ${
                          entry.accent === 'gold'
                            ? 'bg-[#d4a853]/22 text-[#ffe8a3]'
                            : entry.accent === 'red'
                              ? 'bg-red-950/80 text-red-200'
                              : entry.accent === 'emerald'
                                ? 'bg-[#16382b] text-[#9af5ba]'
                                : 'bg-[#1d2e28] text-[#f0dca8]'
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
            <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#15231f] border border-[#d4a853]/28 text-xs sm:text-[13px]">
              <div className="flex items-center gap-2 min-w-0">
                <Music2 className="w-4 h-4 text-[#e3be71] shrink-0" aria-hidden="true" />
                <span className="text-[#dce6e0] truncate">
                  Tocando: <strong className="text-[#faf3e4] font-semibold">{scene.track}</strong>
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
