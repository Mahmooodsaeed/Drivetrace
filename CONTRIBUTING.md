# Contributing to DriveTrace

Thanks for helping! DriveTrace is deliberately simple: one HTML file with plain CSS and JavaScript, no framework, no dependencies and no build step. Please keep it that way.

## Run it locally

Open `viewer/index.html` in a browser, or run the preview server (Node.js 18 or newer):

```sh
node dev-server.mjs
```

Then open <http://localhost:5180/> and choose **Try a Sample Trip**.

## Before you open a pull request

1. **Run the tests:** `npm test` (CSV layouts, `.brc` files, damaged files, statistics) and `npm run test:browser` (the whole page in headless Chrome; needs Node 22+ and Chrome or Edge). Add a case when you add or change a file layout.
2. **Open a real file** of each kind you touched, plus the sample trip.
3. **Check both themes** (sun/moon button) and a **phone width** (about 390 px).
4. If the UI changed visibly, **regenerate the screenshots**:
   ```sh
   node tools/screenshots.mjs   # needs Node 22+ and Chrome or Edge; set CHROME=/path/to/chrome if needed
   ```
5. Add a line to `CHANGELOG.md`.

Every push and pull request runs the tests (`.github/workflows/tests.yml`). A push to `main` that changes `viewer/` is then published to <https://mahmooodsaeed.github.io/drivetrace/> by `.github/workflows/pages.yml`, which builds the site with `node tools/build-site.mjs` and runs the browser test on that exact build first. If you change the logo, run `node tools/icons.mjs` to update the app icons.

## Code notes

- Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) first.
- Parsers return `{meta, sensors: [{id, name, unit, t: [...], v: [...]}]}` with `t` in seconds from the start. `finish()` converts units and works out the statistics; everything else reads its output.
- New unit conversions go in `CONV`, and new unit spellings in `UNAME`.
- Colours come from the theme tokens at the top of the CSS. Don't hard-code a colour that should change with the theme.
- Escape anything that comes from a file with `esc()` before it goes into `innerHTML`.

## Adding a new app's file format

Open a [file format issue](https://github.com/Mahmooodsaeed/drivetrace/issues/new?template=file_format.md) with the app's name and the file's header row and first few data rows. That's usually enough to add it. Please remove GPS positions, VINs and anything else private first.

## Reporting bugs

Use the bug report template. Include your browser, the app that made the file, what you expected, and any message DriveTrace showed. Please **don't** attach a whole recording unless you're happy for it to be public: it can contain GPS positions and your car's details.
