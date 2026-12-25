import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/services/api';

const INVISIBLE_STORAGE_KEY = 'arcanasheet-appear-offline';
export const PRESENCE_CHANGED_EVENT = 'arcanasheet:presence-changed';
const HEARTBEAT_MS = 30_000;

export function readAppearOffline(): boolean {
  try {
    return window.localStorage.getItem(INVISIBLE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setAppearOffline(value: boolean): void {
  try {
    window.localStorage.setItem(INVISIBLE_STORAGE_KEY, value ? '1' : '0');
  } catch {
    // Ignore storage failures in private browsing.
  }
  window.dispatchEvent(new CustomEvent(PRESENCE_CHANGED_EVENT, { detail: value }));
}

export default function PresenceBridge() {
  const { authenticated } = useAuth();
  const location = useLocation();

  useEffect(() => {
    if (!authenticated) return;

    const sendHeartbeat = () => {
      if (document.visibilityState === 'hidden') return;
      const inCampaign = location.pathname.startsWith('/campaigns/');
      const invisible = readAppearOffline();
      void api
        .updatePresence({
          state: inCampaign ? 'in_campaign' : 'online',
          invisible,
          campaignName: null,
        })
        .catch(() => {
          // Non-fatal background heartbeat.
        });
    };

    sendHeartbeat();
    const interval = window.setInterval(sendHeartbeat, HEARTBEAT_MS);
    window.addEventListener('visibilitychange', sendHeartbeat);
    window.addEventListener(PRESENCE_CHANGED_EVENT, sendHeartbeat);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('visibilitychange', sendHeartbeat);
      window.removeEventListener(PRESENCE_CHANGED_EVENT, sendHeartbeat);
    };
  }, [authenticated, location.pathname]);

  return null;
}
