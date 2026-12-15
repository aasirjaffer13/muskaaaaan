# Language_of_Love

A ~24 second portrait (9:16) React + Three.js animation, designed to be
screen-recorded as a reel.

A rose is built entirely out of the words **“I love you”** written in
**117 languages** — **22,186 text sprites** in total — inside a dark,
cinematic code-editor window.

> pov: i wrote “i love you” 22,000 times… in 117 languages
>
> final line: **“i love you, muskan”** — dedication: **for muskan, always**

---

## Run it

```bash
npm install
npm run dev
```

Then open **http://localhost:5173** — the Vite port matches the
`localhost:5173` shown in the fake editor header.

Build for production:

```bash
npm run build
npm run preview
```

---

## Recording a reel

1. Click the **● Record mode** button under the frame (or open
   `http://localhost:5173/?record=1`).
   - the timeline restarts from `00:00`
   - the cursor is hidden
   - the button and hint disappear and the frame fills the whole viewport.
2. Screen-record the frame (it loops every 24 s, so the take is repeatable).
3. Press **Esc** to leave record mode.

---

## The 24 s timeline

| time  | phase   | what happens                                                        |
| ----- | ------- | ------------------------------------------------------------------- |
| 0–4s  | **bud**   | words spawn from the exact centre into a small closed pink bud     |
| 4–8s  | **stem**  | green words climb a curved stem and two leaves unfurl              |
| 8–16s | **bloom** | petals open using a phyllotaxis (golden-angle) rose spiral; pink → deep red; camera slowly orbits and zooms in |
| ~13s  | climax    | camera moves close and big readable words flash in front (`Ich liebe dich`, `Rohayhu`, `Mi amas vin`, `사랑합니다`, `मैं तुमसे प्यार करता हूँ`, …) |
| 16–22s| **quote** | the flower dissolves into particles and the final line fades in: **“i love you, muskan”** |
| 22–24s| fade      | everything fades to black                                            |

Glitch / pixel-block distortion and an RGB channel shift spike on every
phase transition (custom `wordShaders.js`), with a soft bloom glow on top
(`@react-three/postprocessing`).

---

## Layout (top → bottom)

1. Fake editor header — macOS dots, `Language_of_Love - React · Three.js`, `localhost:5173`
2. Stats overlay — `sentences 0 / 22,186` and `languages 0 / 117`, counting up with the animation
3. The Three.js canvas (black background)
4. Progress bar with phase indicator (`bud · stem · bloom · quote`) and a `00:13` timer
5. Bold caption — the pov text
6. Bottom code panel — `languageData.json` (active) · `petalCoordinates.js` · `wordShaders.js`, typing out JSON lines in sync with line numbers, a blinking cursor and a `live · JSON · UTF-8 · Ln X, Col Y` status bar

---

## Project structure

```
index.html
vite.config.js
package.json
src/
├── main.jsx               # entry
├── App.jsx                # 9:16 frame, record mode, fade layer
├── config.js              # ALL timings, colours, counts, camera keys, her name
├── timeline.js            # master clock (0→24s) + shared state for scene & UI
├── styles.css             # monospace / serif UI, sized in --u (1% of frame width)
├── data/
│   └── languageData.json  # 117 entries: { lang, text }
├── three/
│   ├── Scene.jsx          # camera rig, meshes, bloom post-processing
│   ├── wordField.js       # builds all 22,186 instances (one draw call)
│   ├── petalCoordinates.js# phyllotaxis petals, bud cloud, stem, leaves
│   ├── wordShaders.js     # custom ShaderMaterial: reveal, glitch, RGB shift
│   └── textAtlas.js       # canvas-texture atlas of all 117 phrases
└── ui/
    ├── EditorHeader.jsx
    ├── StatsOverlay.jsx
    ├── ProgressBar.jsx
    ├── Caption.jsx
    ├── QuoteOverlay.jsx
    └── CodePanel.jsx
```

### How 22k words stay smooth

- every phrase is drawn once into a single **canvas atlas** (12 × 10 cells)
- all 22,186 words are instanced geometry with a custom vertex/fragment
  shader — one draw call for the whole flower (bud 1,600 + stem 700 +
  leaves 640 + petals 19,200) plus one tiny mesh for the 46 climax words
- the bloom is **75 petals × 16 × 16 words** placed with a golden-angle
  (137.507°) phyllotaxis formula in `petalCoordinates.js`; each petal has a
  closed (bud) and open (bloom) position and the shader interpolates between
  them, so 19,200 words open in one pass
- a single master clock in `timeline.js` drives the WebGL scene *and* every
  DOM overlay (stats, timer, code typing), so the video is repeatable

### Handy URL parameters

| param        | effect                                                         |
| ------------ | -------------------------------------------------------------- |
| `?record=1`  | record mode: starts at 0s, hides cursor + controls, frame fills the viewport |
| `?t=13.3`    | freezes the reel on that second — great for inspecting a frame or grabbing a still |
| `?record=1&t=13.3` | record-mode layout frozen on the climax frame             |

---

## Customising

Everything lives in **`src/config.js`**:

- `DEDICATION` / `QUOTE_LINE` — her name (currently **muskan**)
- `TIMING` — every phase boundary
- `COLORS` — bud pink, petal pink → deep red, stem green
- `COUNTS` — the sprite budget (must sum to `22,186`)
- `CAMERA_KEYS` — the orbit / zoom path
- `GLITCH_SPIKES` — when the RGB-shift glitches fire

`src/data/languageData.json` holds the 117 translations; the sprite count
is derived from it automatically.

---

### Tech

Vite · React · three · @react-three/fiber · @react-three/drei ·
@react-three/postprocessing
