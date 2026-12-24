import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export default function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="no-print fixed bottom-20 left-3 z-[80] flex items-center gap-2 rounded-2xl border-2 border-[#e6c25b] bg-brass-soft px-3.5 py-2 text-xs font-bold text-brass-deep shadow-[0_4px_0_#e5cf8e] md:bottom-4 md:left-4"
    >
      <WifiOff className="h-4 w-4 shrink-0 text-brass" />
      <span className="font-display">Mode Offline — memakai data tersimpan</span>
    </div>
  );
}
