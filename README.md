# Aurelia Heights — 3D Real Estate Demo

An interactive 3D real-estate website demo. Visitors can:

- **Exterior** — rotate/zoom around two residential towers with podium, pool deck,
  landscaped gardens and a street scene. Pick a flat type (2/3/4 BHK) and floor;
  the selected floor lights up as a gold band on the tower with price, area,
  facing and room details.
- **Interior** — step inside a fully furnished 3 BHK flat. Every room is modelled
  in 3D: living hall, dining, master bedroom, bedroom 2, bedroom 3, kitchen,
  two bathrooms and a deck balcony. Room buttons glide the camera from room to room.
- **Dollhouse** — top-down view of the complete flat layout with low walls,
  no roof and room labels.

Plus residence cards, amenities, location highlights and a front-end enquiry form.

> Aurelia Heights is a fictional sample project for demonstrating 3D real-estate
> websites. Prices, areas and distances are indicative only.

## Run locally

No build step. Serve the folder with any static server:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

Opening `index.html` directly from disk will not work because the page uses
ES modules; use a local server (or GitHub Pages).

## Deploy on GitHub Pages

1. Push `index.html`, `styles.css` and `app.js` to a GitHub repository.
2. Repo **Settings → Pages → Build and deployment → Deploy from a branch**,
   choose the branch and `/ (root)`.
3. The site goes live at `https://<username>.github.io/<repo>/`.

## Tech notes

- Three.js (CDN import map) + OrbitControls; everything else is procedural —
  no external model or image files, so the page is fully self-contained apart
  from the Three.js CDN and Google Fonts.
- Mouse + touch orbit/zoom, damped camera transitions, capped pixel ratio
  for smooth mobile performance.
- Deep links for demos/screenshots: `?view=interior&room=kitchen`,
  `?view=dollhouse`, `?view=exterior&floor=12&type=3BHK`.
- To adapt for a real project: replace the demo copy/pricing in `index.html`,
  the `FLAT_TYPES` / `ROOMS` data and the procedural building/flat geometry
  in `app.js` (or load a real GLTF model from the architect's CAD export).
