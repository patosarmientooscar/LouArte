# LouArte: sports photography portfolio

Client: LouArte (Lou), photographer covering football, basketball and volleyball at the University of New Haven. Site language: English. Photo only, no video.

## Run it
Needs a local server (ES modules do not open from a double click): `npx serve .`, or Live Server in VS Code.

## Rules (carried over from Evimes)
- Plain HTML + CSS + JS. Three.js 0.160.0 and Lenis, both local in `vendor/`. No React, no TypeScript, no build step.
- Always apply `impeccable`, `design-taste-frontend` and `high-end-visual-design`. Nothing may look like a template.
- Commit and tag before any large change. Surgical edits: do not rewrite what works.
- One `requestAnimationFrame` loop (`tick` in main.js). One WebGL canvas, one draw call for all the cards.
- Respect `prefers-reduced-motion` (class `still`: normal page with grids). Contrast AA, visible focus.
- Nothing invented: no clients, numbers or quotes that Lou has not given.
- Banned: Inter / Roboto / Arial, purple gradients, emojis, eyebrow labels, arrows in every button, fade-up on everything.

## Idea
A panning shot. The giant words are elastic (font width axis) and push each other off the screen while the cards fly across and flip to the next sport. Each ground is the place it was shot: blue turf, the ball, the gym wall, an editor's neutral grey.

## Files
- `config.js`: contact details, photo list, captions, crop focus. Start here.
- `formations.js`: where each card sits in each chapter (ring, field, shot arc, net, contact sheet, portrait, ring).
- `cards.js`: geometry, shaders, lens blur; moves cards between formations with `stream.js`.
- `stream.js`: `stream()`: the one way cards travel between shapes (delay by place in the line, a third in the air, one shared path, paper bend).
- `main.js`: scroll timeline (`CH`, `FLY`), elastic words, photo viewer, menu.
- `assets/louarte-wordmark.svg`, `assets/louarte-mark.svg`: the logo.

## Add a sport
1. Photos in `PHOTOS` (config.js). 2. A formation with the same name (formations.js). 3. An entry in `CH`, its photo order in `L`, and the list of sports in `mixed` (main.js). 4. A `.panel` with `data-ch` plus menu links (index.html).

## Pending
- The About text is a draft. Replace it with Lou's own answers (index.html, `data-ch="about"`).
- About portrait: `assets/lou.webp`, ratio 3:5, split over the 48 cards (6 x 8).
- `photos/` holds small previews. Run `node tools/get-photos.mjs` and set `hd: true`, or use Lou's originals.
- The "before" in Editing is simulated in the shader. Replace it with a real unedited photo before launch.
- Email and Instagram are empty in config.js.
