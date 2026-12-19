import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import { supabase, AUTH_STORAGE_KEY } from '../lib/supabaseClient';
import { readStoredSession, resolveSession } from '../lib/authSession';
import { ensureLocalDataOwner, flushOutbox, getPendingChangesCount, subscribeToRealtime, syncDatabase, unsubscribeFromRealtime } from '../lib/supabaseOperations';

const RETRY_MIN_MS = 30000;
const RETRY_MAX_MS = 600000;

interface AuthContextType {
    user: User | null;
    session: Session | null;
    loading: boolean;
    /** Retorna false se não conseguiu sair (sem conexão com o servidor). */
    signOut: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType>({
    user: null,
    session: null,
    loading: true,
    signOut: async () => false,
});

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    // Começa pela sessão guardada no aparelho: o app abre na hora, com ou sem internet
    const [session, setSession] = useState<Session | null>(() => readStoredSession(AUTH_STORAGE_KEY));
    const [loading, setLoading] = useState(session === null);
    const user = session?.user ?? null;
    const userId = user?.id;

    useEffect(() => {
        supabase.auth.getSession()
            .then(({ data }) => setSession(data.session ?? readStoredSession(AUTH_STORAGE_KEY)))
            .finally(() => setLoading(false));

        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, newSession) => {
            setSession(resolveSession(event, newSession, AUTH_STORAGE_KEY));
            setLoading(false);
        });

        return () => subscription.unsubscribe();
    }, []);

    // Um único ponto que inicia/encerra a sincronização. Depende só do id do usuário,
    // para não reiniciar a cada renovação de token.
    useEffect(() => {
        if (!userId) {
            unsubscribeFromRealtime();
            return;
        }

        let cancelled = false;
        let lastSync = 0;
        let lastSyncOk = false;
        const sync = async () => {
            lastSync = Date.now();
            lastSyncOk = (await syncDatabase()).ok;
        };

        // Pede ao navegador para não apagar os dados do app quando faltar espaço no celular
        navigator.storage?.persist?.().catch(() => { /* navegador sem suporte */ });

        (async () => {
            await ensureLocalDataOwner(userId);
            if (cancelled) return;
            subscribeToRealtime(userId);
            await sync();
        })().catch(err => console.error('Falha ao iniciar sincronização:', err));

        // Com sinal fraco o celular diz que está online e o envio falha sem aviso nenhum.
        // Enquanto houver pendência, tenta de novo: 30 s, 1 min, 2 min... até 10 min.
        let retryDelay = RETRY_MIN_MS;
        let retryTimer: ReturnType<typeof setTimeout>;
        const retry = async () => {
            if (navigator.onLine) {
                let failing = false;
                if (await getPendingChangesCount() > 0) {
                    await flushOutbox();
                    failing = await getPendingChangesCount() > 0;
                }
                if (!failing && !lastSyncOk) {
                    await sync();
                    failing = !lastSyncOk;
                }
                retryDelay = failing ? Math.min(retryDelay * 2, RETRY_MAX_MS) : RETRY_MIN_MS;
            }
        };
        const scheduleRetry = () => {
            clearTimeout(retryTimer);
            retryTimer = setTimeout(() => {
                retry()
                    .catch(err => console.warn('Nova tentativa de envio falhou:', err))
                    .finally(() => { if (!cancelled) scheduleRetry(); });
            }, retryDelay);
        };
        scheduleRetry();

        // A internet voltou: envia o que ficou guardado e busca o que mudou
        const onOnline = () => {
            retryDelay = RETRY_MIN_MS;
            scheduleRetry();
            subscribeToRealtime(userId);
            sync().catch(err => console.warn('Sincronização ao voltar a internet falhou:', err));
        };
        window.addEventListener('online', onOnline);

        // Ao voltar para o app (celular saiu do bolso, trocou de app, aba voltou ao foco),
        // busca o que mudou em outros aparelhos. O tempo real pode ter caído no meio-tempo.
        const onVisible = () => {
            if (document.visibilityState !== 'visible' || Date.now() - lastSync < 30000) return;
            subscribeToRealtime(userId);
            sync().catch(err => console.warn('Sincronização ao voltar falhou:', err));
        };
        document.addEventListener('visibilitychange', onVisible);

        return () => {
            cancelled = true;
            clearTimeout(retryTimer);
            window.removeEventListener('online', onOnline);
            document.removeEventListener('visibilitychange', onVisible);
            unsubscribeFromRealtime();
        };
    }, [userId]);

    const value = useMemo(() => ({
        user,
        session,
        loading,
        signOut: async () => {
            const { error } = await supabase.auth.signOut();
            return !error;
        },
    }), [user, session, loading]);

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};
