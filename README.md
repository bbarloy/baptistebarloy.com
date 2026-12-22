# baptistebarloy.com

Baptiste Barloy's one-page site.

- `src/HiFi.dc.html`: the design file (template, styles and behaviour).
- `compile.mjs`: turns it into a small Preact app (`build/`).
- `build.mjs`: pre-renders the page and writes the static site to `dist/` (inline CSS, one hashed JS file, self-hosted fonts, media).
- `public/`: fonts, images, videos, the CV, favicon and share image.

```
npm install
npm run build      # outputs dist/
```

Vercel runs `npm run build` and serves `dist/` (see `vercel.json`).
