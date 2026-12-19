import { createClient } from '@supabase/supabase-js';
import { authStorageKey } from './authSession';

const supabaseUrl = 'https://jlikmlezsfexjbchbqmb.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpsaWttbGV6c2ZleGpiY2hicW1iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzE0NjQyNzYsImV4cCI6MjA4NzA0MDI3Nn0.YJDtKvpIAgeiRTh3CbCaZiEk4dBkxlzyFcOeRU_-LSQ';

export const AUTH_STORAGE_KEY = authStorageKey(supabaseUrl);

/**
 * Com sinal fraco a renovação do login pode ficar pendurada por minutos e travar toda a
 * sincronização. Depois de 15 s desiste; o Supabase trata como falha de rede e tenta de novo.
 */
const fetchWithAuthTimeout: typeof fetch = async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (!url.includes('/auth/v1/') || init?.signal) return fetch(input, init);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
        return await fetch(input, { ...init, signal: controller.signal });
    } finally {
        clearTimeout(timer);
    }
};

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
        storageKey: AUTH_STORAGE_KEY,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
    },
    realtime: {
        params: {
            eventsPerSecond: 10,
        }
    },
    global: {
        headers: { 'x-application-name': 'airtech-pro' },
        fetch: fetchWithAuthTimeout,
    }
});
