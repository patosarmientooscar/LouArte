# LouArte: sports photography portfolio

Client: LouArte, the sports photography of Lourenço Duarte Fernandes (football, basketball, volleyball, track and field at the University of New Haven). Site language: English. Photos only, no video. Facts allowed on the site are listed in PRODUCT.md.

## Run it
Needs a local server (ES modules do not open from a double click): `npx serve .`, or Live Server in VS Code.

## Rules (carried over from Evimes)
- Plain HTML + CSS + JS. Three.js 0.160.0 and Lenis, both local in `vendor/`. No React, no TypeScript, no build step.
- Always apply `impeccable`, `design-taste-frontend` and `high-end-visual-design`. Nothing may look like a template.
- Commit and tag before any large change. Surgical edits: do not rewrite what works.
- One `requestAnimationFrame` loop (`tick` in main.js). One WebGL canvas: one instanced draw call for cards and portrait pieces, then the lens pass, then the paint pass.
- Respect `prefers-reduced-motion` (class `still`: a normal page with a still hero and photo grids). Contrast AA, visible focus.
- Nothing invented: no clients, numbers, awards or quotes.
- Banned: Inter / Roboto / Arial, purple gradients, emoji, eyebrow labels, section numbers, arrows in buttons, fade-up on everything.

## Idea
One group of 48 cards travels the whole page: hero photo, ring around the signature, a wall lying on a table (left half), a deck, Football / Basketball / Volleyball (right half), into the editing program, Lourenço's silhouette and portrait, a distant ring behind Contact. Split sections have a solid text half and a full-bleed photo half with a hard vertical line; on a phone photos take the top 52%.

## Look
Black #000 and white #fff only; colour comes from the photos and the paint. Anybody 800 with its width axis (`assets/fonts/anybody.woff2`) for the logo and headings, Instrument Sans for text. Solid white bar, 84 px (64 on a phone).

## Files
- `config.js`: contact details, form service, photo list, captions, crop focus, hero photos, the Editing before/after pair (`EDIT`). Start here.
- `formations.js`: where each card sits in each shape (`FORMATIONS`) and how it travels between two shapes (`TRANSITIONS`, all through `stream()`).
- `stream.js`: `stream()`: delay by place in the line, a third of the line in the air, one shared path, cards turned towards the viewer, paper bend, flat landing.
- `cards.js`: instanced geometry, card shader (cut, mask clip, portrait flip, edit grade and glass lens), lens blur pass.
- `paint.js`: thick paint strokes (baked brush strip + stroke shader). Technique in `.claude/skills/paint-strokes/SKILL.md`.
- `signature.js`: the marker signature that writes itself.
- `main.js`: scroll timeline (stops from `data-scene`), hero, elastic sport names, paint paths (`PAINT`), editor interface, contact form, lightbox, menu, `tick`.
- `tools/make-mask.mjs`: builds `assets/lou-mask.png` from `assets/lou.webp` (ffmpeg + Node, no paid service).

## How the timeline works
Each section with `data-scene="a,b"` gives one stop per name; a stop holds while its section is sticky, and cards fly between stops. The Work cut is a rectangle in device pixels (`st.cut`) where the card shader discards fragments; the text panels are HTML above the canvas.

## Add a sport
1. Photos in `PHOTOS` (config.js). 2. A shape with the same name in `FORMATIONS` and transitions to and from it (formations.js). 3. Its name in `sports` and a stroke in `PAINT` (main.js). 4. An `li` in `.sports` and the name in `data-scene` of `.work` (index.html), plus the section height in style.css.

## Pending
- The Editing "before" is simulated in the shader. Put a real unedited frame in `EDIT.before` (config.js) before launch.
- `formService` is empty in config.js: the form opens an email with everything filled in until a service address is added.
- Paint textures are procedural (Higgsfield had no credits).
