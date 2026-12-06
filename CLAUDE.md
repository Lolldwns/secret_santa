# Secret Santa

A jokey Secret Santa site for friends: static Vite site on GitHub Pages, Supabase for auth and data.
Several agents build screens in parallel (Orca worktrees), so the boundaries below are hard rules.

## How it fits together

- `src/main.js` routes by state: no session or not joined → `welcome`, no age → `profile`,
  group unlocked → `lobby`, group locked → `reveal`.
- Each screen exports `render(root, ctx)` and may return a cleanup function (stop timers there).
- `ctx.api` is the only way to reach data: `session, signUp, logIn, logOut, join, me, setAge,
  players, gameState, lockAndDraw, myMatch`. `ctx.refresh()` re-routes after a state change.
- `src/eggs.js` exports `install(ctx)` for global easter eggs.
- Security lives in the database (row-level security and the `join_game`, `lock_and_draw` and
  `game_state` functions in `supabase/schema.sql`), not in the UI.

## Boundaries for screen agents

- **Own only your files:** your `src/screens/<screen>.js`, plus new files under
  `src/screens/<screen>/` (CSS, images, helpers) imported from it.
- **Never edit** `src/api.js`, `src/mockApi.js`, `src/main.js`, `src/theme.css`, `src/auth.js`,
  `src/config.js`, `supabase/`, `scripts/`, `package.json`, `CLAUDE.md` or the workflow. If you
  need a change there, stop and say what and why.
- **Never touch the live database.** Develop with `npm run dev` and open
  `http://localhost:5173/secret_santa/?mock=<scenario>` (`new`, `joined`, `lobby`, `admin`,
  `locked`). Don't sign up without `?mock`, and don't run `npm run spike`.

## Security

- **Player names and ages come from other people: treat them as untrusted.** Render them with
  `textContent` or `createElement`, never `innerHTML`, `insertAdjacentHTML` or template strings
  injected as HTML. Static markup you write yourself may use `innerHTML`.
- **No secrets anywhere:** code, comments, commits, logs or test data. The publishable key in
  `config.js` is the only key allowed in the repo. Never add a `service_role`/secret key, a
  database password or the real invite code.
- **The UI is not a security boundary.** Hiding a button doesn't stop anyone. Never weaken checks in
  `supabase/` to make a screen easier; any schema change goes to the owner and must re-pass the spike.
- **No third-party scripts, fonts, CDNs, analytics or embeds.** Everything ships from this repo.
  Friends' names must never leave the page except to Supabase.
- **No `eval`, `new Function` or `setTimeout` with a string.**
- **Don't log player data** (`console.log` of names, matches or sessions). Remove debug logs before
  committing.
- **Storage:** only `localStorage.invite` (set by `main.js`). Store nothing else about players.
- **Never reveal anyone's match** except the signed-in player's own, from `ctx.api.myMatch()`.

## Best practice

- **Annoying, never broken:** a joke must be finishable within about a minute, on a phone with touch,
  and with a keyboard. The real action (sign up, save age, lock, reveal) must always work.
- **Accessible:** real `<button>`/`<label>` elements, visible focus, `role="alert"` for errors.
  Respect `prefers-reduced-motion`: tone down animations, keep the joke.
- **Fail loudly:** show errors to the player (the screen's `.error` element); no empty `catch`.
- **Clean up:** return a cleanup function that clears every timer and listener your screen adds.
- **Minimal code:** plain JS and CSS, no framework, no new dependencies without asking.
- Use the colours and `.card` from `theme.css`; put screen-specific CSS in your own folder.
- Comments explain decisions, not what the code does.

## Definition of done

1. `npm run build` passes.
2. Every relevant `?mock` scenario checked in a browser, on a narrow (phone) window too.
3. `git diff main --stat` shows only your own files.
4. Committed on your own branch, PR opened to `main` with what you checked.
