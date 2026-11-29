// Voice packs: which the server says this person owns, and buying one (the price of a Town Legend).

import { db } from './account';
import { rememberOwnedVoices } from './voice';

export const voiceStatus = async (): Promise<boolean | null> => {
  const { data, error } = await db().functions.invoke('voice-pack', { body: { action: 'status' } });
  if (error) return null;
  const owned = !!(data as { owned?: boolean }).owned;
  rememberOwnedVoices(owned);
  return owned;
};

export const voiceBuy = async (): Promise<{ ok: true } | { ok: false; reason: string }> => {
  const { error } = await db().functions.invoke('voice-pack', { body: { action: 'unlock' } });
  if (error) {
    let reason = 'failed';
    const response = (error as { context?: Response }).context;
    if (response) { try { reason = ((await response.json()) as { error?: string }).error ?? 'failed'; } catch { /* no body */ } }
    return { ok: false, reason };
  }
  return { ok: true };
};
