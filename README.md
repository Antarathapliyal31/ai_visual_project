# Last One Awake

A 3D stealth game about a cat wrecking an apartment at 3 a.m. Every object is a real rigid body, every crash makes noise, noise wakes the owner, and once he's up he hunts you. Nothing about the destruction is scripted.

CS 549 — Computer Graphics & Visual Computing, Fall 2026 · Rutgers.
Group: Rushi Patel (leader), Dharm Patel, Antara Thapliyal, Christina Ross.

**Live build:** https://aivisualproject.vercel.app/harness/play.html (also on GitHub Pages: https://antarathapliyal31.github.io/ai_visual_project/harness/play.html)
**Mockup (previous Matter.js version):** https://lastoneawake.netlify.app/
**Repo:** https://github.com/Antarathapliyal31/ai_visual_project
**The game:** `harness/play.html` (serve the repo, below). Everything unlocked: log in on the menu as **admin** (ask the team for the password), or add `?unlock=all` to the address.

---

## For teammates: read this first

This README is the source of truth for how we build the project. If anything you were told elsewhere contradicts it, this file wins. If you need a change here, open a PR against the README itself so everyone sees the new rule.

Three documents to know:
- **This file** — what the project is, how to run it, how the code is organised, who owns what
- **Assignment 2** (`docs/Assignment2_Last_One_Awake_v2.docx`) — the committed PRD, tech spec and MVP definition
- **Project plan** (`docs/Project_Plan_Team_Split.pdf`) — the four-workstream split, weekly schedule, risks and contracts

If you joined the team mid-week, read those two docs before writing any code.

---

## Sound (Dec 10)

The game was silent until now. Every sound is made in code with the Web Audio API when it plays, so there are no sound files and nothing to license. Almost all of it comes from events the game already had:
- **Impacts** are the noise model's own events (`src/noise`), the same ones the owner hears. Each plays as the two materials that met: a mug's ring over the floor's knock, a book's slap, the cat's soft paws. Its level is the noise model's loudness, louder the nearer it was to his head, so what the player hears is what wakes him. The cat's own landings, which the noise model pads, play a little louder (`catBoost`) so the player hears their jumps.
- **Breaking:** a crack and a scatter of shards; the pieces then clink on their own, as impacts.
- **The swat:** a whoosh, and a tap of what the paw hit.
- **The owner:** snoring while he sleeps (softer as the meter nears stirring), the sheets as he stirs, sits up or gets up, and footsteps once he is out of bed.
- **Jingles:** a mission done, the chaos goal, caught, dawn and a quiet night.

The mix is three buses (sound effects, the owner, jingles) into a limiter, with at most 16 sounds at once and 5 new impacts a frame (the loudest). The end of a night ducks the room under its jingle, pause holds the sound where it is, and the menus are silent. Browsers allow no sound before the first click or key press, so it starts then. **Sound on/off** is on the menu and the pause screen, and the choice is kept (`loa.sound`).

Levels were set by measuring each sound on its own, including the part a laptop speaker can play: the footsteps and the snoring first had nearly all their energy below 250 Hz, where a laptop plays almost nothing, and now carry a knock and a throat resonance it can. On a laptop speaker a plate smashing is the loudest thing (about −15 dBFS over 50 ms), things knocked to the floor come next (−24 to −27), then his footsteps (−30 to −32), the snoring (−35) and the cat's own landings (−37 to −43). A sound costs about 0.1 ms of main-thread time; the audio itself runs on the browser's audio thread.

Code: `src/audio/plan.js` decides what plays, how loud and from where (plain data, headless), `src/audio/synth.js` builds the Web Audio nodes, and `src/audio/index.js` is the game's sound (starting it, pause, mute, the per-frame budget). Every number is in `tuning.sound`. Tests: `tests/audio/sound.test.js`, with a stand-in for Web Audio (`tests/helpers/fakeAudio.js`) that throws where a browser would.

## Quieter paws (Dec 2)

The owner was far too sensitive to the cat itself. Measured in the original room:
- one jump beside the bed took his wake meter to 0.42, nearly sitting up;
- three jumps got him out of bed;
- three jumps 2.4 m away made him sit up.

A landing is a 3 kg cat stopping, 13–15 N·s, and the padding only cut that to about a third. Now the cat's own bumps and landings are quieter (`tuning.noise.catFactor` 0.35 → 0.15). They can also take his wake meter no higher than stirring (`catWakeCap` 0.2, applied in `createNoise`): jumping beside his head again and again makes him stir at most, and only what the cat knocks over or breaks gets him up. He still hears it: a landing right next to him while he is up still draws him over. The tests are in `tests/noise/catNoise.test.js`, and the coupling proof is unchanged.

## More for the cat to wear (Dec 2)

Stars now dress the cat as well as colour it. On top of the five skins there are four slots, one thing in each (`src/core/progress.js` `ACCESSORY_SLOTS`; drawn in `harness/look/catMesh.js`):

| Slot | Choices (stars to open) |
|---|---|
| Neck | bandana (2), red collar (5), bow tie (9), blue collar with a bell (12) |
| Outfit | striped sweater (4), yellow raincoat (13), hero cape (19) |
| Hat | beanie (10), party hat (16), crown (30) |
| Eyes | sunglasses (25) |

Each slot keeps its choice (`loa.collar`, `loa.outfit`, `loa.hat`, `loa.eyes`). The menu shows each one's icon, or, while locked, the stars it needs. The end of a night names what it opened. Clothes hang on the torso, so they breathe with it; hats and glasses ride on the head and turn with it. Everything shows through furniture in the cat's silhouette. The admin login and `?unlock=all` open them all.

The admin password can also be changed by editing `admin-password.local.txt` and then running `node scripts/set-admin-password.mjs --from-file`. Editing the file alone changes nothing, because the game checks the hash in `harness/admin-config.js`.

## Final build (Dec 1): the playtest fixes, an admin login, and missions for every room

From the Assignment 6 playtests (five classmates, Nov 23–24) and the Week 14 plan. `npm test` runs 443 tests in 34 files.

- **An admin account.** On the menu, the name `admin` asks for a password (the Play button reads "Log in"). The right one opens every difficulty, skin and accessory for that browser tab, as `?unlock=all` does, and admin nights stay off both leaderboards; another name logs it out. Only a salted hash of the password is in the repo (`harness/admin-config.js`, PBKDF2-SHA-256, checked by `src/core/admin.js`): set a new one with `node scripts/set-admin-password.mjs`, or `--generate` a random one into `admin-password.local.txt`, which git ignores. The game is a static page, so this keeps the password out of the public code; it guards nothing that matters.
- **How to play, and a tidier menu.** A card explains the owner's plaque (the wake bar and its marks, the four suspicion dots, what he does out of bed, the fan on the floor, where hiding is safe) and the keys. It opens by itself before each player's first night, and the menu's "How to play" opens it any time. The keys moved off the menu, which fits a laptop screen again; each locked skin and accessory shows the stars it needs. (A playtester found the menu cluttered and the owner's states unclear.)
- **Resume after another tab.** Switching tabs pauses the night (`visibilitychange`); a window blur pauses only if the page really lost focus. A late "pointer lock lost" event, which some browsers send after the page comes back, no longer pauses the night again the moment Resume is pressed: only losing a lock taken since the last start or resume counts. (A playtester had to close the game and start again.)
- **Frame-rate drops.** Three causes, measured in Chrome on Dec 1 by flinging all 70 props at once:
  - the shards' break faces have their own material, compiled the first time something broke: a 143 ms frame at the first smash of a night. Every material debris uses is now compiled on the first frame of each night, when the room's lamps are in (`precompileDebris`);
  - a big smash wakes up to 83 bodies, and a physics step goes from 0.3 ms to 3 ms (95th percentile) on the M4; on a slower laptop the steps owed piled up. Physics now gets at most 10 ms a frame; past that the world runs a little slow for a moment instead of the frame rate falling;
  - the quality watchdog (now `src/core/frameWatch.js`, with tests) counted the gap after a switch back from another tab as a slow frame, showed "0 fps" and could drop the full look at once. A gap over 0.25 s is now a stall, not slowness, and each night and resume has a short warm-up.
  `game.perf` keeps the slowest frames of a night with what was going on (physics time and steps, bodies awake, debris, the owner's state, the view); with `?perf` the end of the night prints them as a table.
- **The owner's head in bed.** Sitting up, he turned his head towards a noise, and something just behind him (the cat on his pillow) swung it from shoulder to shoulder: 31 times in 8 s at up to 5.5 rad/s in a test. Now he keeps to the shoulder he is turned to, ignores what is right by his head, and turns at most 1.6 rad/s (`tests/ai/ownerHead.test.js`); lying down, his head no longer rolls across the pillow.
- **A lighter full look.** The ambient occlusion is blended at 0.6 of its strength: at full strength the walls, the wardrobe and every crease went dark ("so dark and murky" next to the plain render).
- **Missions for every room.** Gemini wrote the missions of the last 14 rooms (Dec 1; transcript in `docs/level-runs/`), each checked against its room; no room falls back to the built-in ones now.
- **Difficulty measured as the game plays.** A hiding place counted as safe only if the owner's crouch couldn't find it, but he hasn't crouched to look since Nov 23. Now `validate.js` counts every hiding place as unsearched (any of them may be a 'hide' mission), and as safe for the difficulty if he can't see into it from where he stands (no more exposed than its warning, 15%). Every room's score fell, so the score now maps to 1–5 at breaks set in the gaps between the 23 rooms' scores (`DIFFICULTY_BREAKS`), and the rooms were re-scored: 10 Easy, 6 Medium, 7 Hard (was 9 / 8 / 6), the original room the hardest.
- **The shared leaderboard.** On Dec 1 its Supabase project's address no longer resolved: free projects are paused after a week unused. The game falls back to each computer's board until the project is restored from the Supabase dashboard.

## A mouse-steered camera, and the whole room with the mouse as the default (Nov 23)

- **The mouse turns the camera** (`setFree` and `look` in `src/player/chaseCamera.js`). The new default view sits behind the cat like the follow camera, but stays where the mouse turns and tilts it (`CHASE.sensitivity`, `lowest`, `highest`). Clicking the game hands it the mouse (pointer lock), and Esc gives the mouse back and pauses. While the game has the mouse, a click swats as J does. When it doesn't, a prompt asks for the click.
- **In that view the keys move the cat the way the camera looks** (`cameraRelativeInput`), as in GTA on a computer: W away from the camera, S towards it, A and D to the sides, with the cat turning to face where it goes. Shift runs in any direction.
- **Two settings, set separately:**
  - **C** switches the camera: the whole room (the default), or behind the cat;
  - **M** switches the steering: the mouse (the default), or the keys alone.

  With the mouse, the whole-room view opens from the front, as on the menu. It turns round the room and tilts as the mouse moves, and W A S D move the cat up, left, down and right on the screen (`turnRoom`). With the keys alone, A and D turn the cat and the camera swings round behind it by itself; behind the cat, that is the follow camera. Both are kept, in `loa.cam` and `loa.steer`. Everyone starts in the whole room with the mouse, whatever the earlier `loa.camera` setting said.
- **The hints and the menu's controls** match the camera in use.
- **For D:** `window.game` has `chase` (the camera rig), `steer` and `turnRoom`.

## Names, a leaderboard, and what stars unlock (Nov 23)

- **A name before playing** (`src/core/players.js`). The menu asks for a name, and Play waits for one. Each name has its own stars, and so its own unlocked rooms, skins and accessories. The stars won before there were names go to the first name typed in. Keys typed in the name box don't reach the game, except Enter, which starts the night.
- **A leaderboard** beside the menu (`src/core/board.js`) ranks players by stars, then by rooms finished (rooms with a won night). The end screen says where you stand. For now it shows the players on that computer. It goes shared and online once the free Supabase table in `docs/leaderboard.md` is set up and switched on in `harness/board-config.js`. If the table can't be reached, the game falls back to that computer's players.
- **The menu says what stars unlock**, worked out from the same numbers that do the unlocking:
  - skins: Ginger 3★, Grey 8★, Black 14★, Tuxedo 22★;
  - accessories: a red collar 5★, a blue collar with a bell 12★;
  - rooms: Medium 6★, Hard 15★.

  The cat's looks on the menu are labelled Skin and Accessory.
- **Shift speeds up backing up too:** 1.8 m/s instead of 0.96 (`runSpeed` × `reverseFactor`).
- **For D:**
  - progress in `play.html` is per player now: `players.current.stars` replaces `loa.stars`, which is only read once, for the first player;
  - `window.game` has `players`, `startNight` and `showBoard`.

## The whole-room view turns with the cat (Nov 23)

- **It stays behind the cat** (`harness/play.html`). During a night, the whole-room view (C) swings round the room to stay behind the cat, as the chase camera does but more slowly (`OVERVIEW_TURN`), so W always sends the cat up the screen. H puts it straight behind the cat. It isn't dragged round by hand during a night; scroll still zooms. The menu shows the diorama from the south-east as before.
- **The walls nearest the camera are left out as it turns** (`look/room.js`). Each of the four walls is its own group, with its baseboard, its crease, its pictures and its window; the window goes with whichever wall its sill stands against. `room.setWalls({ from })` hides the walls between the camera and the room, while edge-on walls still stand. The ceiling is only for the chase view: `setWalls({ ceiling: true })` puts up all four walls and the ceiling. Without a call the room looks as it always has (north and west walls). Each wall's parts are merged within it, so the draw calls stay about the same.
- **For D:** `room.setClosed(on)` is replaced by `room.setWalls({ from, ceiling })`, and `window.game` has `overviewYaw`.

## The owner gets back to bed sooner, and a faster run (Nov 23)

After one crash, with the cat hidden, he is now back in bed 13 s after the crash (was 20) and asleep at 17 s (was 24). Seen and then lost under the bed, he is back in bed about 10 s later.

- **Fixed: he stood frozen for about 5 s before walking back** (`src/ai/owner.js`). Once he had looked round everywhere he had to, the behaviour tree still said "search" for a while. On every physics step he decided again, set off for bed, and never took a step. Now only a new lead sends him off again (`newLead()`): a noise or sighting more than a metre from where he has already looked round (`SAME_PLACE`).
- **At the bedside** he looks round for 1.5 s (`tuning.owner.bedsideLook`). Then, if he hasn't seen the cat for 2 s (`settleAfter`), he lies down, however awake he still is; lying down calms him to drowsy, and a new noise gets him up again. Before, he waited at the bedside for the wake meter to drain below standing.
- **One look round** where the noise was: `scanTime` 2.5 → 2.0 s. A second clatter within a metre of the first no longer gets a second look round.
- **A faster run:** Shift now runs the cat at 3.0 m/s (`tuning.cat.runSpeed`, was 2.6); walking stays 1.6.
- **For C:** the crash test in `tests/ai/owner.test.js` now checks he is back in bed within 16 s, and never stands frozen with somewhere to walk to.

## Slower, Shift to run, a bookshelf the cat can raid, and an owner who faces where he looks (Nov 23)

- **Slower, with Shift to run** (`tuning.cat`, `src/player/input.js`). The cat walks at 1.6 m/s (was 2.0); `groundAccel` 6.4 and `brakeAccel` 13 keep its start and stop as quick. Holding Shift runs it at 3.0 m/s (`runSpeed`), forwards only. The owner walks at 0.9 m/s (was 1.1) and chases at 1.3 (was 1.6), so the walking cat still outruns him by a quarter.
- **He faces where he looks and walks** (`look/ownerMesh.js`). The model faces -x, but `yawFor` turned it as if it faced +z, so his body stood a quarter turn off his heading: his vision cone came out of his side, and he walked sideways. Kneeling up in bed had the same error (`BED_YAW`). Now his body and his cone agree to within a few degrees, standing, walking, chasing and sitting up. Lying down is unchanged: he sleeps on his side, which the duvet is shaped to.
- **His legs keep pace with him.** The walk and run clips used to play at full speed whatever he was doing. Measured from the model, a planted foot slides back at about 1.65 m/s in the walk clip and 5.0 m/s in the run, so his legs went 1.5 and 3 times too fast. Now the clips play at the pace he really moves at, and a chase slower than 2.2 m/s is a brisk walk.
- **The bookshelf has room for the cat** (`SHELF_FILL` in `physics/roomScene.js`, shared with `levels/props.js`). Its two lowest shelves are half full, leaving a 40 cm opening at the right-hand end. The cat walks into the bottom one, and jumps into the next from a run-up. With fewer books the original room has 70 props (was 78) and a chaos goal of 260 (was 280).
- **The swat sends things the open way** (`swat()` in `src/player/cat.js`; `tuning.swat.hookGap`, `hookSpeed`, `hookHigh`). A swat pushes things away from the cat, which used to leave books on a shelf going nowhere. Now, if the target is jammed that way (a wall or a shelf's back right behind it, or a packed row of books ending at one), the paw sends it the most open way across the floor instead, catching it high so it tips over:
  - back past the cat, hooking it off a shelf from in front;
  - or out to a side, sweeping it out of a shelf from inside.

  Three swats knock 5-7 books out from the floor, or from inside either of the two lowest shelves; a jump and a swat reaches the second shelf from the floor.
- **He goes the short way** (`route()` in `src/ai/navigation.js`). His walks and chases follow a 15 cm grid of the open floor, pulled straight, instead of the hand-placed waypoints, which could send him off to one side or behind him to get round a table he could see over. In simulated chases he ran away from a cat he had just seen in 7 of 113; now it's 1 of 113 (a short sidestep along a wall). A spot he can't stand on, like under the desk, takes him to the floor right in front of it. `path()`, the waypoint route, is unchanged for `validate.js`, whose measures use it.
- **For C:**
  - `owner.js` walks by `nav.route`, falling back to `nav.path`; the route tests are in `tests/ai/owner.test.js`;
  - `ownerMesh.js` has the facing fix.
- **For D:**
  - the cat's input has `run` (Shift), and `CAT_KEYS` includes both Shift keys;
  - `contentsOf()` counts fewer books in the original room, so its goal is 260.

## The owner doesn't look under things, and calmer controls again (Nov 23)

The owner shouldn't search under things for the cat, and the controls were still too sensitive. Now:

- **He never looks under things** (`tuning.owner.looksUnder`, off). He still gets up, walks to a noise and looks round, sweeps that part of the room once he has seen the cat, and chases a cat he can see. But a cat that has made it under the bed, the desk or a table is safe there. Christina's hiding-spot checks (crouch at the spot and look in) are still in `src/ai/owner.js` behind the switch, and still tested with it on.
- **"Hide" missions** now mean staying in the hiding place while he is right next to it (up and about, within a metre of its edge), until he moves off without catching the cat: "Stay under the bed while he's right next to it". The missions in `src/levels/missions.js` don't change, because their words come from the data. The prompt for new missions says the same.
- **Calmer controls** (`tuning.cat`):
  - turning 2.2 → 1.5 rad/s (86° a second). It builds up over a quarter of a second (`turnAccel` 6), so a tap turns only a few degrees. It stops within a tenth of a second of letting go (`turnStop` 15, new), so it doesn't drift on;
  - speed 2.4 → 2.0 m/s, reached in a quarter of a second (`groundAccel` 8). His chase drops from 1.9 to 1.6 m/s, so the cat still outruns him.
- **Trying other numbers:** `harness/play.html?turn=1.2&speed=1.8` sets the turn rate (rad/s) and top speed (m/s) without a code change.
- **Still to decide:** the rooms' difficulty scores (`validate.js`) still count the hiding places he couldn't see into even crouching. Now that he doesn't look under things, every hiding place is safe, so rooms play a little easier than their tier says. Re-scoring would move some rooms between tiers.
- **For C:** `owner.js` checks hiding places only with `looksUnder`; the crouch tests in `tests/ai/owner.test.js` and `tests/levels/levels.test.js` turn it on. `chaseSpeed` is 1.6.
- **For D:** `contentsOf()` also returns the room's hiding places (`spots`), which the hide mission uses.

## A camera behind the cat, and calmer controls (Nov 23)

The cat was steered from the fixed overview, and its controls were twitchy: it turned at 3.2 rad/s at once, reached full speed in a tenth of a second and crossed the room in 2 s. Now:

- **A chase camera** (`src/player/chaseCamera.js`): a third-person view, as in a driving game. It sits 1.5 m behind the cat and 0.8 m above it, and swings round behind it as it turns, with a lag (`CHASE.yawRate`). It stays in the room:
  - a wall or tall furniture behind the cat pulls it in. Low furniture right behind the cat (the desk, the bed) it looks over from higher up. With a wall right behind the cat, it comes in close over the cat's head;
  - a cat under the bed, the desk or a table is watched from above it, through the cat's see-through silhouette;
  - it never looks down more steeply than 50°.

  It is headless (plain numbers, no Three.js) and tested in `tests/player/chaseCamera.test.js`.
- **C** switches between the chase camera and the old overview; the choice is kept in the browser. **H** puts the camera back behind the cat. The menu, pause and end screens show the overview as before.
- **Calmer controls** (`tuning.cat`):
  - speed 3.0 → 2.4 m/s (still faster than his chase, 1.9);
  - turning 3.2 → 2.2 rad/s, easing in and out instead of starting at full rate (`turnAccel` 14 rad/s², `src/player/cat.js`);
  - full speed in 0.2 s, not 0.1 (`groundAccel` 30 → 12), and a gentler stop (`brakeAccel` 40 → 16).
- **The room closes up in the chase view** (`look/room.js`, `setClosed`): the two walls the overview cuts away, and a ceiling, are drawn only while the chase camera is on.
- **The owner fades out of the camera's way** (`look/ownerMesh.js`, dithered with `alphaHash`) when he is within a metre of it and nearer to it than the cat. That happens with the camera over his pillow and the cat under the bed. In front of the cat he is always drawn.
- **Fixed:** after a room change, the missions plaque could keep showing the previous room's missions. It only redrew when progress changed, and both rooms had none done.
- **For D:**
  - `look/pipeline.js` has `setCamera(camera)`, which swaps the camera on every pass, GTAO included;
  - `play.html` keeps the view in `localStorage` (`loa.view`), and `window.game` has `chaseCam` and `view`.

## The owner gives up sooner when he can't see the cat (Nov 23)

After one crash, with the cat hidden under the bed, he used to stay up for about a minute: 7 looks round the room and a hiding place checked, then standing by the bed until the wake meter drained to "asleep". Now he is back asleep in about 23 s (measured, same crash):

- **A noise alone gets a look, not a search** (`src/ai/owner.js`). He walks to it and looks round. He looks into a hiding place only if it's within 1.5 m of the noise (`tuning.owner.checkNearNoise`). The sweep of the room and hiding places further off are for when he has actually seen the cat and lost it.
- **He settles back into bed.** At the bedside, once he is no longer wide awake and hasn't seen the cat for 2 s (`settleAfter`), he lies down, and lying down calms the meter to drowsy (`settleWake`, 0.4). He drifts off in bed, where a new noise can still wake him.
- **His own bumps don't wake him** (`src/noise/noise.js`). Walking into a chair or a plate on the floor used to count as a new noise, which sent him searching again. Impacts involving his body are now ignored. Things he knocks that then clatter still count.
- **For D:** `noise.js` skips impacts involving the owner's body, and the wake meter has `calm(to)`.
- **For C:** `owner.js` tracks `sawCat` (reset when he is back in bed) and uses it to choose between a look and a search. The owner tests in `tests/ai/owner.test.js` cover a noise alone, a lost cat, and his own bumps.

## A goal for every night (Nov 23): chaos goal, missions and stars

Before this, dawn was a win whatever the cat did, so hiding under the bed all night won. Now:

- **Winning a night** means reaching the room's **chaos goal** and not getting caught before dawn (`src/core/round.js`: `start({ goal })`). Dawn below the goal is a new ending, **"A quiet night"** (state `quiet`), and doesn't count as a win. The goal is a quarter of all the chaos the room could make (`tuning.game.goalShare`), rounded to 10: 280 in the original room, 120 to 320 across the others.
- **Missions** (`src/core/missions.js`): two per room, a star each on a won night. Five kinds, all checked by the game:
  - break N plates or mugs;
  - knock N props of a kind off a piece;
  - clear a piece;
  - stay in a hiding place while he looks into it;
  - get within a metre of him while he's up, unseen.

  A mission's text is generated from its data, so what the player reads is what is checked. Gemini writes each room's pair from what the room holds (`node scripts/generate-level.mjs --missions`; saved in `src/levels/missions.js`, prompt in `src/levels/missionPrompt.js`). `validateMissions` checks them and sends the reasons back, the same loop as for rooms. A room without missions gets `defaultMissions()`. So far 9 of the 23 rooms have missions Gemini wrote; then Google's free tier ran out of requests for the day, and the other 14 use the defaults until `--missions` is run again (it picks up the rooms without any).
- **Stars** (`src/core/progress.js`; best per room, kept in the browser): ★ for a won night, plus ★ per mission. Stars open:
  - harder rooms: Medium at 6★, Hard at 15★ (`tuning.game.unlock`);
  - looks for the cat: coats (ginger 3★, grey 8★, black 14★, tuxedo 22★) and collars (red 5★, blue with a bell 12★), painted by `look/catMesh.js` and picked on the menu.

  The original room is always playable from its button.
- **For graders and demos:** `harness/play.html?unlock=all` opens every difficulty and look without earning stars.
- **On screen:**
  - the chaos plaque has a goal bar that turns gold at the goal, and a missions plaque sits under it;
  - toasts announce the goal reached and each mission done;
  - the menu shows each room's goal, missions and best stars;
  - the end screen shows the stars, each mission ✓/✗, and what the night unlocked.
- **For D:** `round.js` has a `goal` (default 0 keeps the old rule), a `quiet` ending, and `goalReached`; see the new cases in `tests/core/round.test.js`.

## Levels (Nov 22-23): rooms LLMs design from a furniture inventory, by difficulty

From the professor's A3 suggestion. On the menu the player picks a difficulty, Easy, Medium or Hard, and the game picks a room of that difficulty they have not played yet; after a round, "Next room" picks another. The rooms are designed by language models from a furniture inventory, checked by a validator, and measured for difficulty; the game ships them as files and never calls a model. `npm test` runs 396 tests in 29 files.

- **The inventory** (`src/levels/inventory.js`): 16 pieces. The 11 in the original room are Dharm's boxes as they are, grouped by piece. Five are new, with new ways to hide: a dining table whose cloth hangs almost to the floor (hidden like under the bed), skirted armchairs (hidden even from a crouch), open cardboard boxes (seen into only from in front of the opening), stacked boxes and a tall wardrobe.
- **A level is data** (`src/levels/compile.js`): wall pieces `{item, wall, at}`, floor pieces `{item, x, z, turn}`, and where the cat starts. Compiling moves and turns each piece's colliders, hiding places and props, and for the bed the owner's home (where he lies, sits up and gets out), and lays a 45 cm grid of points the owner can stand on as his waypoints. The original room is written in the same format, and a test checks that compiling it gives back Dharm's room box for box; the game still plays it on the original constants and hand-placed waypoints, so nothing tested before changes.
- **The validator** (`src/levels/validate.js`) says whether a room is playable and, if not, what to change: pieces overlapping or outside the room, the bed blocked in, a hiding place the owner can't walk to or the cat can't get into, a hiding place in plain view from more than 35% of the floor, under 12 m² of open floor, props that don't settle, fewer than four things to break. Its messages are written for the model to act on: where each piece is, the range a piece outside the room must move into, which of two overlapping pieces to move, what stands where the owner needs to crouch, which way an open box faces and which turn would hide it.
- **Difficulty** (`difficultyOf` in `validate.js`, `src/levels/pool.js`): 1 (easy) to 5 (hard), from five measurements of the room: how much floor the owner sees when he sits up in bed, how many hiding places stay safe when he crouches to look, how many hiding places there are, how far the cat runs from the plates and mugs to a safe one (on the cat's own 10 cm floor grid), and how short his walks to the hiding places are. The game groups 1-2 as Easy, 3 as Medium and 4-5 as Hard. Each room stores the difficulty it measured; a test fails if a room's stored difficulty no longer matches, and `node scripts/generate-level.mjs --rescore` updates them after the scoring changes. The original room measures 4: two hiding places, one of them safe, a long run from the desk.
- **The generator** (`scripts/generate-level.mjs`, with `src/levels/prompt.js` and `generate.js`): the model gets the inventory, the rules, example rooms, the names of the rooms already made, and a target difficulty with what makes a room easy or hard (`--difficulty easy|medium|hard`); answers in the level's JSON schema (structured outputs), and gets the validator's messages back, with a floor plan, the free stretches of wall and the biggest open areas of floor, until the room passes. A passing room goes into `src/levels/catalog.js` with the model, date, theme and the round it passed on, and the whole conversation, every round with the validator's verdict, is saved in `docs/level-runs/`. Three designers plug into the same loop:
  - **Gemini** (`gemini.js`, the default): `gemini-3.8-flash` through Google's Gemini API on its free tier; when a model is busy (free-tier models often are) or rate-limited it hands over to `gemini-4-hydrogen`, then `gemini-3.6-flash`, and the level records which one designed it. A round takes 10 to 30 seconds instead of minutes. Make a key at https://aistudio.google.com/apikey and `export GEMINI_API_KEY=...` (it is read from the environment, never written to a file), then `node scripts/generate-level.mjs --theme "..."`. The free tier allows only a few requests a minute per model: the generator waits and goes round the models again, and if they all stay busy it saves the rounds done and stops (rooms already made are kept). On the free tier Google may use what is sent, here furniture and the game's rules, to improve its products.
  - **A local model through Ollama** (`ollama.js`, `--designer ollama`): `qwen3.5:9b`, free and offline. It made the first four rooms below, at 4 to 43 minutes a room on an M4: it needs thinking on (up to about 2,000 tokens a turn, then it answers from its notes) and sees only its last two answers, since the Mac reads the prompt at about 100 tokens a second.
  - **Claude** (`claude.js`, `--designer claude`): through the Anthropic API (paid, needs a key; not used).

  `--dry-run` prints the prompt; the tests run the loop with fake Gemini, Ollama and Claude replies.
- **The rooms in the game: 22, designed by models**, plus the original. 10 by Gemini `gemini-4-hydrogen` and 8 by `gemini-3.6-flash` through Google's free API tier (`gemini-3.8-flash`, asked first, was always busy), and 4 by `qwen3.5:9b` on this laptop through Ollama. Each was given a theme and a target difficulty; the model chose the furniture, where it goes, the name and the blurb, and the room is filed under the difficulty it measured, not the one asked for (most rooms asked to be medium came out hard). Easy (9): *Artist's studio*, *Student flat the morning after a dinner party*, *Cozy Reading Den*, *Late-night Kitchen*, *Cat lover's flat*, *Cardboard Alley*, *Tea and doilies*, *Teenager's lair*, *Family lounge*. Medium (8): *Plush parlour*, *Home cinema*, *Craft room*, *Student cram pad*, *Minimalist studio*, *Open house*, *First night*, *Converted warehouse*. Hard (6): *The original*, *Sparse Bedroom*, *Home office*, *Guest room*, *Musician's flat*, *Holiday rental flat*. Every run's conversation is in `docs/level-runs/`, including the ones that ran out of rounds or requests.
- **The prompt's examples** (`src/levels/examples.js`) are the original room and three rooms placed by hand in a Claude Code session to show the model valid layouts using the new pieces (a chair clear of the desk's crouch spot, open boxes facing a wall). They are not in the game.
- **In the game** (`harness/play.html`): the menu has the three difficulties (click, or the arrow keys) with how many rooms each has and the stars won in them (a locked one says how many more stars it needs), and the room picked for the chosen one: its name, difficulty, hiding places, who placed its furniture, "Another room" and "The original room". After a round, "Next room" picks an unplayed room of the same difficulty (the default after surviving), "Play again" replays this one (the default after being caught). The rooms played are kept in the browser; once a difficulty's rooms are all played, it starts over. The owner (`owner.js`, new `level` option) sleeps in that room's bed, walks its grid, searches its parts of the room and checks its hiding places. His model (`ownerMesh.setHome`) lies, sits up and climbs out wherever the bed is. The room look (`look/room.js`) builds each piece in its original place and turns it into position. The new pieces have their own look (tablecloth, armchair upholstery, cardboard with tape, wardrobe doors). Pictures go on free wall and rugs under the table and beside the bed (`src/levels/decor.js`). Switching rooms gives back the old room's GPU memory (checked in Chrome: 246 geometries before and after).
- **For Dharm:** `src/collision/staticGeometry.js` is not changed. The levels read `STATIC_BOXES`, `OCCLUDERS` and `HIDING_VOLUMES` as the original pieces, and pass each level's boxes to `createPhysicsWorld({ room })`, which builds them with your `buildStaticGeometry` as before. If you move a box in the original room, its piece moves with it; `tests/levels/inventory.test.js` fails if a box no longer belongs to exactly one piece.

Fixed after the push: under the dining table the owner could find the cat, from a crouch (by design then) and, through the 30 cm gap under the cloth, even standing at a distance when the cat was near the edge. The cloth now hangs from the top's edge almost to the floor, the table hides the cat like the bed does, and two tests check it; the rooms with a table were measured again (most got a level easier).

Still open: play the new rooms in Firefox and Safari. Under an armchair, the bed or the dining table is always safe; only the desk and an open box seen from the front are not.

---

## Beta build (Assignment 5, Nov 11): the owner's new mind, 60 FPS, and a game that looks finished

Same game loop, same URLs (`harness/play.html`; hosted from the `Rushi` branch). `npm test` runs 261 tests in 22 files.

- **Antara's owner AI update is in the game** (`src/ai/ownerStateMachine.js`, `behaviorTree.js`; merged from `christina`). The state machine's stages now step back down as he calms, and it no longer moves him to the noise (both from Dharm's Oct 22 review). The behaviour tree is a selector over a blackboard. He keeps a suspicion meter with four phases (calm, alert, searching, hunting), remembers which part of the room things happened in, and picks a search pattern. In the game (`owner.js`) he walks to the sound first, then sweeps that part of the room with Antara's search anchors, nearest first (`tuning.owner.sweepPoints`), then checks the nearest hiding spot; each sound gets its route once.
- **The HUD shows his suspicion phase**, four pips and a word under the wake meter, and the **wake meter bar itself now shows**: it was an inline element with no width, so only its stage marks were ever drawn.
- **The full look at 60 FPS on a Retina screen** (`look/pipeline.js`). In the alpha every post-processing pass read and wrote a 4x multisampled half-float buffer, which cost more than everything else together. Now only the scene render is multisampled, ambient occlusion runs at half resolution and bloom starts at a quarter: 30 ms a frame -> 12 ms, same picture (compared frame by frame). The render scale is 1.25 at most. Measured in Chrome on an Apple M4 at 1470 x 820 CSS px on a 2x screen: 60 FPS, also with all 79 bodies awake and sleeping off (the alpha: about 21). The quality watchdog steps down to a 1.0 render scale under 55 FPS (a fanless laptop that has got hot) and to the plain render under 40.
- **He sleeps under the covers** (`look/ownerMesh.js`): a duvet in the bed's own blanket, shaped over his body as the model lies, folds back to the foot of the bed as he sits up and stays thrown back while he is up. His raised arm is laid along his side in bed.
- **The cat shows through furniture** (`look/catMesh.js`, an Assignment 2 must-have): under the bed or behind the couch you see a warm silhouette. Each cat mesh has a twin drawn only where it is behind something, and the cat marks its own pixels in the stencil buffer so its far legs never show through its body.
- **GPU memory is given back every round.** A new round threw the old prop meshes and cat away without disposing them: each round left ~135 geometries behind (10 restarts: 381 -> 1,731 geometries, 28 -> 73 MB). Now it stays at 246 geometries and 24 MB, and a restart still takes about 0.1 s.

Still open, for the next weeks: sitting up is still shown as kneeling (the model has no sitting clip); under the bed is always safe; no sound; not yet run in Firefox or Safari; the `Rushi` branch is not merged into `main` yet; the behaviour tree's new suspicion thresholds (0.18, 0.35) and the search anchors are written into the code, not `tuning.js`.

---

## Alpha build (Assignment 4, Oct 26): the whole game loop

`harness/play.html` is now the game: a start menu, a 3-minute night with a pause screen (`Esc`), and two endings, caught (loss) or dawn (win), then play again. The owner is in it and the noise reaches him. Run `python3 -m http.server 8550` in the repo root and open `http://localhost:8550/harness/play.html`; hosted, it is `https://antarathapliyal31.github.io/ai_visual_project/harness/play.html` (GitHub Pages serves the `Rushi` branch). `npm test` runs 254 tests in 22 files.

To make the alpha deadline, Rushi built these in other workstreams' folders, with Claude Code. **Christina and Antara: please review your folders and take them over.**
- **Noise and wake meter** (`src/noise/`, D's). The impact harvester reads solver impulses after each step (new contacts only) and forwards every event to fracture; loudness is `ln(1 + impulse / 0.3 N·s)` times the material pair's loudness (the cat's own contacts padded), falling off with distance to the owner's head; the wake meter drains slowly after 2 s of quiet. Numbers in `tuning.noise`.
- **The owner in the game** (`src/ai/owner.js`, `navigation.js`, `vision.js`, `home.js`, C's). Christina's state machine and behaviour tree are used as they are: they give the stage and the action. `owner.js` carries the actions out: sitting up he can see down the room; standing he gets out of bed on the north side, walks A* paths between 12 waypoints (links found from A's boxes, his footprint swept against them), looks around where the noise was, kneels at a hiding volume's check point to look in, goes back to bed and lies down once the meter has calmed down. He is a kinematic body, so he pushes props aside. His sight is a cone confirmed by A's `lineOfSight` to three points on the cat: under the bed the skirt hides it even from a crouch; under the desk it doesn't. Seen long enough (1.2 s at mid range, quicker close up) or within 75 cm, the cat is caught. Numbers in `tuning.owner`.
- **The round** (`src/core/round.js`, D's): menu, playing, paused, caught, won; the clock and the chaos score (10 per prop knocked over, 40 per one broken; best score kept in the browser).
- **The coupling proof passes** (`harness/scenarios/coupling.js`, headless test): the same swat beside the bed takes him to sitting up (wake 0.55), from the far wall it leaves him asleep (0.10).
- **Drawing** (`harness/look/ownerMesh.js`): Christina's CC0 Quaternius model and its clips (Idle, Walk, Run, Working to kneel and look under things, Punch for the catch), his view drawn on the floor, a z, ? or ! over his head; noise rings where something was heard; a red screen edge while he can see the cat.
- **From the professor's A3 feedback:** the cat can no longer jump out of the room (a jump off the 2 m bookshelf cleared the 2.8 m walls; `createCat` now keeps it inside the walls and under their tops), and it eases into turns instead of spinning like a turntable.

---

## Pillars

Three course pillars, each anchored to real work in our code:

- **Physics & Dynamics.** Material table (ceramic, wood, paper, plastic, fabric, cat) drives friction, restitution, loudness, and break impulse. `cannon-es` integrates the bodies and builds the contact equations; our own Gauss-Seidel pass solves them with warm starting and Coulomb friction, which is what keeps a stack of five plates still and makes the friction column mean something.
- **Collision Detection.** Our own uniform spatial-grid broad phase plugged into `cannon-es`. Ray-vs-AABB and ray-vs-box queries drive the owner's line-of-sight and the cat's ledge checks. A swept-sphere tunneling guard, gated at 1 cm of motion per substep (about 1.2 m/s), stops fast swatted mugs from passing through thin shelves.
- **NPC AI / Behavior Trees.** Wake-state machine (asleep → stirring → sitting up → standing → awake) driven by the noise meter. Once standing, a behavior tree investigates the last noise, searches, checks hiding spots, and returns to bed.

The coupling: the solver's contact impulses are the input to the AI's perception. The two systems share one data path.

---

## What's built so far by Antara(as of Oct 11)

The MVP is a single HTML file in the repo root (`last-one-awake-mvp.html`). It runs end to end: cat moves, bumps things, noise feeds the wake meter, owner wakes up and catches the cat. All built in Three.js + cannon-es, no engine.

**Working:**
- 3D studio apartment: floor, walls, desk with chair, bed with headboard, nightstand with lamp and alarm clock, bookshelf with books and plant, couch with cushions, coffee table with mugs, floor lamp, window with moonlight
- cannon-es physics at a fixed 120 Hz with substeps
- Material system (wood, ceramic, paper, floor) with per-pair friction and restitution
- Swattable knick-knacks that fall only when the cat bumps them
- Cat controller: car-style WASD / arrows, Space to jump, physics body with fixed rotation
- Noise model (D): log-scaled impulse × material loudness × distance attenuation → wake meter
- Wake-state animation: sleeping figure stirs, sits up, stands beside the bed
- Owner catch rule: once standing, walks via a staging waypoint toward the cat; within 0.9 m triggers "CAUGHT!" and a round-end banner
- Tunneling guard: swept-sphere test gated at 5 m/s
- HUD panel with FPS, bodies, pairs, physics step, three test readouts, wake bar, keys-held row
- Three automated test buttons (stacking, tunneling, coupling) with pass/fail banners
- Debug overlay: contact dots, toggles for debug and body sleeping, event log in bottom-left
- Live tuning panel: 9 sliders for noise and wake parameters, saved to localStorage, Reset / Copy JSON actions

---

## What's built so far by Dharm: collision layer (Workstream A, as of Oct 21)

The collision layer is merged into `main` in `src/collision/`. It's plain JS on top of cannon-es with no Three.js, so it runs headless. **All of Workstream A's planned tasks are implemented, and the Tunneling proof passes in Node and in Chrome.** Run `npm install && npm test` to see it: 61 collision tests across 9 files.

**Working:**
- **Static geometry store** (`staticGeometry.js`). The whole room as data (`STATIC_BOXES`), built once into STATIC bodies. It includes the bed-skirt `OCCLUDERS`, the `HIDING_VOLUMES` (under the bed, under the desk), the named `SURFACES` heights props spawn on, and invisible boundary walls on the cut-away sides so props can't roll off the floor. **B's added furniture (couch, coffee table, aquarium, chair, cat tree) is reviewed and accepted:** it stays inside the room, keeps out of both hiding volumes and 30 cm clear of their crouch points, and every new `SURFACES` height matches a box top, all now checked by tests. Crouched sight into both hiding spots is unchanged. For C: the couch, coffee table and chair do add blind floor behind them for a standing owner (74 to 162 of 817 sampled floor points from beside the bed).
- **Uniform grid broadphase** (`UniformGridBroadphase`). A cannon-es `Broadphase` subclass with `collisionPairs()` and `aabbQuery()`; the cell size comes from `tuning.js` (0.5 m). Across 1,000 random scenes it finds exactly the pairs the naive broadphase does. cannon's own `world.raycast*` keeps working with it.
- **`raycast(origin, dir, maxDist, mask)`**: returns `{hit, distance, point, normal, body}`, following the contract. It uses slab and ray-vs-box tests and walks the grid. It matches `world.raycastClosest` on 10,000 random rays.
- **Swept-sphere tunneling guard** (`createSweptGuard`). It runs after every substep and only clamps when discrete collision would actually fail, so resting stacks and sliding props are left alone.
- **Fracture** (`createFracture`). A plate breaks into 3 wedges, a mug into 2 shells plus its base. Pieces keep the parent's velocity and spin, conserving momentum. It's driven by `ImpactEvent`s. The cat's own contacts never break anything (`tuning.collision.fracture.breakOnCat: false`); set it to `true` to make that a feature.
- **Hiding helpers** (`hidingSpotAt`, `lineOfSight`). Hiding works through geometry, not a flag.
- **Overlay data** (`collisionDebugData`, `registerCollisionDebug`): occupied cells, candidate, broadphase and narrow-phase pairs, guard counters.
- **Live demo page** (`harness/collision-demo.html`): tunneling, sight and hiding, fracture, and 400-body broadphase views. Run `python3 -m http.server 8550` in the repo root and open `http://localhost:8550/harness/collision-demo.html`.
- **Browser proof page** (`harness/collision-proofs.html`): runs the tunneling proof and the 200/400-body broadphase profile with the same scenario code as the tests, shows pass or fail, and saves a JSON log. Open it in Chrome and in Firefox for the Oct 28 proofs.

**Measured results:**
- **Tunneling, 12 m/s into the 2 cm shelf, using B's real `swat()`:** with the guard on, 0 of 100 swats pass through; with it off, 22 of 100 do. The failure speed is 12 m/s without the guard and above 100 m/s with it. Same numbers in Node and Chrome 156.
- **Five-plate stack, 60 s:** the plates end in identical positions with the guard on and off, with 0 clamps.
- **400 bodies in B's game world, grid at 0.5 m (Chrome 156):** while props are moving the grid hands 270 pairs to the narrowphase against 1,454 for Naive, with 193 narrow-phase pairs a step on average (target: about 200), and the step takes 6.2 ms against 8.0 ms. Settled, it is 135 narrow-phase pairs and 2.5 ms against 3.5 ms. Only the moment all 400 props land at once peaks at about 430 real contacts.
- **Why the settled numbers dropped:** the perf scenario used to run cannon-es's stock solver, which leaves about 230 of 400 props jittering awake (312 narrow pairs, 7–8 ms). It now builds its world with B's `createPhysicsWorld()` (solver, material table and tuning), as the game does. Cell sizes from 0.3 to 1.0 m change broadphase time only, not pairs, since the grid passes on only true AABB overlaps; 0.5 m was fastest.

### Integration rules for other workstreams (read before using `src/collision/`)

Import everything from `src/collision/index.js`. These rules apply to people and AI assistants alike:

1. **Fracture must flush between steps.** Feed every `ImpactEvent` to `fracture.onImpact(event)`, then call `fracture.flush()` **after `world.step()` returns**, never inside a cannon `preStep`/`postStep`/`collide` handler. cannon's post-step sleep loop crashes if a body is removed mid-step. *(D: game loop and harvester)*
2. **Mark AABBs dirty after moving bodies by hand.** After setting a body's `position` or `quaternion` directly, set `body.aabbNeedsUpdate = true`. cannon doesn't flag it itself, and its raycasts then test a stale box. My grid always refreshes AABBs, but cannon's own code doesn't. *(B: props, cat, scenarios)*
3. **Keep the cat short enough for the hiding spots.** The cat collider must be **under 26 cm tall** to fit under the desk's modesty panel, and under 28 cm to fit under the bed. *(B)*
4. **Install the guard and broadphase once per world.** Use `world.broadphase = new UniformGridBroadphase()` and `createSweptGuard(world)`. The guard hooks cannon's own substep events, so it works whoever drives `world.step()`. *(D)*
5. **Use the collision helpers for sight.** Call `lineOfSight(raycast, eye, catPos, STATIC, { skip: catBody })`. Occluders (the bed skirt) block sight but bodies pass through them. For a crouch check, stand at a hiding volume's `checkFrom` with a lower eye. *(C)*
6. **Use the owner's material table for break impulses.** Pass each break impulse to `fracture.register(body, { kind, breakImpulse })`, taking it from B's material table. Until that column exists, the defaults in `tuning.js` are used. *(B)*
7. **Replace the stubs freely.** `package.json`, `vitest.config.js`, `src/core/tuning.js` and `src/core/groups.js` are minimal stubs marked `STUB (owner: D)`, added only so the collision tests run. Keep the `collision` block of `tuning.js` and the group bit values.
8. **Feed every contact to fracture, cat included.** `fracture.onImpact()` skips the cat's contacts itself while `breakOnCat` is false, so the harvester doesn't need its own cat filter. *(D)*

### Open decision: one room layout (pending team agreement)

There are currently **two different rooms**, and they need to become one:
- **Antara's MVP (`last-one-awake-mvp.html`):** the original 12 × 12 m room, with the desk in the middle of the floor, a couch, a coffee table and a chair.
- **`src/collision/staticGeometry.js`:** the layout from the concept art (`docs/concept/ref3d.png`). It's a 7 × 6 m cut-away room with the bed and nightstand on the west wall (inner face x = −3.5), and the desk, window sill and bookshelf on the north wall (z = −3.0).

Per the contracts table, static geometry comes from A and feeds the broadphase, the guard and C's hiding checks, so **the renderer should build furniture meshes from `STATIC_BOXES`** rather than placing its own. Otherwise the drawn room and the physical room drift apart. The proposal is to use the concept-art layout, since it's the final target and the hiding spots and the 2 cm shelf are tuned for it. Missing furniture such as the couch or coffee table would be added to the store.

**Until this is agreed:** don't add static colliders outside `src/collision/staticGeometry.js`, and don't change that file's layout without a heads-up to Dharm. If you need furniture moved or added, raise it in the group chat.

---

## What's built so far by Rushi: dynamics and cat (Workstream B, as of Oct 12)

Workstream B is on the `Rushi` branch, in `src/physics/` and `src/player/`. It's plain JS on top of cannon-es and A's collision layer, with no Three.js, so it runs headless. **The W1 and W2 tasks are implemented, the Stacking proof passes, and W3's room clusters are in.** `npm test` now runs 211 tests across 18 files (A's 56 plus 155 for B).

**Working:**
- **Physics world wrapper** (`createPhysicsWorld`). One cannon-es world set up from `tuning.js`. It installs A's grid broadphase, swept guard, static room and fracture once, and exposes one `step()` that advances a single 120 Hz substep.
- **Contact solver** (`WarmGSSolver`). Replaces cannon-es's Gauss-Seidel pass; cannon-es still builds the contacts and integrates. It adds warm starting, Coulomb friction, a restitution threshold and contact reduction (6 points per body pair). Each can be switched off in the overlay, and with all of them off it reproduces the stock solver step for step.
- **Material table** (`createMaterialTable`). Seven materials (the six planned plus `plaster` for A's walls), each with friction, restitution, loudness, break impulse and contact stiffness, and per-pair overrides. One cannon `ContactMaterial` per pair.
- **Prop factories** for plate, mug and book (`physics.spawn(kind, ...)`). Each returns its body with a plain `visual` spec made from the collider's own dimensions, for D's meshes. Colliders are coarse (12 sides), meshes are round.
- **Slice scene** (`spawnSliceScene`): five plates, two mugs and a book on A's desk.
- **Room clusters** (`spawnRoomScene`): the slice scene plus a filled bookshelf, two lamps, a monitor and keyboard, an alarm clock, a pillow, four plants, yarn balls and cushions, and a mug and books on the coffee table. 78 props in all, placed from `STATIC_BOXES` and `SURFACES` so they follow the furniture, and seeded so every run sees the same room. New prop kinds: `lamp`, `pot`, `pillow`, `clock`, `ball`, `monitor`, `keyboard`.
- **Cat controller** (`createCat`). A dynamic body with fixed rotation, 24 cm tall, built from two spheres. Car-style steering as in "How to play", or camera-relative via `move`. Ground check by three of A's rays, jump with coyote time and input buffering.
- **Room bounds** (in `createCat`, from the professor's review). The walls are 2.8 m high and a jump off the 2 m bookshelf used to clear them and drop the cat out of the world. Every step the controller now keeps both of the cat's spheres inside the walls' planes and under the wall tops, taking away only the outward part of its velocity, and a cat that still ends up below the floor goes back to where it last stood. The walls stop it first in normal play, so the check only acts where the colliders miss. It reads A's `ROOM` by default; `createCat(physics, { room })` takes another box.
- **`swat(target, direction, speed)`**, capped at 12 m/s, and the cat's paw volume that calls it. Nothing is swatted through a wall or shelf.
- **Stacking scenario** (`harness/scenarios/stacking.js`), following the `Scenario` contract.
- **Overlay data** (`physicsDebugData`, `registerPhysicsDebug`): body, contact and solver numbers, contact points, and the stack-tuning controls.
- **Live demo page** (`harness/dynamics-demo.html`): the cat in the slice scene, the stacking proof, and a friction test. Run `python3 -m http.server 8550` in the repo root and open `http://localhost:8550/harness/dynamics-demo.html`.
- **Playable room in the cozy look** (`harness/play.html`, with the render code in `harness/look/`): the full room with wood planks, rugs, lamps and a wooden HUD, after a reference picture of a warm, cluttered isometric room. Same server, `http://localhost:8550/harness/play.html`. `N` switches between a lamp-lit evening and 3 a.m., `B` the painted brush on and off, `P` between full and plain lighting, `H` resets the view.

**Measured results:**
- **Stacking, five plates, sleeping off, 60 s:** deepest penetration 0.07 mm (limit 2 mm), largest plate drift 0.02 mm (limit 5 mm), measured from the first step after spawning with no settle period. The numbers are identical with A's guard on and off, and identical in Node and Chrome.
- **The same scenario with cannon-es's stock solver settings fails:** 130 mm of drift. The stock pass starts from zero every step, and a stack of three or more plates never converges in 20 passes, so it trembles at about 0.1 m/s and walks.
- **Ten messy stacks** (plates up to 1 cm off centre, any yaw, 20 s each) all stay inside the limits; the worst is 0.08 mm and 0.03 mm. Five books pass the full 60 s too (0.23 mm, 0.31 mm), so the stack stays plates.
- **Friction now follows Coulomb's law.** A box sliding at 3 m/s stops within about 2% of v² / (2μg) for μ = 0.2, 0.5 and 0.7. With the stock solver it stops within 3 mm whatever μ is: cannon-es applies its friction limit, a force, to the per-step impulse, so at 120 Hz friction is 120 times too strong.
- **Tunneling still holds in B's world.** 100 swats at 12 m/s with the real `swat()`, B's solver and the soft ceramic contacts: 0 pass-throughs with the guard on, 22 with it off, the same as A's own numbers.
- **Cat:** jump apex 1.10 m (the desk is 0.94 m). It fits under the desk and the bed; a 28 cm cat is stopped by the desk panel. A full jump off the bookshelf tops out at 2.71 m, under the 2.8 m walls, and lands back on the shelf; with the bounds switched off the same jump leaves the room (both are tests).
- **The full room, 78 props:** nothing moves a millimetre in 10 s with sleeping off, and with sleeping on every prop is asleep within 2 s, so the room costs nothing until the cat touches it.
- **60 awake bodies in a heap:** about 3.6 ms per step in Node, the same as the stock solver. About 0.9 ms of that is the solver; the rest is cannon-es's narrowphase.
- **A's 400-body scenario** with B's solver swapped in: about 120 bodies still awake once settled instead of 227, and about 2.7 ms per step instead of 8 to 9 ms. Much of the "never fall asleep" problem was the stock solver's trembling.

### Using `src/physics/` and `src/player/` (read before integrating)

Import from `src/physics/index.js` and `src/player/index.js`.

1. **Make the world with `createPhysicsWorld()` and step it with `physics.step()`.** Nothing else calls `world.step()`. The wrapper already does A's rules 1, 4 and 6: one broadphase and guard per world, breakables registered with the table's break impulses, and fracture flushed after each step. *(D)*
2. **Hook the harvester with `physics.onAfterStep(fn)`.** It runs after `world.step()` and before the fracture flush, so an `ImpactEvent` fed to `physics.fracture.onImpact()` there breaks the prop the same step. Controllers go in `physics.onBeforeStep(fn)`. Don't set velocities in cannon's own `preStep` event: it fires after the solver. *(D, C)*
3. **Read impulses as `multiplier × dt` from `world.contacts`, summed per body pair.** Only 6 contact points per pair carry impulse; the others read 0, and the pair's sum is unchanged. *(D)*
4. **Take loudness from the table:** `physics.materials.loudness(matA, matB)`, with `physics.materials.nameOf(body)` for the names. *(D)*
5. **Build meshes from `prop.visual`**, and debris meshes from `physics.debris[i].visual`. `physics.props` and `physics.debris` are the live lists. The cat's body yaw is its heading, so a cat model facing +x needs no special case; `cat.dims` has the collider size and `cat.groundBelow()` the point for a drop shadow. *(D)*
6. **Place props with `base: [x, surfaceY, z]`**, not by hand. Props are spawned 10 microns into what they rest on so every contact exists on the first step. A positive gap makes a stack drop like an accordion: the top plate of five arrives at 0.4 m/s and 5 mm deep. *(everyone)*
7. **Don't raise ceramic or paper stiffness to "fix" a soft-looking contact.** The light stackable materials are soft on purpose (a resting plate sinks tens of microns) so their contact points stay in contact every step. Stiff contacts are why the stock stack flickers. *(everyone)*
8. **Feed the cat with `cat.setInput(inputFromKeys(keys))`,** where `keys` is the set of `KeyboardEvent.code` values held. `J` is mapped to swat until the controls are settled. For sight rays, pass `skip: cat.body`. *(D, C)*

### The look (`harness/look/`): a prototype for D to adopt

`harness/play.html` draws the room in the style of the reference picture: an orthographic isometric view that follows the cat, procedural textures (no image files), one shadow-casting light, lamps as point lights, and a wooden HUD. It is render-side only and reads the simulation without writing to it.

- **What makes it look lit, not modelled** (`look/pipeline.js`): an environment map for reflections on glaze and varnish, ambient occlusion for the dark creases and contact shadows, and a little bloom on the lamps. `P` switches to the plain render; the page also steps the quality down by itself if the frame rate stays under 40.
- **What makes it look painted** (`look/pipeline.js`, `look/textures.js`): a brush filter over the finished picture (a Kuwahara filter turned to a wandering stroke direction: flat areas become dabs, edges stay), a faint canvas tooth under it, and loose brush strokes painted into the wall, wood and floor textures. `B` switches the brush off to compare.
- **Furniture that is more than a box** (`look/furniture.js`): the leather couch, the coffee table, the aquarium with its fish, the desk chair and the cat tree are each built from the static box they stand for, within a few centimetres of it.
- **The room is drawn in few pieces.** Everything still and opaque is merged into one mesh per material when the room is built, which cut the draw calls from 975 to 425 per frame.
- **Broken things are drawn as what they are, not as their colliders** (`look/propMeshes.js`). A's plate wedges become sectors of the real plate with ragged break lines and matte break faces; a mug's two box halves become curved pieces of its wall (one keeps the handle) and its base a ragged foot. The colliders are still A's. For this, `physics.debris` records carry `index` (the piece's place in A's pre-cut) and `parentSerial` (the prop it came from).
- **The cat** (`look/catMesh.js`) is modelled round the collider: shaped body and head, eyes, ears, whiskers, ringed tail, and a tabby coat painted from each point's place on the body. It stays inside the collider's height, so it still fits the hiding spots.
- **Steering is animated, not copied** (from the professor's review). The drawn cat follows the collider's heading through a critically damped spring, so a turn eases in and out instead of snapping round like a turntable; the body trails the heading by about 10 degrees at a full turn while the head leads on the true heading. Turning on the spot steps the feet, at speed the body leans into the turn (about 15 degrees) and pitches with speed changes, and the tail swings out. The lag is visual only: the collider, the paw and the swat still use the controller's heading.

- **It lives in `harness/` because `src/render/` and `src/ui/` are D's.** If D adopts it, the modules move to `src/render/` as they are: `room.js` builds every mesh from `STATIC_BOXES` and `OCCLUDERS`, `propMeshes.js` from each prop's `visual` spec, `catMesh.js` from `cat.dims`.
- **Furniture it has never heard of still gets dressed**, by its material name (wood or cloth). So a couch or coffee table added to A's store shows up without touching the look.
- **Dressing has no colliders:** rugs, pictures, the window, drawer fronts, the blanket. Anything that should stop the cat belongs in A's static geometry, not in `harness/look/`.
- **The HUD numbers are B's only.** "Knocked over" and "Broken" come from the physics state. "Noise" is a stand-in fed by contact impulses and the loudness table; it is not D's wake meter, and the page has no owner or wake logic.
- **python's `http.server` sends no cache headers**, so after pulling new code Chrome may keep running old modules. Hard-reload (Cmd+Shift+R) if the page looks stale.

### Changed for other workstreams, and still open

- **`src/core/tuning.js` (D's stub)** gained B's blocks: solver numbers in `physics`, plus `materials`, `materialPairs`, `props`, `cat` and `swat`. A's `collision` block is untouched.
- **Furniture added to A's static store, for A to review.** At the team lead's request B appended a couch, a coffee table, an aquarium on a cabinet, a desk chair and a cat tree to `STATIC_BOXES` in `src/collision/staticGeometry.js` (19 boxes, the chair's four sharing one `rotY`), and seven heights to `SURFACES`. Nothing that was there moved, the hiding volumes and their check points are untouched (the chair stands clear of the under-desk check point), and A's 56 tests pass unchanged. This is the concept-art layout plus the "missing furniture" the layout proposal above already expected; it still wants Dharm's eye, and C should know the couch and chair are now in the owner's way.
- **`swat()` has landed** (A's rule 8). On a resting target it gives bit-for-bit the velocity `stubSwat()` does, so `harness/scenarios/tunneling.js` can switch its import with no change to its numbers. That file is A's, so it hasn't been touched.
- **Open: should the cat itself break things?** The cat is 3 kg. Walking into a plate lying on the floor delivers about 2.4 N·s to it, and landing on one from a jump about 6.7 N·s; a plate breaks at 0.7. If the harvester feeds cat contacts to fracture, the cat shatters every plate it steps on. A and D need to pick: skip `CAT` pairs for fracture, or keep it as a feature.
- **Known limits.** The cat sinks up to 1.6 cm into the floor for a frame or two when it lands a full jump, and 0.8 cm into a wall at full speed: cannon-es has no speculative contacts, and A's guard only steps in for real tunneling. A stack of 12 plates holds for 60 s at the default 30 solver passes; 15 does not.

---

## Code review of `main` (by Dharm Patel, Oct 22)

I reviewed everything merged into `main` on Oct 22 (Rushi's and Christina's work from the `Rushi` branch, Antara's MVP, and my own collision work). All 221 tests pass and every harness page loads in Chrome with no errors, but the review found ten logic bugs the tests don't cover. Each is listed under its owner; please fix yours or reply in the group chat if you disagree.

**Christina (C, owner AI):**
- [ ] **The owner never calms down** (`src/ai/ownerStateMachine.js:41`). *(Still open. The alpha's owner (`src/ai/owner.js`) works around it by clearing the noise when he has dealt with it.)* Once a noise is stored, `stirring`, `sittingUp` and `standing` never drop to a lower stage as the wake level falls, and the noise is never cleared. Example: `onNoise({loudness: 0.9}); update(dt, 0.75)` gives `standing`, then `update(dt, 0.1)` still returns `standing` with action `search` forever.
- [ ] **The owner teleports to the noise** (`src/ai/ownerStateMachine.js:133`). *(Still open. The alpha ignores the state machine's `position`; the owner's body is his position.)* `onNoise()` sets the owner's position to the noise source instead of only setting a target, so a plate breaking on the desk makes the owner appear at the desk.
- [ ] **Start position and target are ignored** (`src/ai/ownerPlaceholder.js:66`). The end of `createOwnerPlaceholder` overwrites `owner.position` with `bedPosition` and `owner.target` with `null`, so `options.position` and `options.target` are lost (`basePosition` is computed and never used).
- [ ] **The behaviour tree hard-codes its thresholds** (`src/ai/behaviorTree.js:29`). It uses loudness 0.5 and wake 0.7 instead of the state machine's tunable thresholds, so stages and actions disagree once thresholds are tuned (with `standing: 0.5` the owner stands at 0.55 but the tree still picks `checkHidingSpot` until 0.7).

**Rushi (B, physics):**
- [x] **The sleep toggle has no effect on some worlds** (`src/physics/world.js:90`). `applyTuning()` lets `opts.allowSleep` win over `tuning.physics.allowSleep`, so the overlay's "body sleeping" toggle does nothing on a world created with `allowSleep` (e.g. the stacking scenario). **Fixed (Oct 26):** `opts.allowSleep` is the world's starting choice; once tuning.js's value changes, the world follows it. Tested.
- [x] **Debris ignores the sleep tuning** (`src/physics/world.js:93`). Fracture pieces keep cannon's default sleep limits (0.1 m/s, 1 s) because `applyTuning()` only loops over props, so the 200-400 debris bodies sleep at different thresholds than the tuned props. **Fixed (Oct 26):** pieces get the tuned limits when they are made and whenever tuning changes. Tested.
- [x] **Odd contact limits keep the wrong number of points** (`src/physics/solver.js:251`). `_reduceContacts` keeps `2 * floor(max / 2)` points, at least 2: a limit of 1 keeps 2, 3 keeps 2, and 5 keeps 4. **Fixed (Oct 26):** exactly `max` points for limits 1 to 6; the default 6 is unchanged, and so are the stacking numbers. Tested.
- [x] **The solver pass count reads one low** (`src/physics/solver.js:204`). When the tolerance early-out fires, the `break` comes before `iter++`, so the overlay shows 0 passes after one full pass. **Fixed (Oct 26):** the pass that converged is counted. Tested.
- [x] **The play pages filter cat contacts before fracture** (`harness/play.html:279`, `harness/dynamics-demo.html:472`). Fracture now skips cat contacts itself (`tuning.collision.fracture.breakOnCat`), so these pre-filters are redundant and make `breakOnCat: true` do nothing in the game. Forward every `ImpactEvent` to `physics.fracture.onImpact()` and let fracture decide. **Fixed (Oct 26):** both pages forward every impact; in the game the new harvester (`src/noise`) does it.

**Dharm (A, collision):**
- [x] **The perf scenario copied the game solver setup by hand** (`harness/scenarios/broadphasePerf.js`). It built `WarmGSSolver` itself instead of reusing B's tuning-to-solver mapping in `src/physics/world.js`, so a new solver option added there would have been missing from the benchmark. **Fixed:** the scenario now builds its world with `createPhysicsWorld()`. The target still holds (193 narrow-phase pairs active, 135 settled).

---

## Tech stack

- **Three.js** (WebGL) for rendering, a third-person chase camera and an isometric overview, shadow maps
- **cannon-es** for rigid-body integration, the narrow phase and the contact equations; our own warm-started Gauss-Seidel pass solves them
- **Vite** for the dev build; **JavaScript ES modules**; plain HTML/CSS for the HUD
- **Vitest** for headless unit tests of the proofs
- **Vercel** for the live deploy (preview per PR)
- No game engine. Rendering, the collision layer, the noise model and the AI are written by us.

---

## Run it locally

Requires Node 18 or newer.

```bash
git clone https://github.com/Antarathapliyal31/ai_visual_project.git
cd ai_visual_project
python3 -m http.server 8550   # any static server; ES modules don't load from file://
# then open http://localhost:8550/harness/play.html
```

The game loads three.js and cannon-es from a CDN and needs no build (the Vite build was cut). Antara's original single-file MVP is still `last-one-awake-mvp.html` in the repo root.

Other scripts:

```bash
npm install         # once, for the tests
npm test            # headless tests (physics, collision, the owner, levels, missions, the admin login)
npm run test:watch  # test in watch mode
node scripts/set-admin-password.mjs   # set the admin account's password (see "Final build" above)
```

---

## How to play

Type your name on the menu, then Play; a first night starts with How to play (the keys, and how to read the owner). Stars unlock skins and accessories for the cat (each locked one shows its stars), and the harder rooms. The name `admin` with its password opens everything.

The game starts in the whole-room view, steered with the mouse:
- the **mouse** turns the room round and tilts it (click the game first; Esc pauses and gives the mouse back);
- **W A S D** move the cat up, left, down and right on the screen;
- a **click** swats.

**C** switches to the camera behind the cat, which the mouse turns too. **M** switches to the keys alone (below), where A and D turn the cat and the camera follows it.

- **Up / W** — move the cat forward along the direction it is facing
- **Down / S** — reverse
- **Left / A** — turn left
- **Right / D** — turn right
- **Shift** (held) — run, forwards or backing up
- **Space** — jump
- **C** — camera: behind the cat, or the whole room (which turns to stay behind the cat too)
- **H** — camera back behind the cat (in the whole-room view, re-centres it)
- **Right-drag** the view — orbit camera (the menu's whole-room view; during a night it turns by itself)
- **Scroll** — zoom (whole-room view)
- Objects fall only when the cat physically collides with them

The HUD shows FPS, active body count, the three mid-term test readouts, the wake meter, and the owner's current stage.

---

## Code layout

```
src/
  core/        loop, event bus, tuning.js, contracts
  physics/     world, solver, materials, props, slice scene, room clusters
  player/      cat controller, swat, key mapping
  collision/   grid broadphase, rays, tunneling guard, fracture
  noise/       impact harvester, loudness, wake meter
  audio/       sound: what plays for each event (plan.js), Web Audio synthesis (synth.js)
  ai/          owner state machine, behavior tree, waypoint A*
  render/      scene, isometric camera, lights, body-to-mesh sync
  ui/          HUD, debug overlay
harness/       test scenarios used by both the browser page and headless tests
               (collision-demo.html: live view of the collision layer;
                dynamics-demo.html: live view of the dynamics and the cat;
                play.html + look/: the playable room in the cozy look)
tests/         Vitest suites, one per proof
docs/          Assignment PDFs, plan, this file
```

One rule: simulation code never imports Three.js. That lets every proof run headless under Vitest as well as in the browser.

---

## Workstreams and ownership

Each workstream owns one folder tree and one of the mid-term proofs.

| Workstream | Owner | Owns | Mid-term proof |
|---|---|---|---|
| **A · Collision layer** | Dharm Patel | `collision/`, raycasts, grid broadphase, swept guard, fracture (from W3) | Tunneling |
| **B · Dynamics and cat** | Rushi Patel | `physics/`, `player/`, material table, props, stack tuning | Stacking |
| **C · Owner AI** | Christina Ross | `ai/`, wake state machine, vision cone, behavior tree, waypoint A* | — |
| **D · Core, noise, UI** | Antara Thapliyal | `core/`, `noise/`, `render/`, `ui/`, harness, repo and build | Coupling, Performance |

**Rule of thumb:** don't edit a folder you don't own without a heads-up in the group chat and an approving review from its owner. Shared contracts (below) are the only places where one person's code touches another's; changes to those need approval from both sides.

---

## Contracts between workstreams

These are the module boundaries. Each one has a day-one stub so nobody waits.

| Contract | From → to | Shape | Day-one stub |
|---|---|---|---|
| `ImpactEvent` | D's harvester → noise, score, fracture | `{bodyA, bodyB, impulse, point, normal, matA, matB}`, impulse in N·s | Overlay button fires a fake impact |
| `NoiseEvent` | D's noise → C's senses, overlay | `{position, loudness, heardLoudness}` | Fixed loudness per impact |
| Wake level | D's meter → C's state machine, HUD | `wake` 0..1; stage thresholds in `tuning.js` | Overlay slider |
| `raycast()` | A → B (ledge), C (sight), overlay | `raycast(origin, dir, maxDist, mask) → {hit, distance, point, normal, body}` | Wraps `cannon-es` `world.raycastClosest` |
| Static geometry | A → broadphase, guard, C's hiding checks | Room boxes + hiding-spot volumes | Hand-placed boxes |
| Material table | B → noise, fracture | Per material: friction, restitution, loudness, break impulse; per-pair overrides | Ceramic, wood, paper only |
| `swat()` | B → gameplay, test scenarios | `swat(target, direction, speed)`, capped at 12 m/s | Sets velocity directly |
| Owner state | C → HUD, round end, coupling test | `owner.state` + `stateChanged` event | Always `asleep` |
| `debug.register()` | D → everyone | Adds a number, drawing layer, or tuning folder to the overlay | Ships by Oct 12 |
| `Scenario` | Proof owners → D's harness | `{setup, step, metrics, pass}`; runs in browser and headless | Ships by Oct 14 |

Shared conventions: units in m, kg and s · Y up · origin at floor centre · collision groups (`STATIC`, `PROP`, `DEBRIS`, `CAT`, `OWNER`) defined once in `core/`.

---

## Mid-term proofs

Each proof has one owner. All four must pass on Chrome and Firefox by **Oct 28**, which leaves the buffer week free for tuning.

| Proof | Owner | Pass criterion | Measured in |
|---|---|---|---|
| **Stacking** | B | Five plates, sleeping disabled, 60 s: max penetration < 2 mm, drift < 5 mm | Overlay + harness log |
| **Tunneling** | A | 100 swats at 12 m/s into a 2 cm shelf, zero pass-throughs; failure speed logged | Harness log, headless |
| **Coupling** | D | Same swat reaches "sitting up" from beside the bed and no further than "stirring" from the far wall | Harness log + recording. **Passes headless since Oct 26** (`tests/noise/noise.test.js`) |
| **Performance** | D | 60 FPS with 60 awake bodies while the other three run | Overlay FPS |

The tunneling test is a real test: at 120 Hz a 12 m/s mug moves 10 cm per step, five times the shelf's thickness, so discrete collision alone can miss it.

---

## Four-week schedule

Kickoff weekend: **Oct 9–11**. Weeks run Monday to Sunday.

| Week | Dates | Milestone |
|---|---|---|
| W0 | Oct 9–11 | Kickoff, stubs, first `main` merge |
| W1 | Oct 12–18 | Walking skeleton by Oct 14: a stub swat makes noise and changes the owner's pose |
| W2 | Oct 19–25 | Complete, playable round by **Oct 22** |
| W3 | Oct 26 – Nov 1 | Feature complete, all four proofs pass by **Oct 28** |
| W4 | Nov 2–5 | Tuning, demo recording, report. **Done by Nov 5.** |

Could-haves (sound, difficulty, replay) only touch W4 if everything else is done.

---

## Working agreements

- **Repo:** `main` is always runnable. Vercel deploys a preview for every PR, and `main` to production.
- **Branches:** one per task, prefixed by workstream, e.g. `a/grid-broadphase`, `b/cat-controller`, `c/behavior-tree`, `d/noise-model`.


---


