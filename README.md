# Ahmad Suhaib, The Signal Archive

A single-page portfolio for **Ahmad Suhaib**: BVRCODE jerseys, the Sejenak photobooth, Dev X Media event films, and the software behind them.

**Production:** https://bysuhaib.vercel.app/

## Stack

- Static HTML, CSS and JavaScript modules. No framework, no build step.
- **Three.js r170** and **Lenis 1.1.20**, both served from `vendor/`.
- **Mona Sans** variable (SIL OFL, licence in `assets/fonts/`).
- **Vercel** for hosting and cache headers.

## Run locally

```bash
python3 -m http.server 8080
# open http://localhost:8080
```

## Structure

```
index.html        page content, metadata and JSON-LD
styles.css        all styles used by the page
main.js           scrolling, header, reveals, lazy loading of the scenes
motion.js         easing and scroll-progress helpers
scene-core.js     shared renderer, lighting, textures and pointer trail
scene-hero.js     name, portrait and crystal
scene-jersey.js   jersey designer
scene-booth.js    photobooth countdown and strip
scene-end.js      dithered ridges in the footer
assets/v2/        photos, film and textures used by the page
vendor/           Three.js and Lenis
```

Every 3D scene has a photo or static fallback for reduced motion and for browsers without WebGL. Photobooth pictures stay in the visitor's browser and are never uploaded.

When `styles.css` or `main.js` changes, raise the `?v=` number in `index.html`.

## Credits

Footer composition after [Mountain Footer with Dithered Ridges](https://21st.dev/@kedhareswer/components/ridgeline-dither-footer) by Kedhareswer Naidu (MIT). The shader here is written from scratch.
