/**
 * Official Documentation:
 * - MDN Navigator.onLine & online/offline Events: https://developer.mozilla.org/en-US/docs/Web/API/Navigator/onLine
 * - React Hooks (useEffect, useState): https://react.dev/reference/react
 */
import { useEffect, useState } from 'react';

/**
 * Tracks browser network connectivity in real time via window online/offline events.
 */
export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
