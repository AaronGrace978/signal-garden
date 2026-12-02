# Signal Garden

**A deterministic generative-art studio that runs entirely in your browser.**
Grow luminous, flower-like "signal gardens" from a seed, shape them with a handful of expressive controls, share a link that reproduces the exact piece, and export it as a high-resolution PNG.

![Signal Garden studio showing the Deep Signal preset](docs/screenshot.jpg)

No backend, no accounts, no API keys, no paid services and no external assets: just Vite, TypeScript and Canvas 2D.

> Built with [Claude Code](https://claude.com/claude-code), Anthropic's agentic coding tool.

---

## Features

- **Deterministic rendering.** The same seed and settings always reproduce the same artwork, pixel for pixel. Every random choice comes from a seeded PRNG, never `Math.random`.
- **Seven curated presets:** Aurora Meadow, Ember Radio, Deep Signal, Citrus Static, Orchid Bloom, Moon Orchard and Coral Reef. Each one has its own palette, layout and character.
- **Seven palettes, three layouts and four formats:** meadow, radial and drift growth; square, portrait, landscape and wide outputs.
- **Expressive controls:** seed, density, complexity, growth, bloom, glow and film grain.
- **New seed, remix and reset.** Remix nudges every setting and sometimes swaps the palette. Reset goes back to the last preset you chose and keeps your seed.
- **High-resolution PNG export** at 2K or 4K (long edge). Exports are rendered off-screen from the same resolution-independent scene, so they match the preview.
- **Shareable URLs.** The current settings live in a readable query string (`?seed=…&palette=…`). *Copy link* gives toast feedback and falls back gracefully when the Clipboard API isn't available.
- **Responsive studio:** a full-screen canvas with a side panel on desktop, and a stacked, touch-friendly layout on phones.
- **Accessible:** native form controls with labels, full keyboard operation and shortcuts, visible focus rings, a skip link, live-region announcements, a modal About dialog that traps focus, a canvas `aria-label` that describes the artwork, and support for `prefers-reduced-motion` (the grow-in animation and UI transitions are turned off).
- **Friendly onboarding:** a one-time hint explains seeds and shortcuts, and an About panel explains the project and how it was built.
- **Tiny:** roughly 11 kB of gzipped JavaScript with zero runtime dependencies.

## Quick start

Requires Node.js 20.19+ (22 recommended, see `.nvmrc`).

```bash
npm install
```

```bash
npm run dev
```

Then open the URL Vite prints (usually <http://localhost:5173>).

To build and preview the production bundle:

```bash
npm run build
```

```bash
npm run preview
```

`dist/` is a fully static site that uses relative asset paths, so you can drop it onto any static host or sub-path (GitHub Pages, Netlify, S3, a plain folder).

## Scripts

| Script               | What it does                                                    |
| -------------------- | --------------------------------------------------------------- |
| `npm run dev`        | Starts the Vite dev server with hot reload                      |
| `npm run build`      | Builds the production bundle into `dist/`                       |
| `npm run preview`    | Serves the production build locally                             |
| `npm test`           | Runs the Vitest unit test suite once                            |
| `npm run test:watch` | Runs Vitest in watch mode                                       |
| `npm run lint`       | Lints with ESLint (typescript-eslint)                           |
| `npm run typecheck`  | Type-checks the app, tests and tooling with `tsc`               |
| `npm run check`      | Runs lint, typecheck, tests and build: everything CI runs       |

## Controls

| Control            | Effect                                                                    |
| ------------------ | ------------------------------------------------------------------------- |
| **Seed**           | Any word or phrase. Seeds ignore case and whitespace, so `Quiet Fern` = `quiet-fern` |
| **Presets**        | Curated looks. Applying one keeps your seed and format                    |
| **Palette**        | The colour family; the studio UI accents follow it too                   |
| **Layout**         | *Meadow* rises from the ground, *Radial* bursts from the centre, *Drift* follows the flow field |
| **Format**         | Square 1:1, Portrait 4:5, Landscape 3:2 or Wide 16:9                      |
| **Density**        | Number of stems and spores                                                |
| **Complexity**     | Frequency, octaves and turbulence of the flow field                       |
| **Growth**         | How far stems reach                                                       |
| **Bloom**          | How often flowers appear and how large they are, plus "signal" rings      |
| **Glow**           | Background light, stem bloom and flower halos                             |
| **Grain**          | Film-like texture overlay                                                 |
| **Export resolution** | 2K (2048 px) or 4K (4096 px) on the long edge                          |

### Keyboard shortcuts

| Key       | Action                 |
| --------- | ---------------------- |
| `R`       | New seed               |
| `M`       | Remix                  |
| `E`       | Export PNG             |
| `L`       | Copy share link        |
| `1`–`7`   | Choose a preset        |
| `?`       | Open the About panel   |
| `Esc`     | Close the About panel  |

Shortcuts are ignored while you type in the seed field and whenever a modifier key is held.

## Architecture

```
src/
├── core/            # Pure engine: no DOM access, fully unit-tested
│   ├── rng.ts       # String hashing + mulberry32 PRNG with labelled forks
│   ├── noise.ts     # Seeded 2D gradient noise + fBm, math helpers
│   ├── seed.ts      # Seed parsing/normalisation, seed → number, friendly random seeds
│   ├── palettes.ts  # Curated colour palettes
│   ├── params.ts    # Parameter schema, ranges, validation/normalisation
│   ├── presets.ts   # Curated presets, apply/match helpers, defaults
│   ├── url.ts       # Query-string serialisation and parsing, share URLs
│   ├── remix.ts     # New-seed and remix transforms (injectable randomness)
│   ├── scene.ts     # Resolution-independent scene types
│   ├── generate.ts  # params → Scene (the generative algorithm)
│   ├── render.ts    # Scene → Canvas 2D drawing commands
│   └── color.ts     # Hex/RGBA helpers
├── ui/              # Browser layer: wires the engine to the DOM
│   ├── app.ts       # State, URL sync, toolbar, shortcuts, dialog, onboarding
│   ├── controls.ts  # Accessible control panel built from engine metadata
│   ├── canvas-view.ts # Fit-to-stage canvas, DPR handling, grow-in animation
│   ├── exporter.ts  # Off-screen high-resolution PNG export
│   ├── share.ts     # Clipboard with legacy fallback
│   ├── feedback.ts  # Toasts and screen-reader announcements
│   └── dom.ts       # Tiny DOM helpers, safe storage, motion preference
├── main.ts          # Entry point
└── styles.css       # Studio styling
```

**How determinism works.** The seed string is normalised and hashed to a 32-bit number that seeds a mulberry32 PRNG. Each subsystem (flow field, colour field, orbs, spores, grain) and *each individual stem* draws from its own labelled fork of that generator. Because of this, moving the density slider adds or removes stems without disturbing the existing ones, and tweaking bloom never reshuffles the layout.

**Resolution independence.** `generateScene` outputs geometry in a unit space (width = 1, height = the format's aspect ratio). `renderScene` scales it to any pixel width, so the on-screen preview, a shared link opened on another device, and a 4K export are all the same composition.

**Pipeline:** `ArtParams` → `normalizeParams` → `generateScene` → `Scene` → `renderScene(ctx, scene, pixelWidth)`.

## Testing

```bash
npm test
```

The Vitest suite (Node environment, no browser needed) covers:

- **Deterministic generation:** identical params produce deep-equal scenes for every preset, a locked fingerprint of the default artwork, independence from `Math.random`, equivalent seed spellings, stable per-stem streams as density changes, and bounds/finiteness of all geometry across every layout and format.
- **Rendering:** a recording mock context shows that identical scenes issue identical drawing commands, along with checks on the animation and ribbon helpers.
- **Seed parsing:** normalisation, whitespace and control characters, unicode, truncation, idempotence, and friendly random seeds.
- **Presets and palettes:** uniqueness, validity, layout coverage, apply/match behaviour and remix bounds.
- **URL serialisation:** round-trips, stable output, encoding of tricky seeds, defaults for missing fields, clamping of garbage input, and share-URL construction.
- **Export helpers:** dimensions for each orientation and safe filenames.

If you change the generative algorithm on purpose, the fingerprint snapshot in `tests/generate.test.ts` fails by design. Review the new look, then update it with `npx vitest run -u`.

## Continuous integration

`.github/workflows/ci.yml` runs on every pull request and every push to `main`. It installs with `npm ci`, then runs lint, typecheck, tests and the production build, and uploads `dist/` as a workflow artifact.

## Releasing

Releases are tag-driven through `.github/workflows/release.yml`:

1. Make sure `version` in `package.json` matches the release (it is `0.1.0` initially), and that `main` is green.
2. Tag and push:

   ```bash
   git tag v0.1.0
   ```

   ```bash
   git push origin v0.1.0
   ```

3. The workflow checks that the tag matches `package.json`, runs every check, builds the app, zips `dist/` into `signal-garden-v0.1.0.zip` with a `.sha256` checksum, and attaches both to a GitHub Release with generated notes.

To deploy, unzip the release asset onto any static host.

## License

[MIT](LICENSE)
