# LouArte: sports photography portfolio

Client: LouArte, the sports photography of Lourenço Duarte Fernandes (football, basketball, volleyball, track and field at the University of New Haven). Site language: English. Photos only, no video. Facts allowed on the site are listed in PRODUCT.md.

## Run it
Needs a local server (ES modules do not open from a double click): `npx serve .`, or Live Server in VS Code.

## Rules (carried over from Evimes)
- Plain HTML + CSS + JS. Three.js 0.160.0 and Lenis, both local in `vendor/`. No React, no TypeScript, no build step.
- Always apply `impeccable`, `design-taste-frontend` and `high-end-visual-design`. Nothing may look like a template.
- Commit and tag before any large change. Surgical edits: do not rewrite what works.
- One `requestAnimationFrame` loop (`tick` in main.js). One WebGL canvas: one instanced draw call for cards and portrait pieces, then the lens pass, then the paint pass. The exception is How we work (`ribbon.js`, delivered finished): its own canvas and its own loop, which idles when it is off screen. Only one of the two canvases draws at a time: `tick` skips the site's cards while the ribbon comes in or fills the screen.
- Respect `prefers-reduced-motion` (class `still`: a normal page with a still hero and photo grids). Contrast AA, visible focus.
- Nothing invented: no clients, numbers, awards or quotes.
- Banned: Inter / Roboto / Arial, purple gradients, emoji, eyebrow labels, section numbers, arrows in buttons, fade-up on everything.

## Idea
The hero: a photo, the heading "Built for the moment" and the same photo's player cut out in front of the letters; photos slide sideways every 4 s. Then How we work, a light section with its own canvas that comes up over the hero: a ring of cards unrolls into a ribbon, lies down as a wall beside the text, becomes a carousel crossed by "We are built for big games", a river, three streams by sport and three cards under "Selected work". Behind it one group of 48 cards travels the rest of the page: Football / Basketball / Volleyball (right half), into the editing program, Lourenço's silhouette and portrait, a distant ring behind Contact. Split sections have a solid text half and a full-bleed photo half with a hard vertical line; on a phone photos take the top 52%.

## Look
Black #000 and white #fff only; colour comes from the photos and the paint. Anton (`assets/fonts/anton.woff2`, one weight, capitals) for the logo and headings; Sofia Sans Extra Condensed (`assets/fonts/sofia-sans-extra-condensed.woff2`, variable weight) for lighter titles at 600 and text at 400-500, 22-24 px on desktop and 20 on a phone. The two families are `--display` and `--text` in style.css; main.js reads them from there for the canvas, so swapping the heading font is one line. Anton has no width axis: the sport names, step names and fitted headings are sized by font size. Solid white bar, 84 px (64 on a phone).

## Files
- `config.js`: contact details, form service, photo list, captions, crop focus, the hero photos (`HERO`: shown width, player centre, top offset and darkening measured at 1440 x 900, plus the face and ball box that must stay on screen), the Editing before/after pair (`EDIT`). Start here.
- `photos/front/front-ID.webp`: each hero photo's player cut out, exactly the size of `photos/full/ID.jpg`. Photo and cut-out always share one transform and one darkening.
- `formations.js`: where each card sits in each shape (`FORMATIONS`) and how it travels between two shapes (`TRANSITIONS`, all through `stream()`).
- `stream.js`: `stream()`: delay by place in the line, a third of the line in the air, one shared path, cards turned towards the viewer, paper bend, flat landing.
- `cards.js`: instanced geometry, card shader (cut, mask clip, portrait flip, edit grade and glass lens), lens blur pass.
- `paint.js`: thick paint strokes (baked brush strip + stroke shader). Technique in `.claude/skills/paint-strokes/SKILL.md`.
- `main.js`: scroll timeline (stops from `data-scene`), hero (`heroBox`: scales the 1440 values to any screen, keeps the photo covering it with the stamp out of view, then counts how much of each capital the player hides and moves the photo the least it can if that is more than about two letters; slides alternate direction), mounting the ribbon, elastic sport names, paint paths (`PAINT`), editor interface, contact form, lightbox, menu, `tick`.
- `ribbon.js` + `ribbon.css`: How we work, as delivered (version 3); do not rewrite the movement. Every timing is in `SET`, in screens of scroll; the section sets its own height from `SET.total`. Its 18 photos are `RIBBON` in config.js, in the order football, basketball, volleyball, football...: the order decides each photo's stream, and 18 must divide `SET.ring` (36). style.css only keeps the site's type rules off it and puts "Selected work" below the bar.
- `tools/make-mask.mjs`: builds `assets/lou-mask.png` from `assets/lou.webp` (ffmpeg + Node, no paid service).

## How the timeline works
Each section with `data-scene="a,b"` gives one stop per name (`a*19,b*8` gives them unequal shares of the hold); a stop holds while its section is sticky, and cards fly between stops. The ribbon section has no stop: the cards go from the hero stack to Football behind it, and the Football stop starts holding as soon as Work begins to show (`fb.a0`; links still land on Work itself, `fb.go`). The Work cut is a rectangle in device pixels (`st.cut`) where the card shader discards fragments; the text panels are HTML above the canvas.

## Add a sport
1. Photos in `PHOTOS` (config.js). 2. A shape with the same name in `FORMATIONS` and transitions to and from it (formations.js). 3. Its name in `sports` and a stroke in `PAINT` (main.js). 4. An `li` in `.sports` and the name in `data-scene` of `.work` (index.html), plus the section height in style.css.

## Pending
- The Editing "before" is simulated in the shader. Put a real unedited frame in `EDIT.before` (config.js) before launch.
- `formService` is empty in config.js: the form opens an email with everything filled in until a service address is added.
- Paint textures are procedural (Higgsfield had no credits).
- On a phone, "Selected work" moved below the 64 px bar sits on the top edge of the first of the three cards: the ribbon leaves no room above them. To be settled with the Selected work design.
- On a 390 px phone the volleyball hero photo (15) still hides about four letters: the player is as tall as the screen, so no placement that keeps the photo covering it does better.
