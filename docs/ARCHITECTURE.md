# How DriveTrace works

DriveTrace is a single file, `viewer/index.html`: HTML, CSS and plain JavaScript, with no dependencies and no build step. Everything happens in the browser.

## Flow

```
File ─► parseBrc / parseCsv ─► finish() ─► load() ─► readouts · checks · charts · table · fault codes
```

1. **`openFile`** reads the file into an `ArrayBuffer`. A file whose header string is `CARSCANNERRECORD` goes to `parseBrc`; anything else is decoded as UTF-8 text and goes to `parseCsv`.
2. Both parsers return the same shape: `{meta, app, sensors: [{id, name, unit, t: [...], v: [...]}]}`, with `t` in seconds from the start of the trip and `meta.startMs` as the start time when the file has one.
3. **`finish`** sorts readings by time, converts units (see below), and works out each sensor's minimum, maximum, mean, median and robust chart limits, weighting each point by the rows it stands for.
4. **`load`** stores the result in `D` and renders every section.

## The `.brc` format

Car Scanner ELM OBD2 recordings ("CARSCANNERRECORD" version 2), worked out from real recordings. Little-endian, with .NET `BinaryWriter` strings (a 7-bit length prefix, then UTF-8 bytes).

| Part | Layout |
|---|---|
| Header | string `CARSCANNERRECORD`, int32 version, 1 byte, strings for the car's name in Car Scanner ("My car" by default), the connection profile and the adapter, int64 .NET ticks for the start time |
| Sensor definition | int32 `0x00D56190`, int32 sensor id, string name, string short name, int32 unit code |
| Reading | int32 `0x01274350`, float64 seconds from start, int32 sensor id, float64 value |

- The start time is .NET ticks with the top two bits masked off: `ms = (ticks − 621355968000000000) / 10000`. It's the phone's local time, so DriveTrace reads it with UTC getters to show the time the driver saw.
- Unit codes seen so far: 0 none, 1 km/h, 3 km, 5 kPa, 6 rpm, 7 °, 8 g/s, 10 V, 12 L/h, 14 %, 15 °C, 19 mA, 20 m, 22 L/100 km, 24 L, 43 m/s², 45 hp, 46 kW. Sensors with an unknown code get a unit guessed from their name. "Engine RPM x1000" uses code 6 but its values are in thousands, so it is labelled ×1000 rpm.
- Some profiles define two sensors with the same name (the 2006–2009 Toyota profile reads the wide-range oxygen sensor ratio twice); the second is shown as "Name (2)".
- Bytes that match neither tag are skipped and counted. The health check mentions them if there are more than 64.

## CSV files

`parseCsv` handles two shapes:

- **Long:** one reading per row, with columns named like `SECONDS`, `PID` or `NAME`, `VALUE` and `UNITS` (Car Scanner's long export).
- **Wide:** one row per moment and one column per sensor (Car Scanner's wide export, Torque Pro, OBDLink, OBD Fusion, DriveTrace's own export).

**Separator:** whichever of comma, semicolon or tab splits the header row into the most columns. With a semicolon or tab, a comma in a number is read as the decimal point.

**Time column:** `seconds`, `time`, `time_s` and similar first, then Torque's `Device Time` (the phone's clock, preferred over `GPS Time`), then `timestamp`, `date/time` and similar, then the first column. `(ms)` and `(min)` in the header scale the values. `timeReader` accepts:

| Kind | Examples |
|---|---|
| Seconds from the start | `12.5`, `12,5` |
| Clock time | `17:05:40.041`, `5:05:40 PM` (a trip past midnight rolls over to the next day) |
| Date and time | `2026-11-29 17:05:40`, `2026-11-29T12:05:40Z`, `29-Nov-2026 17:05:40.123`, `11/29/2026 5:05:40 PM`, `29.11.2026 17:05:40`, `Sun Nov 29 17:05:40 GMT+05:00 2026` |
| Unix epoch | seconds (above 10⁹) or milliseconds (above 10¹¹) |

Dates become local wall-clock time, the same convention as the `.brc` start time. Stamps with a time zone (`Z`, `+05:00`) and epoch numbers are shown in the computer's time zone. For `05/06/2026`, the first date in the file with a day above 12 settles day-first or month-first. Slashed dates default to month-first; dotted and dashed dates to day-first.

**Column names:** the last bracket in a header is the unit (`Engine RPM(rpm)`, `Speed (OBD)(km/h)`) unless it reads like a qualifier, such as `(calibrated)` or `(Measured)`. When two columns would end up with the same name, like Torque's `G(x)` and `G(y)`, both keep their full header. Time columns are never treated as sensors.

**Missing values:** empty cells, `-` and anything else that isn't a number are skipped. Exported CSVs repeat a value on every row until the next reading, so a run of the same value is stored as its first and last rows, plus one point every 10 seconds to keep the chart line unbroken, and the last row before any 5-second gap. Each stored point carries `c`, the number of rows it stands for, so the statistics, health checks and distance count every row of the file, exactly as if none had been dropped.

**App detection:** a file with both `Device Time` and `GPS Time` columns is from Torque Pro. A wide file whose first column is `time` holding clock times is from Car Scanner. The app's name labels the file and is used in the notes.

## Units

`normUnit` tidies unit spellings (`℃` → `°C`, `l` → `L`, `kpl` → `km/L`, a garbled degree sign → `°`). `finish` then applies `CONV`:

| From | To |
|---|---|
| mph, m/s | km/h |
| °F | °C |
| mi | km |
| ft | m |
| psi, inHg | kPa |
| gal | L |
| gal/h, gph | L/h |
| mpg (US) | km/L |
| lb/min | g/s |
| lb-ft | N·m |
| L/100 km | km/L |

## Trip figures

- **Distance:** the change in a trip distance sensor (`Distance travelled`, Torque's `Trip Distance`) or, failing that, vehicle speed integrated over time (`speedKm`). A step counts when its rows are less than 5 seconds apart on average, so steady cruising counts in full and recording gaps don't.
- **Fuel used:** the change in `Fuel used` (Torque: `Fuel used (trip)`). **Average consumption** is distance ÷ fuel.

## Health checks

Checks only run on sensors that are present, and most only count readings once the coolant is at 75 °C or more.

| Check | Rule |
|---|---|
| Coolant temperature | Problem at 110 °C or more, warning at 104 °C. A drop below 75 °C after warming up suggests a thermostat stuck open |
| Air-fuel mixture | AFR, or lambda when the median is under 3. Averages readings within 10% of 14.7 (or 1.0) while warm; a warning beyond ±3%. Readings below 8 AFR or 0.55 λ count as glitches |
| Fuel trims | Average once warm. Warning past ±10%; problem past ±20% for long term. Matches "fuel trim" and "fuel % trim" names, but not an oxygen sensor's own trim or commanded values |
| Engine not fully warm | When coolant never reaches 75 °C, a note names the checks that were skipped (fuel trims, idle speed, air-fuel mixture) |
| Idle speed | RPM above 300 while stopped and warm. High above 1,000, low below 550, unsteady when the spread passes ±80 rpm |
| Charging voltage | Control module (or adapter) voltage with the engine above 500 rpm. Low below 13 V, high above 15 V |
| Intake air temperature | Warning above 70 °C |
| Catalyst temperature | Warning above 900 °C |
| Check engine light | Any MIL, DTC-count or "distance/time with MIL on" sensor above zero |
| Recording gap | No readings for more than 30 seconds |

## Charts

- Each chart is a `<canvas>` drawn at the device's pixel ratio. The time axis is shared by every chart and the overview strip.
- When there are more readings than pixels, each pixel column is drawn as a min/max band with an average line (`plotSeries`), so short spikes stay visible.
- The y-axis uses robust limits: readings far outside the 0.2nd–99.8th percentile range are left off the scale and counted in an "off scale" note.
- `bindPointer` handles hover, drag-to-zoom and double-click. On touch screens, sliding reads values and only the overview strip zooms.
- Colours are read from CSS variables, so charts follow light and dark mode.

## Fault codes

`decode` finds codes like `P0171` in the text box. Generic codes are looked up in a built-in table of common SAE J2012 meanings. Every code also gets its system (P powertrain, C chassis, B body, U network), its area for powertrain codes, and a generic or maker-specific label from its second character.

## Storage

| Where | What |
|---|---|
| IndexedDB | The last file opened, for **Reopen** |
| `localStorage` `dt.mode` | Light or dark mode |
| `localStorage` `csv.sel` | The names of the charted sensors |

## Hosting

`viewer/` is the whole site. `tools/build-site.mjs` copies it with the link preview image (`docs/screenshots/social-preview.jpg`, served as `og-image.jpg` at 2400 × 1260, LinkedIn's 1.91:1 shape) and the logo, and adds a Content Security Policy. `.github/workflows/pages.yml` runs the parser tests, builds the site, runs the browser test on that build, and deploys it to GitHub Pages at <https://mahmooodsaeed.github.io/Drivetrace/>.

- `index.html` carries the search and link-preview tags: description, canonical URL, Open Graph and Twitter card, and `WebApplication` structured data.
- `manifest.webmanifest` and the icons (`tools/icons.mjs` renders them) give DriveTrace its name and icon when added to a phone's home screen.
- `sitemap.xml` lists the page for search engines.
- `sw.js`, the **service worker**, makes DriveTrace work offline and receives shared files. It saves the page, manifest and icons on install. The page itself is network-first, so updates arrive at once, with the saved copy used when offline. Its own files and Google Fonts are cache-first. `tools/build-site.mjs` stamps it with a version made from every file in the build, so each release replaces the saved copy.
- **Share menu (Android):** the manifest's `share_target` lists DriveTrace for `.brc` and CSV files. Android posts the shared file to `share-target`; the service worker keeps it in the `dt-share` cache and redirects to `?shared=1`, where the page opens it with the same code as Open File and then deletes it.
- The **Content Security Policy** (`tools/csp.mjs`) allows the page's inline scripts by their SHA-256 hashes, worked out from the built file, plus Google Fonts, the page's own images and its service worker (`worker-src 'self'`). Anything injected into the page can't run, and the page can't connect anywhere. It is added only to the built site, so `viewer/index.html` still opens straight from disk.

## Export

**Charted Sensors** and **All Sensors** write a CSV with one row per second of the current view: `time_s`, `clock`, then a column per sensor named `Name (unit)`. Each cell holds the latest reading at or before that second. **Copy as CSV** puts the same text on the clipboard. DriveTrace can open its own export.

Downloads use a `blob:` link. When `window.claude` exists (DriveTrace running as a Claude artifact, whose sandboxed frame blocks downloads), the file goes through Claude's download API instead. Nothing else in the page talks to a host.
