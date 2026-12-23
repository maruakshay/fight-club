# Fight Club

**A first-person fight game that runs in the browser. You throw real punches, and your webcam reads them.**

![First-person view of a fight in the basement, with a crowd behind the opponent](docs/images/fight.jpg)

Your brother fought in this basement for a year. Then he stopped answering his phone. Six men know a part of what happened, and the house rule is simple: a man who loses must answer one question.

- **Punch with your hands.** The game tells jabs, crosses, hooks and uppercuts apart. You can also block and slip.
- **No special hardware.** You need a webcam, or only a keyboard.
- **Story mode** with six fights and two endings, and **Free fight** against any of the six men.
- **Practice mode** adjusts the punch detection to the way you punch.
- **The camera image stays on your computer.** Hand tracking runs in your browser. See [Privacy](#privacy) for what the tracking library sends.

| | |
|---|---|
| ![A left hook in first-person view](docs/images/hook.jpg) | ![Sol, the landlord, in a dark suit](docs/images/sol.jpg) |

## Quick start

You need [Node.js](https://nodejs.org) 20.19 or later in version 20, or 22.12 or later. Chrome is the recommended browser.

```bash
git clone https://github.com/maruakshay/fight-club.git
cd fight-club
npm install
npm run dev
```

Open <http://localhost:5173>. Select **Use my hands** and allow the camera, or select **Use keyboard**.

For the webcam, stand one arm's length from the screen with free space around you. Keep both hands in the picture. On your first visit, do **Practice**. It takes about one minute.

## Controls

### In a fight

| Action | Webcam | Keyboard |
|---|---|---|
| Jab (left), cross (right) | Punch at the screen | `J`, `K` |
| Left hook, right hook | Swing across | `U`, `I` |
| Left uppercut, right uppercut | Punch up | `N`, `M` |
| Aim a straight punch or a hook at the body | Punch from a lower position | Hold `S` |
| Block | Raise both fists in front of your face | Hold `Space` |
| Slip | Move both hands and your body sideways | `A`, `D` |

### In the menus

| Action | Webcam | Keyboard |
|---|---|---|
| Change the selection | Swipe one open hand | Left and right arrow keys |
| Confirm | Hold both fists up and still | Hold `Enter` |
| Turn a fighter to inspect him | Move one open hand | Drag, or `W` `A` `S` `D` |
| Go back to the menu | - | `Esc` |

### Fight tips

- Each punch uses breath. If you punch without a pause, your punches get weaker.
- Hit a man while he attacks. A counter does 50% more damage.
- If he covers his head, aim at the body.
- Do not repeat the same punch. He learns to read it.

## If the game misreads your punches

1. Select **Practice** in the menu. You throw each of the six punches three times. The game then finds the detection limits that fit you and stores them in your browser.
2. For small changes, use **Settings > Punch sensitivity**.
3. If your guard position changed, use **Settings > Set my guard again**.

Good light on your hands helps the tracking. **Settings** also has controls for opponent speed, camera shake and reduced flashes.

## How it works

```
webcam > MediaPipe hand landmarks > gestures.js > punch, block, slip > fight logic > three.js
```

[MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) finds 21 points on each hand in each video frame. The size of the palm in the picture gives the distance to the camera. The game uses the speed and the direction of each fist to identify the punch.

A fast fist that comes at the camera is blurred, and the tracker frequently loses it. In that case, the game uses the last known movement to decide which punch it was.

Practice records your punches, plays the recording back with different detection limits, and keeps the limits that read you best.

### Privacy

The game has no server of its own, and it does not upload or save the camera image.

The MediaPipe library sends performance and usage metrics to Google when you use hand tracking. This is a function of the library, not of the game. The [MediaPipe privacy notice](https://www.npmjs.com/package/@mediapipe/tasks-vision#privacy-notice) tells you more. Keyboard mode does not start the hand tracking.

If you run the development server, Practice also saves hand positions as numbers in `practice/hands.json` on your computer. This file contains no picture, and git ignores it.

## Development

| Command | Result |
|---|---|
| `npm run dev` | Starts the development server on port 5173 |
| `npm run build` | Builds the game into `dist/` |
| `npm run preview` | Serves the build on your computer |
| `node --test test/*.test.mjs` | Runs the gesture and practice tests. No camera is necessary |

If you host the build, use HTTPS, because browsers block the camera on plain HTTP sites. Put the game at the root of the domain, because it loads its models from `/models`.

### Where things are

| Path | Content |
|---|---|
| [`src/main.js`](src/main.js) | Game loop, menus, player and input |
| [`src/tracker.js`](src/tracker.js) | Webcam and MediaPipe |
| [`src/gestures.js`](src/gestures.js) | Punch, block, slip and swipe detection |
| [`src/practice.js`](src/practice.js) | Practice steps and the search for the best limits |
| [`src/fighter.js`](src/fighter.js) | Fighter stats, combinations, AI and damage |
| [`src/story.js`](src/story.js) | Story text, fight order and endings |
| [`src/world.js`](src/world.js), [`src/rig.js`](src/rig.js) | Light, camera effects, crowd and first-person arms |
| [`blender/`](blender) | Python scripts and `.blend` files for the models and the fight moves |
| [`tools/sfx.py`](tools/sfx.py) | Makes all the sound effects from noise and sine waves |

### Rebuild the models

You do not need this to play or to change the code. The finished models are in `public/models`.

The scripts need [Blender](https://www.blender.org) with the [MPFB](https://static.makehumancommunity.org/mpfb.html) add-on. They also need the source assets in `assets-src/`, which are **not in this repository** because of their size. With these in place, this command builds one fighter:

```bash
blender -b --python blender/fighter.py -- viktor
```

## Credits and licences

The code of this project has the [MIT License](LICENSE). Other parts keep their own licences:

| Part | Licence |
|---|---|
| [MakeHuman](http://www.makehumancommunity.org) base body, skins, hair and clothes, with community work by culturalibre, cortu, Mindfront, RehmanPolanski and toigo | CC0 |
| [Poly Haven](https://polyhaven.com) textures | CC0 |
| [three.js](https://threejs.org) | MIT |
| [MediaPipe](https://github.com/google-ai-edge/mediapipe) | Apache-2.0 |
| Agent skills in `.claude/skills` | [Apache-2.0](.claude/skills/LICENSE-gamedev-skills) |
| Sound effects | Made for this project |

The MPFB add-on (GPL) is a build tool only. It is not part of the game.
