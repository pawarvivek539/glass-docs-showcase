# Glass docs overview

A design study for a developer-docs landing page, built as one React component.
**Orbit** is a fictional AI cloud: every product name, model, lab, URL and code sample here is made up.

**Live demo:** https://pawarvivek539.github.io/glass-docs-showcase/


## What's in it

- **Liquid glass cards.** Backdrop blur and saturation, a specular highlight that follows the pointer, a conic edge light that spins on hover, and soft blobs behind the glass.
- **3D "jelly" icons.** Lit from the top left, shaded underneath, with a floor shadow. Only 2D transforms, so they stay sharp.
- **A rack that reacts.** On hover the rack glows, a light sweep runs across it (masked to the illustration's own alpha), an aura rotates behind it and orbit rings pass in front and behind.
- **A rack you can hear.** Hovering plays a synthesized server ambience made with the Web Audio API, with no audio files: a detuned low drone, brown-noise fan through a breathing low-pass, and soft pentatonic pings through an echo. It fades out when the pointer leaves. If the browser blocks audio until the first click, a small "Click to hear" hint appears.
- **A code card that runs.** Python, JavaScript and curl tabs, an SDK switch, copy buttons, and a Run button that replays a sample output word by word.
- **Copy-the-base-URL step chip**, numbered steps, model catalog cards with context and modality tags.
- **Motion that respects people.** Everything honours `prefers-reduced-motion`; hover-only effects are skipped on touch devices.
- Light and dark themes.

## Run it

```bash
npm install
npm run dev     # builds to docs/ and serves it on http://localhost:5173
```

`npm run build` writes a static site to `docs/`, which GitHub Pages serves directly.

## Tech

React 19, esbuild, plain CSS in one template string, Web Audio API, SVG. No UI library and no images other than the SVG rack illustration.

## License

MIT
