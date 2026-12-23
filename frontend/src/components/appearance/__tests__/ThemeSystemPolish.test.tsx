import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PRESET_THEMES, applyThemeColors } from '@/themes';
import { contrastRatioChannels, AA_TEXT } from '@/utils/color';
import ThemePicker, { DEFAULT_CUSTOM_COLORS } from '../ThemePicker';
import AssetLibraryPage from '@/pages/AssetLibraryPage';
import { AssetScope, AssetType, PlatformRole } from '@/types';

const mockAsset = {
  id: 'asset-1',
  name: 'Taverna do Javali Dourado',
  type: AssetType.MAP,
  scope: AssetScope.GLOBAL,
  fileSize: 204800,
  tags: ['taverna', 'mapa'],
  mimeType: 'image/jpeg',
  url: '/api/assets/maps/asset-1',
  uploadedById: 'user-1',
  canChange: false,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'user-1', platformRole: PlatformRole.ADMIN, globalAssetManager: true },
    authenticated: true,
  }),
}));

vi.mock('@/hooks/queries', () => ({
  useAssetsQuery: () => ({
    data: {
      assets: [mockAsset],
      pagination: { total: 1, totalPages: 1, page: 1, limit: 24 },
    },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useServerConfigQuery: () => ({ data: undefined }),
  useCampaignsQuery: () => ({ data: [] }),
}));

const LIGHT_THEME = PRESET_THEMES.find((t) => t.id === 'cozy-default')!;
const DARK_THEME = PRESET_THEMES.find((t) => t.id === 'obsidian-night')!;

describe('Theme system polish', () => {
  beforeEach(() => {
    document.documentElement.removeAttribute('style');
  });

  it('keeps all 16 preset themes grouped into Claros, Escuros, and Personalizado without nested glass-panel boxes', () => {
    const { container } = render(
      <ThemePicker
        themeId="cozy-default"
        fontId="default"
        customColors={DEFAULT_CUSTOM_COLORS}
        onChange={vi.fn()}
      />
    );

    // No nested glass-panel boxes inside ThemePicker
    expect(container.querySelectorAll('.glass-panel').length).toBe(0);

    // Three explicit groups
    const lightGroup = container.querySelector<HTMLElement>('[data-theme-group="light"]')!;
    const darkGroup = container.querySelector<HTMLElement>('[data-theme-group="dark"]')!;
    const customGroup = container.querySelector<HTMLElement>('[data-theme-group="custom"]')!;

    expect(within(lightGroup).getByRole('heading', { name: 'Claros' })).toBeTruthy();
    expect(within(darkGroup).getByRole('heading', { name: 'Escuros' })).toBeTruthy();
    expect(within(customGroup).getByRole('heading', { name: 'Personalizado' })).toBeTruthy();

    expect(within(lightGroup).getAllByRole('button').length).toBe(12);
    expect(within(darkGroup).getAllByRole('button').length).toBe(4);
    expect(within(customGroup).getAllByRole('button').length).toBe(1);
    expect(PRESET_THEMES.length).toBe(16);
  });

  it('renders theme descriptions with at least 13px class and >= 4.5:1 contrast for all themes', () => {
    const { container } = render(
      <ThemePicker
        themeId="obsidian-night"
        fontId="default"
        customColors={DEFAULT_CUSTOM_COLORS}
        onChange={vi.fn()}
      />
    );

    for (const theme of PRESET_THEMES) {
      const descEl = screen.getByText(theme.description);
      expect(descEl.className).toContain('text-[13px]');
      const ratio = contrastRatioChannels(theme.colors.inkSecondary, theme.colors.bgBase);
      expect(ratio, `contrast for ${theme.id}`).toBeGreaterThanOrEqual(AA_TEXT);
    }

    // No tiny text classes left inside ThemePicker
    expect(container.innerHTML).not.toMatch(/text-\[(10|11)px\]/);
  });

  it.each([
    ['light (cozy-default)', LIGHT_THEME],
    ['dark (obsidian-night)', DARK_THEME],
  ])('applies %s theme variables cleanly to Aparência and /assets', (_label, theme) => {
    applyThemeColors(theme.colors);
    const rootStyle = document.documentElement.style;
    expect(rootStyle.getPropertyValue('--rgb-bg-base')).toBe(theme.colors.bgBase);
    expect(rootStyle.getPropertyValue('--rgb-bg-surface')).toBe(theme.colors.bgSurface);
    expect(rootStyle.getPropertyValue('--rgb-ink')).toBe(theme.colors.ink);
    expect(
      contrastRatioChannels(rootStyle.getPropertyValue('--rgb-ink-secondary'), theme.colors.bgBase)
    ).toBeGreaterThanOrEqual(AA_TEXT);
    expect(rootStyle.getPropertyValue('--rgb-accent')).toBe(theme.colors.accent);

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/assets']}>
          <AssetLibraryPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByRole('heading', { name: 'Biblioteca de Recursos' })).toBeTruthy();
    expect(screen.getByText('Taverna do Javali Dourado')).toBeTruthy();
    expect(container.innerHTML).not.toContain('hover:bg-white');
    expect(container.innerHTML).not.toContain('text-stone-gray/60');
    expect(container.innerHTML).not.toContain('text-stone-gray/50');
    expect(container.innerHTML).not.toContain('text-stone-gray/40');
  });
});
