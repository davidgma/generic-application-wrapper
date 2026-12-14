/**
 * Official Documentation:
 * - MDN Navigator.onLine API: https://developer.mozilla.org/en-US/docs/Web/API/Navigator/onLine
 * - Tailwind CSS v4: https://tailwindcss.com/docs
 */
import React from 'react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { WifiOff } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-10 left-4 z-50 flex items-center gap-2 rounded-md bg-red-600/90 backdrop-blur px-3 py-1.5 text-xs font-semibold text-white shadow-lg border border-red-500/50 animate-pulse">
      <WifiOff className="w-3.5 h-3.5" />
      <span>Offline Mode — Full SQLite Engine & Cached Data active</span>
    </div>
  );
};
