# EVO Skybreak

[Play EVO Skybreak in your browser](https://main.d7nkr69m10v23.amplifyapp.com/)

EVO has a sword with two coded inscriptions and a broken key to the universe. Recover the twelve notes on Spark Island and the Sky Relay, then tune the final B to open the gate.

## Play

Open the public link on a phone, tablet or computer. No account is required. Touch controls appear automatically. The game remembers sound, handedness and best time in the current browser.

On iPhone or iPad, open the public link in Safari and choose **Share → Add to Home Screen**. Enable **Open as Web App** if shown. Launch EVO from the new icon to play outside the browser sheet. System gestures at the edges of the screen still work.

If the game goes into the background, it pauses and tries to save your run in this browser. Reopen the same address within 30 minutes and tap **Resume**. **Back** and **Restart** discard the saved run.

### Offline and local play

- **On a Mac**, open the standalone HTML file in Safari or Chrome. You can also choose **Play on this Mac** in the launcher.
- **On an iPad**, open **EVO Skybreak.app** on the Mac, keep both devices on the same private network and scan the launcher’s QR code with Camera. Tap the link to play in Safari. Landscape gives you the widest view. Leave the launcher open and the Mac awake while loading the game.
- Each launch generates a new link. Closing the window ends sharing. A loaded game keeps running until you reload or close the tab. People on the same local network with the link can play.
- If the iPad cannot connect, confirm both devices are on the same Wi-Fi, that the network lets devices communicate and that the launcher can accept local connections. Reopen the app after switching networks.

## Controls

| Action | Keyboard or mouse | Touch |
| --- | --- | --- |
| Move or steer | WASD or arrow keys | Drag the left stick |
| Jump on the island or boost in flight | Space | Tap the double arrow |
| Blast nearby aliens | Hold F or the mouse button | Hold the lightning bolt |
| Swing the sword | Press E or drag quickly | Swipe from ⚡ or across open space on the action side |
| Fire a charged Super Blast | Press Q | Tap **Super Blast** |
| Pause | Escape or P | Tap pause |

Choose **Left-handed controls** in **How to play** or **Pause** to move the stick to the right and the action buttons to the left. This also enables IJKL for movement. Space and F still work. The browser saves your preference for the current game address.

On a touchscreen, start on the stick or drag on open space on its side of the screen. A short push reaches full speed. Slide past the stick and pull your thumb back a little to reverse. Your other thumb can hold fire or tap jump while you steer.

### Sword combat

A quick swipe draws the sword from EVO’s back. A short close-up follows the sweep toward a nearby alien. Swipe either way while steering. A cut can defeat multiple aliens and clear incoming shots. Each defeat charges the same armor as a blast. The camera stays in chase view with Reduce Motion enabled.

Choose **Sword** in **How to play** or **Pause** to inspect both engraved faces. **Turn over** reveals the other passage. Decoding the inscriptions is left for a future chapter.

### The circle of fifths

Choose **Key** in **How to play** or **Pause** to hear individual notes on the circle. Start at the bottom and move clockwise. As you play, gold segments on the map show how many notes have locked in.

| Stage | Notes |
| --- | --- |
| Gold rings 1, 2, 4 and 6 | F♯, D♭, A♭, E♭ |
| Launch pad after 8 gold | B♭ |
| Six sky hoops | F, C, G, D, A, E |
| Final gold | B |

At the two tuning stops, tap the note to hear it. Slide the blue orb to the gold target or use the arrow keys. The game waits while you tune. **Tune for me** or Enter on the slider will match the pitch automatically. The visual guide works with sound off.

## Level 1 · Spark Island

Your first move, jump, slash or blast starts the timer and the alien attacks. Collect gold rings in any order. The map shows aliens in pink and rings in gold. Hold the blast button to aim and fire automatically. Jump over incoming shots.

| Gold rings | What happens |
| --- | --- |
| 1 | EVO puts on the jetpack. |
| 4 | Jump becomes a higher jet jump. Use the same button. |
| 5 | Recover one missing heart and gain six seconds of shielding, faster movement, stronger shots and extra pickup reach. This repeats at 10 and 15 if you’re still on the island. |
| 8 | Follow the blue diamond onto the pad. Tune B♭ to take off. |

You can launch at eight rings or stay to explore. Takeoff ends the island shield. Any gold rings you leave behind move onto the flight course, and surviving aliens follow you into the sky.

## Level 2 · Sky Relay

Push forward and steer left or right. EVO climbs and dives automatically. Fly through **six blue hoops in order**, then through the **giant gold ring**. Tune B to assemble the key and reveal the galaxy. Each blue hoop gives you a speed boost. If you miss one, steer sideways to line up with the highlighted hoop on the map.

Keep firing at aliens ahead. Their shots briefly slow you down in flight. Boost to avoid the slowdown. For an extra challenge, collect **all 20 gold rings** and defeat **all seven aliens**. The blue hoops have their own counter.

## Super Blast

Each alien you defeat adds one charge. At five charges, **Super Blast** stays ready until you press **Q** or tap **Super Blast**. You can save it for the flight.

Firing protects EVO for 1.5 seconds and sends a wave in every direction. It defeats aliens, clears enemy shots and gives you a speed boost in flight. Aliens caught in the wave count toward your next charge.

## Build from source

Use Node.js 22 or later and npm. Run these commands in the extracted folder.

```sh
npm ci
npm test
npm run build
```

Open `dist/index.html` directly. It embeds the JavaScript, artwork, sound, fonts and licenses. There are no internet dependencies at play time.

### Publish an update

The public version uses AWS Amplify Hosting in `us-west-2`. It is a manual deployment. Pushing to GitHub leaves the live game unchanged. After a successful test and build, use an authenticated AWS CLI session for the hosting account. The deploy script requires Node.js 22 or newer and the `zip` command.

```sh
AWS_REGION=us-west-2 AMPLIFY_APP_ID=d7nkr69m10v23 node deploy.mjs
```

The script packages only `dist/index.html`, uploads the archive to Amplify's `main` branch, waits for the job, and compares the public page with the build. Add `--verify-only` after `deploy.mjs` to check the current public page without publishing. Set `AWS_PROFILE` for a named profile. Never put AWS credentials in the repository.

### Build the Mac launcher

To make the optional local launcher, use macOS with the Swift compiler and Xcode command line tools installed.

```sh
bash launcher/build.sh
```

Open `release/EVO Skybreak.app`. The app is built for the current Mac architecture and signed locally. Its server serves the single embedded page at a fresh random URL on a private IPv4 interface. It checks the requesting subnet, host and path. There is no public hosting, tracker or account.

## Project

- `src/layout.js` defines the island and positions.
- `src/world.js` runs movement, pickups, shields and combat. Tests are in `test/`.
- `src/hero.js`, `src/jetpack.js` and `src/aliens.js` contain the characters, flight gear and animation rigs.
- `src/sky.js`, `src/vista.js`, `src/ground.js` and `src/render.js` draw the level.
- `src/lens.js`, `src/sun.js`, `src/detail.js` and `src/slipstream.js` handle focus, shadows, atmospheric effects and jet trails.
- `src/radar.js` draws both maps. `src/course.js`, `src/beacon.js` and `src/super.js` animate the ring course, finale and armor wave.
- `src/main.js`, `src/page.html` and `src/style.css` handle input, menus, audio and the map.
- `src/thumb.js` handles stick movement, and `src/swipe.js` detects intentional sword gestures. `src/blade.js` and `src/sword.js` draw and animate the engraved blade.
- `src/tones.js`, `src/tuning.js` and `src/tuning.css` implement the pitch challenges. `src/key.js` and `src/universe.js` animate the finale.
- `src/rescue.js` saves and restores interrupted runs.
- Three.js is used under the MIT License. Exo 2 is used under the SIL Open Font License. The game includes both notices.
