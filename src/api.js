// Real API: the only module that talks to Supabase. Screens use ctx.api, never this directly.
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { nameToEmail, pinToPassword } from './auth.js';

const sb = createClient(SUPABASE_URL, SUPABASE_KEY);

// Supabase errors carry technical text; screens show error.message, so keep it human.
function fail(error) {
  throw new Error(error.message);
}

export const api = {
  async session() {
    const { data } = await sb.auth.getSession();
    return data.session ? { userId: data.session.user.id } : null;
  },

  async signUp(name, pin) {
    const { error } = await sb.auth.signUp({ email: await nameToEmail(name), password: pinToPassword(pin) });
    if (error) fail(/already registered/i.test(error.message) ? { message: 'That name is taken. Log in instead?' } : error);
  },

  async logIn(name, pin) {
    const { error } = await sb.auth.signInWithPassword({ email: await nameToEmail(name), password: pinToPassword(pin) });
    if (error) fail({ message: 'Wrong name or PIN.' });
  },

  async logOut() {
    await sb.auth.signOut();
  },

  async join(name, invite) {
    const { data, error } = await sb.rpc('join_game', { p_name: name, p_invite: invite });
    if (error) fail(error);
    return data;
  },

  // Returns the signed-in user's player row, or null if they haven't joined yet.
  async me() {
    const s = await this.session();
    if (!s) return null;
    const { data, error } = await sb.from('players').select('*').eq('user_id', s.userId).maybeSingle();
    if (error) fail(error);
    return data;
  },

  async setAge(age) {
    const s = await this.session();
    const { error } = await sb.from('players').update({ age }).eq('user_id', s.userId);
    if (error) fail(error);
  },

  async players() {
    const { data, error } = await sb.from('players').select('user_id, name, age, is_admin').order('joined_at');
    if (error) fail(error);
    return data;
  },

  async gameState() {
    const { data, error } = await sb.rpc('game_state');
    if (error) fail(error);
    return data;
  },

  async lockAndDraw() {
    const { error } = await sb.rpc('lock_and_draw');
    if (error) fail(error);
  },

  // The player you buy for, or null before the draw. RLS returns only your own row.
  async myMatch() {
    const { data, error } = await sb.from('assignments').select('receiver').maybeSingle();
    if (error) fail(error);
    if (!data) return null;
    const { data: p, error: e2 } = await sb.from('players').select('name, age').eq('user_id', data.receiver).single();
    if (e2) fail(e2);
    return p;
  },
};
