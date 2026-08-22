import { Injectable, signal } from '@angular/core';

export type ClientType = 'private' | 'company';

interface StoredClientSession {
  readonly clientType: ClientType;
  readonly displayName: string;
}

const STORAGE_KEY = 'pulse-bank-client-session';

@Injectable({ providedIn: 'root' })
export class ClientSessionService {
  private readonly initialSession = readStoredSession();

  readonly clientType = signal<ClientType | null>(this.initialSession?.clientType ?? null);
  readonly displayName = signal(this.initialSession?.displayName ?? '');

  login(clientType: ClientType, displayName: string): void {
    const session: StoredClientSession = { clientType, displayName: displayName.trim() };
    this.clientType.set(session.clientType);
    this.displayName.set(session.displayName);
    globalThis.sessionStorage?.setItem(STORAGE_KEY, JSON.stringify(session));
  }

  logout(): void {
    this.clientType.set(null);
    this.displayName.set('');
    globalThis.sessionStorage?.removeItem(STORAGE_KEY);
  }
}

function readStoredSession(): StoredClientSession | null {
  try {
    const value = globalThis.sessionStorage?.getItem(STORAGE_KEY);
    if (!value) return null;
    const session = JSON.parse(value) as Partial<StoredClientSession>;
    if (session.clientType !== 'private' && session.clientType !== 'company') return null;
    if (typeof session.displayName !== 'string') return null;
    return { clientType: session.clientType, displayName: session.displayName };
  } catch {
    return null;
  }
}
