<p align="center"><img src="brand/dronaki-logo.svg" alt="Dronaki" width="420"></p>

<p align="center"><b>Block coding for virtual Tello drones, in English and Greek.</b><br>
Free, in the browser, no installation, no account, no data collection.</p>

<p align="center"><a href="https://dronaki.com"><b>Launch Dronaki at dronaki.com</b></a></p>

![Swarm mode with four drones outdoors](docs/screenshot-swarm.png)

## What it does

- **Single drone and swarm modes.** Start with one drone, or program a swarm of two to four drones that fly at the same time, each with its own start block, and wait for each other.
- **Tello-style blocks** for takeoff, landing, movement in centimetres, curves, turns, flips, photos, lights and sensors, plus loops, logic, maths, variables and functions.
- **3D simulator** with a trail, a follow camera, photos from the drone's own camera and a shadow that helps to judge height.
- **Safety checks like a real Tello.** Distances, angles and speeds outside the Tello limits, or moves outside a 5 m x 5 m x 3 m flying area, are refused and explained.
- **Weather scenarios.** Indoor lab, clear outdoor weather, wind of 3, 5 and 7 Beaufort with gusts and drift, rain, and a thunderstorm in which takeoff is refused.
- **Outdoor scene with the Acropolis of Athens**, modelled at real scale, or any background photo of your own.
- **Missions and obstacles.** Fly through numbered rings in order against the clock, or weave between slalom poles. Drones crash into poles and into each other.
- **Live telemetry.** Battery, position, speed and the speed of each rotor, which shows how a quadcopter moves and turns.
- **Python view.** The same program as Python for a real Tello with [djitellopy](https://github.com/damiafuentes/DJITelloPy).
- **English and Greek**, with every text in one file (`src/i18n.js`), so a new language is one more block of translations.

Battery use, wind drift and rotor speeds are simplified teaching models. They are not measurements of a real Tello.

## Build

```
npm install
npm run build
```

This writes `dist/Dronaki.html`, a single file that contains the whole application and works offline.

| File | Contents |
|---|---|
| `src/i18n.js` | All texts, one block per language |
| `src/blocks.js` | Drone blocks and the JavaScript and Python code generators |
| `src/drone.js` | The virtual Tello: command checks and movements |
| `src/sim.js` | 3D scene, swarm, weather, obstacles, telemetry model |
| `src/world.js` | Outdoor park with the Acropolis hill, sky, clouds, windsock |
| `src/main.js` | Interface, running programs, modes, save and open |
| `src/sfx.js` | Sound effects made with the Web Audio API |

Built with [Blockly](https://github.com/google/blockly) (Apache 2.0) and [three.js](https://github.com/mrdoob/three.js) (MIT).

## The name

Dronaki is Greek for "little drone". It also hides the developer's nickname, Aki.

## Licence and citation

The code is released under the [MIT licence](LICENSE). The name and the logo are not covered by it (see [brand/README.md](brand/README.md)).
If you use Dronaki in teaching or research, please cite it using [CITATION.cff](CITATION.cff).

Developed by Tryfon Sivenas.
