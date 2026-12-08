---
name: paint-strokes
description: Thick, real-looking paint strokes drawn in WebGL behind big type (bristles, dry broken edges, knife cuts, lit ridges, drops at sharp turns), coloured in a shader and revealed along their path. Use when a page needs a painted brush stroke, a zigzag paint mark behind a heading, or a paint transition between sections, in a plain three.js page.
---

# Paint strokes

The working implementation is `paint.js` in this project (class `Paint`); its paths and colours are in `main.js` (`PAINT`, `stroke()`). Copy from there and adjust.

## Technique
1. **Bake a brush strip once** (GPU, render target 3072 x 512; 1536 x 256 on phones, mipmapped, repeat in x).
   Channels: R bristle load, G height, B second-colour streaks, A low-frequency roughness.
   - Grooves: value noise stretched along the stroke (x freq about 1-3, y freq 26-110 across a 512 px strip).
   - Never go finer than about 4 texels per noise cell across the strip, or it aliases into a stippled, screen-printed look.
   - Dry streaks: a mid-frequency mask that pulls load to 0 for a while along x.
   - Impasto: fbm lumps plus `pow(1 - |2*fbm - 1|, 7)` ridge lines.
2. **Lay the strip along a polyline** in one fragment shader over the panel's rectangle (up to 7 points).
   - Per segment: u along it, v across it.
   - Skip the fragment when `|v| > w`. Without that check the clamped strip edge leaks along each segment's whole infinite line.
   - Run each segment past its corners by about half a width so turns stay sharp.
   - Later segments paint over earlier ones.
3. **Coverage** = `smoothstep(T - .07, T + .07, load)`.
   - The threshold T is low in the body (solid paint) and rises towards the edges (bristles thin out). Add a dry ramp towards the end of the stroke.
   - Ragged segment ends and a bristly reveal front: offset the cut-off distance by `(load - .5) * width`.
4. **Knife cuts**: two thin lines along each segment where coverage drops to 0, with raised height beside them.
5. **Drops**: three small discs flung outward at each sharp turn, shown only once the reveal has passed it.
6. **Light** from the height: `N = normalize(vec3(-dFdx(h)*9, dFdy(h)*9, 1))`.
   - Diffuse `.86 + .26 * dot(N, L)`.
   - A small, tight specular (`pow 36, * .38`). A bigger one sparkles on the grooves.
7. **Text stays readable**: draw the heading and its sentence into a canvas with a 12-14 px stroke around the letters, and multiply the paint alpha by `1 - mask`. The words then sit on black.

## Pitfalls
- **Colour.** Set uniform colours with `color.setStyle(hex, THREE.LinearSRGBColorSpace)` when the shader writes straight to the screen. `Color.set(hex)` converts to linear, which turns gold into orange and orange into red.
- **Clearing.** Render the paint pass with `renderer.autoClear = false`, or it wipes whatever the canvas drew before it.
- **Sharp zigzags.** Keep the stroke half-width around 0.08-0.1 of the panel width, with turns at least twice that apart. A wider stroke blurs the zigzag into one band.
- **Hard edge.** Clip to the panel rectangle so the stroke stops exactly at a dividing line.
- **Transitions.** Pass the old stroke as A (fully revealed) and the new one as B (reveal 0 to 1). Drop A near the end of the transition.
- **Textures.** Use Higgsfield textures only if no new payment is needed; otherwise stay procedural.
