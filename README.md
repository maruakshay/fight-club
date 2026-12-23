# Fight Club

First-person fight game in the browser. The webcam reads your hands.

## Start
    npm install
    npm run dev
Open http://localhost:5173 in Chrome and allow the camera.

## Controls
| Action | Hands | Keyboard |
|---|---|---|
| Jab, cross | Punch at the screen | J, K |
| Hook | Swing across | U, I |
| Uppercut | Punch up | N, M |
| Aim low | Punch from a lower position | Hold S |
| Block | Raise both fists in front of your face | Hold Space |
| Slip | Move both hands and body sideways | A, D |
| Change selection | Swipe one open hand | Arrow keys |
| Confirm | Hold both fists still | Hold Enter |
| Inspect a fighter | Move one open hand | Drag, or W A S D |
| Menu | - | Esc (not in a fight) |

## If the game misreads your punches
Select **Practice** in the menu. Throw each punch three times. The game finds the limits that fit you and stores them in the browser. **Settings > Punch sensitivity** makes small changes. The dev server saves the hand points (no picture) in `practice/hands.json`.

## Where things are
| File | Content |
|---|---|
| `src/gestures.js` | Punch, block and slip detection. Change sensitivity here. |
| `src/practice.js` | Practice steps and the search for the best limits |
| `src/fighter.js` | Fighter stats, combos, AI, damage |
| `src/story.js` | All story text, fight order, endings |
| `src/world.js`, `src/rig.js` | Light, camera effects, crowd, first-person arms |
| `blender/poses.py` | All fight moves, as key poses |
| `blender/fighter.py`, `arena.py`, `hands.py` | Build the models |
| `tools/sfx.py` | Makes all sounds |

Rebuild a fighter: `blender -b --python blender/fighter.py -- viktor`
Test the gestures: `node --test test/*.test.mjs`

## Licences
MakeHuman base, skins and clothes: CC0 (author list in `assets-src/credits`). Poly Haven textures: CC0. MPFB add-on: GPL, used only to build. three.js: MIT. MediaPipe: Apache-2.0. Gamedev skills in `.claude/skills`: Apache-2.0. Sounds: made for this project.
