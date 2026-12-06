-- DESTRUCTIVE: deletes every account, player and match, then unlocks the group. Keeps the invite code.
delete from auth.users;
update public.game set locked = false where id = 1;
