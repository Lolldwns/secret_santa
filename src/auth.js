// Maps the name + PIN login onto Supabase email/password auth, so nobody gives a real email.
import { EMAIL_DOMAIN } from './config.js';

// Hashed so any name (spaces, emoji) fits an email local part; case and outer spaces are ignored.
export async function nameToEmail(name) {
  const bytes = new TextEncoder().encode(name.trim().toLowerCase());
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const hex = Array.from(digest.slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
  return `n${hex}@${EMAIL_DOMAIN}`;
}

// Supabase needs 6+ characters; the prefix only pads a 4-digit PIN and adds no secrecy.
export function pinToPassword(pin) {
  return `santa-${pin}`;
}
