# Language_of_Love

A 24-second portrait (9:16) generative-art film built with React, Vite and
Three.js, designed to be screen-recorded as a reel.

A realistic, layered **rose made entirely of text** grows out of a closed bud:
**22,186 “I love you” sprites** drawn from **117 languages**, inside a dark,
cinematic code-editor window. The bloom dissolves into glowing particles and
ends on a serif dedication: **I LOVE YOU MUSKAN**.

> pov: i wrote "i love you" 22,000 times...
> in 117 languages.
>
> *22,186 words. 117 languages. One feeling.*
> *made with love, for muskan.*

---

## Run it

```bash
npm install
npm run dev
```

Then open **http://localhost:5173** — the Vite port matches the
`localhost:5173` shown in the fake editor header.

Production build:

```bash
npm run build
npm run preview
```

---

## Recording a reel

1. Click the **● Record mode** button under the frame (or open
   `http://localhost:5173/?record=1`).
   - the timeline restarts from `00:00` and loops every exact 24 s
   - the cursor, controls and hint disappear and the frame fills the viewport
   - tab clicks and context menu are disabled, nothing can interrupt the take
2. Screen-record the frame (1080×1920 or any 9:16 capture — the layout is
   designed at 1080×1920 and scales with the viewport).
3. Press **Esc** to return to the normal preview.

In normal mode the **↻ Restart** button resets the master clock to `00:00`;
the three code-panel tabs can be clicked to browse the real project files.

---

## The 24 s timeline (deterministic)

| time     | phase        | what happens |
| -------- | ------------ | ------------ |
| 0–4 s    | **BUD**      | words fly out of the centre and wrap a closed rose bud (1,600 sprites), sentences counter rises with them |
| 4–8 s    | **STEM**     | camera pulls back; 700 green words build a curved continuous stem; two pointed curved leaves and five sepals of text unfurl |
| 8–16 s   | **BLOOM**    | 75 golden-angle (137.507°) petals unfold from the inside out, 19,200 words; camera orbits ~30° above the bowl and moves closer; ~12–16 s seven large hero phrases (German, Guaraní, Esperanto, Korean, Hindi, Arabic, Urdu) plus 39 soft peripheral phrases drift across the bloom |
| 16–22 s  | **DEDICATION** | the rose swirls apart into tiny glowing, twinkling particles (pink petals, green stem & leaves); **I LOVE YOU / MUSKAN** fades in staggered, with `22,186 words. 117 languages. One feeling.` and the smaller `made with love, for muskan.` |
| 22–24 s  | **FINAL FADE** | shimmer holds, then the whole frame (stage + editor chrome) smoothly fades to black |

Effects: subtle RGB channel separation (stronger on glitch spikes), quantised
pixel-block glitch + atlas band tearing only at the phase transitions
(4 s, 8 s, 16 s, 22 s), cinematic mipmap bloom, soft particle glow, depth-based
fading, organic dissolve drift/flutter, a DOM film-grain overlay and a vignette.

---

## Layout (top → bottom)

1. Fake macOS editor header — traffic-light dots, `Language_of_Love - React · Three.js`, `localhost:5173`
2. Top-left monospace stats — `sentences x / 22,186` and `languages x / 117`, synced with the exact words that have appeared
3. The Three.js canvas (black background)
4. Progress bar with phase chips **BUD · STEM · BLOOM · QUOTE** and the `mm:ss` timer
5. Bold caption — `pov: i wrote "i love you" 22,000 times...` / `in 117 languages.`
6. Bottom code panel — tabs `languageData.json` (active) · `petalCoordinates.js` · `wordShaders.js`.
   The content is the **real source** of those project files (imported with Vite `?raw`), tokenised for JSON / JS / GLSL, typed with a blinking cursor and scrolling line numbers, plus the status bar `live · JSON · UTF-8 · Ln X, Col Y`.

---

## Project structure

```
index.html
vite.config.js
package.json
src/
├── main.jsx                # entry
├── App.jsx                 # 9:16 frame, preview controls, record mode, fade + grain drivers
├── config.js               # ALL timings, colours, counts, copy, camera keys, climax layout, her name
├── timeline.js             # master clock (0→24 s), exact counters, uniforms state, subscribe()
├── progress.js             # sorted reveal times shared between wordField & timeline
├── styles.css              # premium editor UI sized in --u (1% of the 1080×1920 design width)
├── data/
│   └── languageData.json   # 117 audited entries: { lang, text }, original scripts incl. RTL/CJK/Indic
├── three/
│   ├── Scene.jsx           # camera rig, climax billboard mesh, Bloom + Vignette, atlas redraw, ?view= debug camera
│   ├── wordField.js        # builds all 22,186 instances (one draw call for 22,140 + one for 46), baked lighting
│   ├── petalCoordinates.js # petals, closed bud shell, stem tube, leaves, sepals — pure geometry functions
│   ├── wordShaders.js      # ShaderMaterial: reveal/morph, petal opening, dissolve, glitch, RGB shift, depth fade
│   └── textAtlas.js        # script-aware canvas atlas (12 × 10, 512×128 cells), fit-to-cell, RTL aware, hot redraw
└── ui/
    ├── EditorHeader.jsx
    ├── StatsOverlay.jsx
    ├── ProgressBar.jsx
    ├── Caption.jsx
    ├── QuoteOverlay.jsx    # staggered I LOVE YOU / MUSKAN + subtitle + dedication
    └── CodePanel.jsx       # real-file tabs, tokenizer, typewriter, Ln/Col status
```

### How 22k words stay smooth

- every phrase is drawn once into a single **canvas atlas** (12 × 10 cells,
  script-aware font stacks for Latin, Arabic/Urdu, Devanagari and other Indic
  scripts, CJK, Hangul, Thai…; RTL drawn with `ctx.direction = 'rtl'`; text is
  fitted to each cell so nothing clips)
- all words are GPU-instanced, **one draw call** for the flower
  (bud 1,600 + stem 700 + leaf/sepal 640 + petals 19,200 = 22,140) plus one
  tiny mesh for the 46 climax phrases — **22,186 instances total, zero
  per-word React components**
- each word carries its own surface frame (`aRight`, `aUp` — the text lies
  *on* the petal/stem/leaf curvature; a closed-bud frame `aRight0`/`aUp0` lets
  the shader morph every word from bud to open petal), baked colour/lighting
  and language index
- the bloom is **75 petals × 8 × 32 words** placed with a golden-angle
  phyllotaxis; petals are cupped, obovate surfaces with an inward-curling
  heart, a rising dome and an upward-cupped outer bowl; words are sized from
  local arc-length so rows overlap into solid luminous petals, with crisp
  highlight contours along the edges and per-petal tone variation
- petal opening, dissolve swirl/drift/twinkle, glitch and RGB shift are all
  computed in the vertex/fragment shader — no per-frame JS loops over words
- the counters are **exact**: `wordField.js` writes every word’s reveal time to
  `progress.revealTimes`; `timeline.js` binary-searches it, so the DOM stats
  match the words actually on screen (languages are assigned from the pool
  unlocked at each word’s reveal moment)
- one master clock in `timeline.js` drives the WebGL scene *and* every DOM
  overlay, so the film is fully deterministic (all motion is a function of `t`)

### Handy URL parameters

| param              | effect |
| ------------------ | ------ |
| `?record=1`        | record mode: starts at 0 s, hides cursor/controls, fills viewport, ignores clicks |
| `?t=13.0`          | freezes the reel on that second — great for inspecting a frame or grabbing a still |
| `?record=1&t=14.8` | record-mode layout frozen on the bloom/climax |
| `?view=top`        | debug camera looking straight down the flower axis (also `side`, `high`) |
| `?view=side&t=15.6`| combine with `t` to inspect geometry |

---

## Customising

Everything lives in **`src/config.js`**:

- `QUOTE_LINE_1`, `QUOTE_LINE_2`, `QUOTE_SUB`, `DEDICATION` — the dedication copy (currently **I LOVE YOU MUSKAN**); line 2 is her name
- `TIMING` — every phase sub-timing (bud, stem, leaf, petalIn, open, climax, dissolve, quote lines, fade)
- `PHASES` — progress-bar phase boundaries (0 / 4 / 8 / 16 / 24 s)
- `COLORS` — bud, petal (crimson → ruby → rose → pink → highlights), stem/leaf greens, climax typography
- `COUNTS` / `PETALS` / `LEAF_*` / `BUD_*` / `STEM_*` — the sprite budget (must sum to `22,186`)
- `CAMERA_KEYS` / `CAMERA_FOV` — the pre-bud → orbit → post-dissolve camera path
- `CLIMAX_FEATURED`, `CLIMAX_SUPPORT_LANGS`, `CLIMAX_SUPPORT_RING` — the large hero phrases and the peripheral support ring
- `GLITCH_SPIKES` — when the pixel-block glitches fire
- `CODE_TYPING_DURATION` — how fast `languageData.json` types out

`src/data/languageData.json` holds the 117 translations `{ "lang", "text" }`
(original scripts preserved, no invented translations). Word counts are
derived so the sprite total always equals `22,186`.

---

### Tech

Vite · React 19 · three · @react-three/fiber · @react-three/drei ·
@react-three/postprocessing · postprocessing
