/**
 * ThemePicker
 *
 * Presentational theme + font picker shared between AdminPage (Appearance tab)
 * and ProfilePage (Preferences). Live-previews theme/font on click via the
 * existing applyThemeColors / applyFont helpers — the parent decides when to
 * persist the choice (admin saves to SystemSettings, profile saves to
 * User.preferences).
 */

import { Palette, Settings, AlertTriangle, Check } from 'lucide-react';
import {
  PRESET_THEMES,
  FONT_OPTIONS,
  applyThemeColors,
  applyFont,
  buildCustomThemeColors,
  hexToRgbChannels,
  type FontOption,
  type ThemeDefinition,
} from '../../themes';
import { contrastRatioChannels, AA_TEXT } from '../../utils/color';

export interface ThemePickerColors {
  primary: string;
  accent: string;
  background: string;
  text: string;
}

export interface ThemePickerValue {
  themeId: string;
  fontId: string;
  customColors: ThemePickerColors;
}

interface ThemePickerProps {
  themeId: string;
  fontId: string;
  customColors: ThemePickerColors;
  onChange: (next: ThemePickerValue) => void;
  /** When true (default), clicking a swatch immediately re-paints the page. */
  livePreview?: boolean;
}

export const DEFAULT_CUSTOM_COLORS: ThemePickerColors = {
  primary: '#7C9A6E',
  accent: '#D4A55A',
  background: '#FAF6EC',
  text: '#3A2E26',
};

function rgbChannels(channels: string): string {
  const [r, g, b] = channels.split(' ');
  return `rgb(${r},${g},${b})`;
}

export default function ThemePicker({
  themeId,
  fontId,
  customColors,
  onChange,
  livePreview = true,
}: ThemePickerProps) {
  const lightThemes = PRESET_THEMES.filter((t) => t.category !== 'dark');
  const darkThemes = PRESET_THEMES.filter((t) => t.category === 'dark');

  const previewCustom = (next: ThemePickerColors) => {
    if (!livePreview) return;
    applyThemeColors(
      buildCustomThemeColors({
        primary: hexToRgbChannels(next.primary),
        accent: hexToRgbChannels(next.accent),
        background: hexToRgbChannels(next.background),
        text: hexToRgbChannels(next.text),
      })
    );
  };

  const handlePreset = (id: string) => {
    const theme = PRESET_THEMES.find((t) => t.id === id);
    if (theme && livePreview) applyThemeColors(theme.colors);
    onChange({ themeId: id, fontId, customColors });
  };

  const handleCustom = () => {
    previewCustom(customColors);
    onChange({ themeId: 'custom', fontId, customColors });
  };

  const handleCustomColor = (key: keyof ThemePickerColors, value: string) => {
    const updated = { ...customColors, [key]: value };
    previewCustom(updated);
    onChange({ themeId: 'custom', fontId, customColors: updated });
  };

  const handleFont = (font: FontOption) => {
    if (livePreview) applyFont(font);
    onChange({ themeId, fontId: font.id, customColors });
  };

  const renderPresetCard = (theme: ThemeDefinition) => {
    const isSelected = themeId === theme.id;
    const brandColor = rgbChannels(theme.colors.brand);
    const accentColor = rgbChannels(theme.colors.accent);
    const bgColor = rgbChannels(theme.colors.bgBase);
    const inkColor = rgbChannels(theme.colors.ink);
    const secondaryColor = rgbChannels(theme.colors.inkSecondary);
    const [inkR, inkG, inkB] = theme.colors.ink.split(' ');

    return (
      <button
        key={theme.id}
        type="button"
        onClick={() => handlePreset(theme.id)}
        className={`relative p-3.5 rounded-cozy border-2 text-left transition-all ${
          isSelected
            ? 'border-brand shadow-md ring-2 ring-brand/30'
            : 'border-ink-muted/25 hover:border-ink-muted/50'
        }`}
        style={{ backgroundColor: bgColor }}
        aria-pressed={isSelected}
      >
        <div className="flex gap-1.5 mb-2.5">
          <span
            className="w-5 h-5 rounded-full border"
            style={{ backgroundColor: brandColor, borderColor: `rgba(${inkR},${inkG},${inkB},0.25)` }}
          />
          <span
            className="w-5 h-5 rounded-full border"
            style={{ backgroundColor: accentColor, borderColor: `rgba(${inkR},${inkG},${inkB},0.25)` }}
          />
          <span
            className="w-5 h-5 rounded-full border"
            style={{ backgroundColor: inkColor, borderColor: `rgba(${inkR},${inkG},${inkB},0.25)` }}
          />
        </div>
        <p
          className="text-sm font-semibold leading-snug"
          style={{ color: inkColor }}
        >
          {theme.name}
        </p>
        <p
          className="text-[13px] mt-1 leading-snug"
          style={{ color: secondaryColor }}
        >
          {theme.description}
        </p>
        {isSelected && (
          <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-brand text-brand-text flex items-center justify-center text-[13px] font-bold">
            ✓
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="space-y-8">
      {/* Theme Picker — rendered directly on the theme canvas (no nested gray boxes) */}
      <section className="space-y-6">
        <div className="flex items-center gap-2 pb-2 border-b border-ink-muted/25">
          <Palette className="w-4 h-4 text-accent-ink" />
          <h3 className="font-semibold text-brand-ink text-base">Tema de cores</h3>
        </div>

        {/* Group 1: Claros */}
        <div className="space-y-3" data-theme-group="light">
          <h4 className="text-sm font-semibold text-ink">Claros</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {lightThemes.map(renderPresetCard)}
          </div>
        </div>

        {/* Group 2: Escuros */}
        <div className="space-y-3" data-theme-group="dark">
          <h4 className="text-sm font-semibold text-ink">Escuros</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {darkThemes.map(renderPresetCard)}
          </div>
        </div>

        {/* Group 3: Personalizado */}
        <div className="space-y-3" data-theme-group="custom">
          <h4 className="text-sm font-semibold text-ink">Personalizado</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={handleCustom}
              className={`relative p-3.5 rounded-cozy border-2 border-dashed text-left transition-all bg-surface/60 ${
                themeId === 'custom'
                  ? 'border-brand shadow-md ring-2 ring-brand/30'
                  : 'border-ink-muted/35 hover:border-ink-muted/60'
              }`}
              aria-pressed={themeId === 'custom'}
            >
              <div className="flex gap-1.5 mb-2.5">
                <span
                  className="w-5 h-5 rounded-full border border-ink-muted/35"
                  style={{ backgroundColor: customColors.primary }}
                />
                <span
                  className="w-5 h-5 rounded-full border border-ink-muted/35"
                  style={{ backgroundColor: customColors.accent }}
                />
                <span
                  className="w-5 h-5 rounded-full border border-ink-muted/35"
                  style={{ backgroundColor: customColors.text }}
                />
              </div>
              <p className="text-sm font-semibold text-ink leading-snug">Personalizado</p>
              <p className="text-[13px] mt-1 text-ink-secondary leading-snug">
                Escolha suas próprias cores
              </p>
              {themeId === 'custom' && (
                <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-brand text-brand-text flex items-center justify-center text-[13px] font-bold">
                  ✓
                </span>
              )}
            </button>
          </div>

          {themeId === 'custom' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-ink-muted/20">
              {([
                ['primary', 'Primária'],
                ['accent', 'Destaque'],
                ['background', 'Fundo'],
                ['text', 'Texto'],
              ] as const).map(([key, label]) => (
                <div key={key}>
                  <label className="block text-[13px] font-medium text-ink-secondary mb-1">{label}</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={customColors[key]}
                      onChange={(e) => handleCustomColor(key, e.target.value)}
                      className="w-9 h-9 rounded-sm cursor-pointer border border-ink-muted/35 bg-paper"
                      aria-label={`Cor de ${label.toLowerCase()}`}
                    />
                    <span className="text-[13px] text-ink-secondary font-mono">
                      {customColors[key]}
                    </span>
                  </div>
                </div>
              ))}
              <ContrastReport colors={customColors} />
            </div>
          )}
        </div>
      </section>

      {/* Font Picker — rendered directly on the theme canvas (no nested gray boxes) */}
      <section className="space-y-4 pt-6 border-t border-ink-muted/25">
        <div className="flex items-center gap-2 pb-2 border-b border-ink-muted/25">
          <Settings className="w-4 h-4 text-accent-ink" />
          <h3 className="font-semibold text-brand-ink text-base">Família de fonte</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {FONT_OPTIONS.map((font) => {
            const isSelected = fontId === font.id;
            return (
              <button
                key={font.id}
                type="button"
                onClick={() => handleFont(font)}
                className={`p-3.5 rounded-cozy border-2 text-left transition-all bg-surface/50 ${
                  isSelected
                    ? 'border-brand shadow-md ring-2 ring-brand/30'
                    : 'border-ink-muted/25 hover:border-ink-muted/50'
                }`}
                aria-pressed={isSelected}
              >
                <p className="text-sm font-semibold text-ink">{font.name}</p>
                <p
                  className="text-[13px] text-ink-secondary mt-1"
                  style={{ fontFamily: font.heading }}
                >
                  A rápida raposa marrom - Título
                </p>
                <p
                  className="text-[13px] text-ink-secondary"
                  style={{ fontFamily: font.body }}
                >
                  A rápida raposa marrom - Corpo
                </p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/**
 * Live readability check for custom colors.
 */
function ContrastReport({ colors }: { colors: ThemePickerColors }) {
  const derived = buildCustomThemeColors({
    primary: hexToRgbChannels(colors.primary),
    accent: hexToRgbChannels(colors.accent),
    background: hexToRgbChannels(colors.background),
    text: hexToRgbChannels(colors.text),
  });

  const checks = [
    { label: 'Texto principal sobre o fundo', fg: derived.ink, bg: derived.bgBase },
    { label: 'Texto secundário sobre o fundo', fg: derived.inkMuted, bg: derived.bgBase },
    { label: 'Texto primário sobre o fundo', fg: derived.brand, bg: derived.bgBase },
    { label: 'Texto do botão sobre destaque', fg: derived.accentText, bg: derived.accent },
  ].map((check) => ({ ...check, ratio: contrastRatioChannels(check.fg, check.bg) }));

  const failing = checks.filter((c) => c.ratio < AA_TEXT);

  return (
    <div className="col-span-2 sm:col-span-4 pt-3 border-t border-ink-muted/20">
      <p className="text-[13px] font-semibold text-ink mb-2">Legibilidade</p>
      <ul className="space-y-1.5">
        {checks.map((check) => (
          <li key={check.label} className="flex items-center gap-2 text-[13px]">
            {check.ratio >= AA_TEXT ? (
              <Check className="w-3.5 h-3.5 text-success-ink shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 text-warning-ink shrink-0" aria-hidden="true" />
            )}
            <span className="text-ink-secondary">{check.label}</span>
            <span className={`font-mono ml-auto ${check.ratio >= AA_TEXT ? 'text-ink-secondary' : 'text-warning-ink'}`}>
              {check.ratio.toFixed(1)}:1
            </span>
          </li>
        ))}
      </ul>
      {failing.length > 0 && (
        <p className="text-[13px] text-warning-ink mt-2">
          {failing.length === 1 ? 'Uma combinação está' : `${failing.length} combinações estão`} abaixo do
          mínimo de 4.5:1 para texto legível. O Arcanasheet ajusta isso automaticamente quando possível, mas escolher
          uma cor de texto mais escura ou um fundo mais claro dá um resultado melhor.
        </p>
      )}
    </div>
  );
}
