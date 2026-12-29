import { useEffect, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/api';
import { queryKeys } from '@/hooks/queries';
import { prefetchCoreRoutes, prefetchRoute } from '@/utils/routePrefetch';
import {
  Home,
  Users,
  FolderOpen,
  BookOpen,
  FileText,
  User,
  Shield,
  Headphones,
  HelpCircle,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';
import { DISCORD_INVITE_URL } from '@/constants/community';
import { useAuth } from '@/contexts/AuthContext';
import { PlatformRole } from '@/types/user.types';
import { cn } from '@/utils/cn';

interface NavItem {
  to: string;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  adminOnly?: boolean;
  mobile?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Início', shortLabel: 'Início', icon: Home, mobile: true },
  { to: '/characters', label: 'Personagens', shortLabel: 'Fichas', icon: Users, mobile: true },
  { to: '/assets', label: 'Recursos', shortLabel: 'Recursos', icon: FolderOpen, mobile: true },
  { to: '/documents', label: 'Documentos', shortLabel: 'Docs', icon: BookOpen, mobile: false },
  { to: '/character-templates', label: 'Modelos', shortLabel: 'Modelos', icon: FileText, mobile: true },
  { to: '/friends', label: 'Amigos', shortLabel: 'Amigos', icon: UserPlus, mobile: false },
  { to: '/profile', label: 'Perfil', shortLabel: 'Perfil', icon: User, mobile: true },
  { to: '/como-jogar', label: 'Como Jogar', shortLabel: 'Ajuda', icon: HelpCircle, mobile: false },
  { to: '/admin', label: 'Admin', shortLabel: 'Admin', icon: Shield, adminOnly: true, mobile: false },
];

export function AppNavLayout({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();

  const { data: incomingFriendsCount = 0 } = useQuery({
    queryKey: ['nav-friends-overview'],
    queryFn: () => api.getFriends(),
    select: (res) => res.incoming.length,
    enabled: !!user,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const { data: pendingInvitationsCount = 0 } = useQuery({
    queryKey: queryKeys.pendingInvitations,
    queryFn: () => api.getPendingInvitations(),
    select: (list) => list.length,
    enabled: !!user,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (user) prefetchCoreRoutes();
  }, [user]);

  if (!user) {
    return <>{children}</>;
  }

  const getBadgeCount = (to: string): number => {
    if (to === '/friends') return incomingFriendsCount;
    if (to === '/dashboard') return pendingInvitationsCount;
    return 0;
  };

  const isAdmin = user.platformRole === PlatformRole.ADMIN;
  const desktopItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);
  const mobileItems = NAV_ITEMS.filter((item) => item.mobile);

  const isRouteActive = (to: string) =>
    location.pathname === to || location.pathname.startsWith(`${to}/`);

  return (
    <div className="min-h-page flex flex-col">
      {/* Desktop compact navigation bar */}
      <nav
        aria-label="Navegação principal"
        className="hidden md:block sticky top-0 z-30 border-b border-brand/15 bg-parchment/90 backdrop-blur-md"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-12 flex items-center gap-1 overflow-x-auto no-scrollbar">
          {desktopItems.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(item.to);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onMouseEnter={() => prefetchRoute(item.to)}
                onFocus={() => prefetchRoute(item.to)}
                className={cn(
                  'inline-flex items-center gap-2 px-3.5 h-9 rounded-lg text-[13px] whitespace-nowrap transition-colors tap-feedback',
                  active
                    ? 'bg-brand/15 text-brand-ink font-semibold'
                    : 'text-ink-secondary hover:text-ink hover:bg-surface/70 font-medium'
                )}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
                {getBadgeCount(item.to) > 0 && (
                  <span
                    aria-label={`${getBadgeCount(item.to)} pendente${getBadgeCount(item.to) > 1 ? 's' : ''}`}
                    className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-brand text-brand-text text-[11px] font-bold leading-none"
                  >
                    {getBadgeCount(item.to)}
                  </span>
                )}
              </NavLink>
            );
          })}
          <a
            href={DISCORD_INVITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg text-[13px] font-semibold whitespace-nowrap text-brand-ink bg-brand/10 hover:bg-brand/20 border border-brand/20 transition-colors tap-feedback"
          >
            <Headphones className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Discord</span>
          </a>
        </div>
      </nav>

      {/* Main page content — bottom padding on mobile keeps content clear of bottom nav */}
      <div className="flex-1 pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:pb-0">
        {children}
      </div>

      {/* Mobile fixed bottom navigation bar */}
      <nav
        aria-label="Navegação rápida"
        className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-brand/20 bg-parchment/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(0,0,0,0.08)]"
      >
        <div className="grid grid-cols-5 h-14">
          {mobileItems.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(item.to);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onMouseEnter={() => prefetchRoute(item.to)}
                onFocus={() => prefetchRoute(item.to)}
                className={cn(
                  'relative flex min-w-0 flex-col items-center justify-center gap-0.5 transition-colors tap-feedback',
                  'focus:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand',
                  active ? 'text-brand-ink font-semibold' : 'text-ink-secondary font-medium hover:text-ink'
                )}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-3 h-0.5 rounded-full bg-brand"
                  />
                )}
                <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span className="max-w-full truncate px-0.5 text-[11px] leading-tight">
                  {item.shortLabel}
                </span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
