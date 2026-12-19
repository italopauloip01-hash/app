import { beforeEach, describe, expect, it } from 'vitest';
import type { Session } from '@supabase/supabase-js';
import { authStorageKey, readStoredSession, resolveSession } from './authSession';

const KEY = authStorageKey('https://abc.supabase.co');
const expired = { access_token: 'x', refresh_token: 'y', expires_at: 1, user: { id: 'user-1' } } as Session;

describe('sessão sem internet', () => {
    beforeEach(() => localStorage.clear());

    it('usa a mesma chave padrão do supabase-js', () => {
        expect(KEY).toBe('sb-abc-auth-token');
    });

    it('token vencido sem conseguir renovar: continua logado', () => {
        localStorage.setItem(KEY, JSON.stringify(expired));
        expect(resolveSession('INITIAL_SESSION', null, KEY)?.user.id).toBe('user-1');
    });

    it('logout encerra a sessão', () => {
        localStorage.setItem(KEY, JSON.stringify(expired));
        expect(resolveSession('SIGNED_OUT', null, KEY)).toBeNull();
    });

    it('sem sessão guardada, ou com dado corrompido, pede login', () => {
        expect(resolveSession('INITIAL_SESSION', null, KEY)).toBeNull();
        localStorage.setItem(KEY, '{quebrado');
        expect(readStoredSession(KEY)).toBeNull();
    });
});
