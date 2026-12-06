# Orca prompts for Phase 2

One Orca worktree per prompt, each branched from `main` after the skeleton is merged.
Every agent reads `CLAUDE.md` automatically; the prompts only add the screen-specific brief.

| Terminal | Branch | Owns | Run as |
|---|---|---|---|
| 1 | `screen/welcome` | `src/screens/welcome.js` | single agent |
| 2a–2c | `screen/profile-a`, `-b`, `-c` | `src/screens/profile.js` | **fan-out ×3**, merge the funniest |
| 3 | `screen/lobby` | `src/screens/lobby.js` | single agent |
| 4 | `screen/reveal` | `src/screens/reveal.js` | single agent |
| 5 | `eggs` | `src/eggs.js` | single agent |

Review is the bottleneck, not the agents: start 2a–2c and 4 first, then 1, 3 and 5.

---

## 1. Welcome (sign up / log in)

> Read CLAUDE.md and follow it strictly. Work on branch `screen/welcome`. You own only
> `src/screens/welcome.js` and `src/screens/welcome/`.
>
> Make the welcome screen funny and mildly infuriating. Keep the existing behaviour: sign up calls
> `ctx.api.signUp(name, pin)` then `ctx.api.join(name, ctx.invite())`; log in calls `ctx.api.logIn`
> and joins if `me()` is null and an invite exists. PIN stays exactly 4 digits.
> Ideas (pick 2–3, don't do all): a PIN pad whose digits shuffle after every press; name rules that
> escalate ("must contain a festive word" then "must not"), which must accept any reasonable name
> after one attempt; a log-in button that pretends to be shy. Test with `?mock=new`
> (log-in PIN in mock is 1234).

## 2. Profile: the infuriating age picker (fan-out ×3)

> Read CLAUDE.md and follow it strictly. Work on branch `screen/profile-<a|b|c>`. You own only
> `src/screens/profile.js` and `src/screens/profile/`.
>
> Replace the age input with the most infuriating age picker you can invent that is still
> completable in under a minute on a phone and with a keyboard, and always saves a whole number
> 0–150 via `ctx.api.setAge(age)` then `ctx.refresh()`. Show the chosen age clearly before saving.
> Be original; don't use a plain slider or number box. Test with `?mock=joined`.

## 3. Lobby

> Read CLAUDE.md and follow it strictly. Work on branch `screen/lobby`. You own only
> `src/screens/lobby.js` and `src/screens/lobby/`.
>
> Make the lobby entertaining while people wait. Keep polling (`players()`, `gameState()`, refresh when
> locked) and the admin-only "Lock group & draw" button calling `ctx.api.lockAndDraw()`. Show each
> player's name (with `textContent`). Ideas: a progress bar that sometimes goes backwards; elves
> complaining in a fake ticker; the lock button dodges the cursor twice, then lets the admin click.
> Show a friendly message if `lockAndDraw` fails (e.g. fewer than 3 players).
> Test with `?mock=lobby` (not admin) and `?mock=admin` (admin, locking moves you to reveal).

## 4. Reveal

> Read CLAUDE.md and follow it strictly. Work on branch `screen/reveal`. You own only
> `src/screens/reveal.js` and `src/screens/reveal/`.
>
> Build the big moment: a present the player "unwraps" (scratch-off canvas, or pull the ribbon) to
> reveal `ctx.api.myMatch()` (name and age). Must work with touch, mouse and keyboard (provide a
> button alternative), and respect `prefers-reduced-motion`. Add a small celebration when revealed.
> Handle `myMatch()` returning null with a joke message. Test with `?mock=locked`.

## 5. Easter eggs

> Read CLAUDE.md and follow it strictly. Work on branch `eggs`. You own only `src/eggs.js` and
> `src/eggs/`.
>
> Implement `install(ctx)` with 3–4 hidden easter eggs that work on any screen without breaking it.
> Ideas: the Konami code makes it snow sideways; typing "grinch" turns the site green for 10 s;
> clicking the page title 10 times makes Santa leave a note. Never block input, never touch
> `ctx.api` beyond read-only calls, and respect `prefers-reduced-motion`. List the eggs in your PR
> description (not in the UI). Test across `?mock=new`, `lobby` and `locked`.
