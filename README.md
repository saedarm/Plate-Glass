# Plate Glass

**[Play it in your browser](https://saedarm.github.io/Plate-Glass/)**

A free-roam rooftop sniper game in the browser. It rains, everything is made of glass, and thunder is your best friend.

Corrigan has cut the lifts and put armed men on sixteen roofs. You washed these windows for nine years. Before that, the army paid you to shoot.

Made with [Photo2Game](https://github.com/saedarm/Photo2Game) from one picture of a view through a sniper scope. The picture is not in this repo.

## Play

Use the link above, or run it yourself through any web server, for example `python3 -m http.server`.

| Key | Does |
|---|---|
| Mouse | Look. Left fires, right holds the sight, wheel zooms |
| WASD, Shift | Move, run. Shift holds your breath while aiming |
| F | Throw a line to an orange hook |
| Space, C | Jump and climb, crouch |
| E | Talk, use, take someone down from behind |
| R, X, Q | Reload, change rounds, pistol or a gun you picked up |
| V | Punch, punch, kick. Run in and the first hit is the kick |
| G, Z | Use gadget, change gadget |
| B | Third person |
| Tab, Esc, N | Map and rifle, pause, mute |
| T | Next record |

All of these can be changed in the menu. The sight shows how many red marks above and beside a target to aim. Touch and controllers work too.

## Where things are

| File | Holds |
|---|---|
| `js/world.js` | The city, glass, collision, weather effects. Roofs are in `LOTS` and `DRESS`, indoor floors in `INSIDE` |
| `js/gun.js` | Rifle parts, rounds, prices, bullets |
| `js/foes.js` | Guards, shields, robot dogs, drones, helicopters, rope squads, the Tenant, seeing and hearing |
| `js/kit.js` | Fists, gadgets, explosions, fire hoses |
| `js/night.js` | The opening, weather, roof attacks, people to rescue, the Corrigan fight, difficulty |
| `js/you.js` | Your character's looks |
| `js/voice.js` | What people say, and playing the recordings in `voice/` |
| `js/jobs.js` | Jobs, people, phone contracts, the ending |
| `js/game.js` | Moving, lines, aiming, camera |
| `js/music.js` | The techno. Patterns are in `TRACKS` |
| `js/ui.js` | Sight, readouts, map, rifle bench |

To add a job, add an entry to `JOBS` and call `G.finish('name')` when it is done.

Gunshots are cut from [The Free Firearm Sound Library](https://opengameart.org/content/the-free-firearm-sound-library) by Ben Jaszczak and others, and the bullet passes from Still North Media's Medieval Sound Effects. Both are public domain (CC0). They came by way of [sidekick-sounds](https://github.com/blkpanfa/sidekick-sounds).

Voices are generated with Kokoro. After changing a line, run `tools/voices.py` (instructions are at the top of the file).

## Test

`npm install && npx playwright install chromium && npm test`
