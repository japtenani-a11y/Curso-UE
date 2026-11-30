const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export async function apiGet<T>(caminho: string): Promise<T> {
  const r = await fetch(`${BASE}${caminho}`, { credentials: 'include' });
  if (!r.ok) throw new Error(`GET ${caminho}: ${r.status}`);
  return r.json() as Promise<T>;
}

export async function apiPost<T>(caminho: string, corpo: unknown): Promise<T> {
  const r = await fetch(`${BASE}${caminho}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  if (!r.ok) throw new Error(`POST ${caminho}: ${r.status}`);
  return r.json() as Promise<T>;
}
