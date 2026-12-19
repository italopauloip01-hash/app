import type { AuthChangeEvent, Session } from '@supabase/supabase-js';

/** Mesma chave que o supabase-js usa por padrão (mudar isso deslogaria todo mundo). */
export function authStorageKey(supabaseUrl: string): string {
    return `sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`;
}

/** Sessão guardada no aparelho, mesmo com o token vencido. */
export function readStoredSession(storageKey: string): Session | null {
    try {
        const session = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as Session | null;
        return session?.user?.id && session.refresh_token ? session : null;
    } catch {
        return null;
    }
}

/**
 * O token vence em ~1 hora. Sem internet o Supabase não consegue renová-lo e informa
 * sessão nula, mas mantém a sessão guardada no aparelho (só a apaga no logout ou se o
 * servidor a recusar). Enquanto ela estiver guardada, o usuário continua dentro do app.
 */
export function resolveSession(event: AuthChangeEvent, session: Session | null, storageKey: string): Session | null {
    if (session) return session;
    if (event === 'SIGNED_OUT') return null;
    return readStoredSession(storageKey);
}
