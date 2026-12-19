import { useState, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { WifiOff } from 'lucide-react';
import { getPendingChangesCount } from '../lib/supabaseOperations';

export function OfflineIndicator() {
    const [isOnline, setIsOnline] = useState(navigator.onLine);
    const pending = useLiveQuery(getPendingChangesCount) ?? 0;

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

    if (isOnline) return null;

    return (
        <div className="bg-slate-800 text-white px-4 py-2 text-sm font-medium flex items-center justify-center gap-2 animate-fade-in shadow-lg">
            <WifiOff size={16} className="text-red-400 shrink-0" />
            <span>
                {pending === 0
                    ? 'Sem internet. Pode agendar e vender normalmente.'
                    : `Sem internet. ${pending === 1 ? '1 alteração guardada' : `${pending} alterações guardadas`} no celular para enviar depois.`}
            </span>
        </div>
    );
}
