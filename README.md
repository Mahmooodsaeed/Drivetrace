<div align="center">

<img src="docs/logo.svg" width="72" height="72" alt="DriveTrace logo">

# DriveTrace

**A free OBD2 log viewer that runs in your browser.**<br>
Open a Car Scanner `.brc` recording or a CSV log from Torque Pro, OBDLink or OBD Fusion, and see every sensor as a chart, an engine health check, trip figures and a fault code decoder.

### [▶ Open DriveTrace](https://mahmooodsaeed.github.io/drivetrace/)

[Features](#features) · [Screenshots](#screenshots) · [Use it](#use-it) · [Supported apps](#supported-apps-and-files) · [FAQ](#faq) · [Support](#-support)

[![Open DriveTrace](https://img.shields.io/badge/open-DriveTrace-34d399)](https://mahmooodsaeed.github.io/drivetrace/)
![License: MIT](https://img.shields.io/badge/license-MIT-34d399)
![No build step](https://img.shields.io/badge/build-none-5ab8ff)
![Dependencies: 0](https://img.shields.io/badge/dependencies-0-f3b54a)
![Files stay on your device](https://img.shields.io/badge/uploads-none-ff4f00)
[![Buy me a coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-Patreon-6B4F3A?logo=patreon&logoColor=white)](https://www.patreon.com/Moodisaeed/posts/buy-me-coffee-177606544)

<img src="docs/screenshots/hero-dark.webp" alt="DriveTrace showing a trip's duration, distance, fuel used, average consumption in km/L, top speed, RPM and coolant, above a vehicle speed chart with a crosshair readout" width="100%">

</div>

DriveTrace is an **OBD2 data log viewer and analyser** for trips recorded with an ELM327 adapter and a phone app. Drop in a recording and it charts every sensor on one timeline, checks the engine's health (coolant temperature, air-fuel mixture, fuel trims, idle speed, charging voltage and more), works out distance, fuel used and **average consumption in km/L**, and explains **OBD2 fault codes (DTCs)**.

It's the easy way to **open a Car Scanner `.brc` file on a computer**: the app's own recording format is decoded directly, with no export step. Torque Pro, OBDLink and OBD Fusion CSV logs work too.

**[Open DriveTrace](https://mahmooodsaeed.github.io/drivetrace/)** on a computer or phone. It's one HTML file. There's no install, no account and no upload: your recordings are read in the browser and never leave your device.

## Features

**Open your recordings**
- **Car Scanner ELM OBD2** `.brc` recordings, decoded directly, including the car profile, adapter and start time. Car Scanner's CSV exports work too.
- **Torque Pro** `trackLog` CSVs, **OBDLink** and **OBD Fusion** CSV logs, and most other CSVs with one column per sensor.
- Time as seconds, clock times or full dates and times, in US, European or ISO formats. Day-first or month-first is worked out from the file.
- **US units converted to metric** automatically: mph, °F, miles, psi, gallons, MPG and more.
- Drag a file onto the page or choose **Open File**. **Reopen** brings back the last file in one click.

**Trip figures**
- Duration, distance, fuel used, **average consumption in km/L**, top speed, highest RPM and peak coolant temperature.
- L/100 km and MPG sensors are shown as km/L.

**Engine health check**
- **Coolant temperature:** overheating, running hot, warm-up time, and a thermostat stuck open.
- **Air-fuel mixture:** average AFR or lambda while the engine controls the mix, lean or rich, with sensor glitches ignored.
- **Fuel trims:** short and long term, flagged when they pass ±10% or ±20%, with likely causes.
- **Idle speed:** high, low or unsteady warm idle.
- **Charging voltage:** battery and alternator check with the engine running.
- **Intake air** and **catalyst temperature**, **check engine light** signals, **recording gaps** and the sensors worth adding next time.

**Charts**
- Every sensor on a shared timeline, with a **synced crosshair** that reads every chart at once.
- **Drag to zoom**, double-click to zoom out, zoom and pan buttons, and a whole-trip **overview strip**.
- Dense data drawn as a min/max band with an average line, so spikes don't hide.
- Rare extreme readings are kept off the scale so the normal range stays readable.
- Search sensors, or chart the **Key Sensors** in one click.

**Fault code decoder**
- Paste codes from your app's fault codes screen, such as `P0171 P0420`.
- Plain-English meanings for common generic codes, plus the system, the area and whether a code is generic or **maker-specific**.

**All sensors and export**
- A table of every sensor with its unit, reading count, minimum, average and maximum. Tick a row to chart it.
- **Download CSV** of the charted sensors or all of them, one row per second, ready for Excel or Google Sheets. Or **Copy as CSV**.

**Everything else**
- **Light and dark mode**, remembered between visits.
- **Works on phones:** slide along a chart to read values.
- **Install it like an app:** add it to your home screen and it opens full screen and **works offline**. On Android it also appears in the **Share** menu, so Car Scanner can send a recording straight to it.
- **Private by design:** files are read on your device and never uploaded. No analytics, no tracking.

## Screenshots

| Trip figures and health check | Light mode |
|---|---|
| <img src="docs/screenshots/overview-dark.webp" alt="Trip figures and the engine health check with coolant, air-fuel mixture, fuel trims, idle and charging voltage all passing"> | <img src="docs/screenshots/overview-light.webp" alt="The same trip overview in light mode"> |
| **Charts with a synced crosshair** | **Zoomed in to six minutes** |
| <img src="docs/screenshots/charts-dark.webp" alt="Charts of vehicle speed, engine RPM and coolant temperature with the sensor picker and the overview strip"> | <img src="docs/screenshots/zoom-light.webp" alt="Charts zoomed in, with the zoomed range highlighted on the overview strip"> |
| **Fault code decoder** | **All sensors table** |
| <img src="docs/screenshots/fault-codes-dark.webp" alt="Fault codes P0171, P0420, P0302, P1349 and U0100 decoded with system, area and generic or maker-specific"> | <img src="docs/screenshots/sensors-light.webp" alt="Table of every sensor with unit, reading count, minimum, average and maximum, and tick boxes to chart it"> |

**On a phone**

<p>
<img src="docs/screenshots/mobile-overview.webp" width="24%" alt="Trip figures on a phone">
<img src="docs/screenshots/mobile-charts.webp" width="24%" alt="Charts on a phone with a value read by touch">
<img src="docs/screenshots/mobile-sensors-picker.webp" width="24%" alt="Sensor picker on a phone">
<img src="docs/screenshots/mobile-fault-codes.webp" width="24%" alt="Fault code decoder on a phone">
</p>

> The screenshots use DriveTrace's built-in **sample trip**, which is made-up data. Regenerate them with `node tools/screenshots.mjs`.

## Use it

1. Open **<https://mahmooodsaeed.github.io/drivetrace/>** in Chrome, Edge, Firefox or Safari.
2. Choose **Open File** or drop a recording on the page. No file to hand? Choose **Try a Sample Trip**.

**On a phone:** open the same link and choose **Install app** or **Add to Home screen** (Chrome's ⋮ menu, or Safari's Share menu). DriveTrace then opens from its own icon and works offline. Open a recording with **Open File**, or on Android share it to DriveTrace from another app (see below).

**Offline or on your own computer:** download the repository (Code → Download ZIP, or `git clone https://github.com/Mahmooodsaeed/drivetrace.git`) and open `viewer/index.html`. Or run `node dev-server.mjs` (Node.js 18 or newer) and open <http://localhost:5180/>.

### Getting a recording out of your app

- **Car Scanner ELM OBD2:** turn on data recording, drive, then disconnect to save the file. In the recordings list, share the recording as **BRC** (best) or **CSV**: long-press it on Android, or swipe it and choose More → Share on iPhone. On Android, once DriveTrace is installed, pick **DriveTrace** in the Share menu and the recording opens straight away. Otherwise send it to yourself by email, Google Drive or another cloud service.
- **Torque Pro:** turn on logging to a file in Torque's data logging settings. Each trip is saved as `trackLog-….csv`, which you can copy from the phone or share from the app.
- **OBDLink:** CSV logs are under Logs → Files; tap a trip and choose Share. A binary data log can be converted to CSV with its Share button.
- **OBD Fusion:** turn on CSV logging, then share the file from the app's logs.

### Command line: convert `.brc` to CSV

`parse_brc.py` (Python 3, no packages needed) prints a summary of every sensor in a recording and can write all readings to a CSV:

```sh
python parse_brc.py "2026-11-29 17-05-40.brc" readings.csv
```

## Supported apps and files

| App | File | Notes |
|---|---|---|
| [Car Scanner ELM OBD2](https://www.carscanner.info/) | `.brc` recording | Full detail, including the car profile, adapter and start time |
| Car Scanner ELM OBD2 | `.csv` export | Wide (a `time` column and one column per sensor) or long (`SECONDS;PID;VALUE;UNITS`) |
| Torque Pro | `trackLog-….csv` | Reads the `Device Time` stamps; `-` cells count as no reading |
| OBDLink, OBD Fusion | CSV log | Time in seconds or as a full date and time |
| Other apps | CSV | One column per sensor plus a time column. Comma, semicolon or tab separated |

Time stamps can be ISO (`2026-11-29 17:05:40`), `29-Nov-2026 17:05:40.123`, `11/29/2026 5:05:40 PM`, `29.11.2026 17:05:40` or Unix epoch numbers.

**Unit conversions:** mph and m/s to km/h, °F to °C, miles to km, feet to metres, psi and inHg to kPa, gallons to litres, MPG (US) to km/L, lb/min to g/s and lb-ft to N·m. L/100 km is shown as km/L.

**Which OBD2 adapter?** DriveTrace reads the app's file, so any adapter your app works with is fine: ELM327-compatible Bluetooth, Bluetooth LE or Wi-Fi adapters such as the OBDLink MX+ and CX, vLinker and Vgate iCar Pro.

> The Torque Pro, OBDLink and OBD Fusion layouts were built from the apps' documentation and are covered by tests with sample files. If one of your logs doesn't open, please [open a file format issue](https://github.com/Mahmooodsaeed/drivetrace/issues/new?template=file_format.md) with the file's first few lines.

## FAQ

**How do I open a `.brc` file on my computer?**
Open [DriveTrace](https://mahmooodsaeed.github.io/drivetrace/) and drop the `.brc` file on the page. A `.brc` file is a Car Scanner ELM OBD2 recording: a binary file that normally only the app can read. DriveTrace decodes it in the browser. The layout is documented in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#the-brc-format).

**Can I convert a `.brc` file to CSV or Excel?**
Yes. Open it in DriveTrace and use **Export → All Sensors** for a CSV with one row per second, or run `parse_brc.py` to get every reading.

**Does DriveTrace read fault codes from my car?**
No. It reads files, and trip recordings hold sensor readings, not fault codes. Read the codes in your OBD2 app, then paste them into the **Fault Codes** box to see what each one means.

**Are my recordings uploaded anywhere?**
No. Files are read in your browser and never leave your device. The page itself is served by GitHub Pages, and the only other thing loaded from the internet is the Barlow font from Google Fonts. There's no analytics and no tracking.

**Why does the health check say a sensor is "Not in this recording"?**
Your app only records the sensors you choose. Add engine RPM, fuel trims, coolant temperature, control module voltage and intake air temperature to the recorded sensors for a full check next time.

**Which cars does it work with?**
Any car your OBD2 app can read: petrol cars sold in the US since 1996 and in the EU since 2001, diesels since 2004, and many others. What you see depends on the sensors your car reports.

**Why km/L?**
DriveTrace shows fuel consumption as kilometres per litre and converts L/100 km and US MPG sensors to it, so trips from different apps compare directly.

**Does it work offline?**
Yes. Once you've opened DriveTrace, the browser keeps a copy, so it opens and works with no connection, installed or not. You can also download the repository and open `viewer/index.html` straight from disk.

## Project layout

```
viewer/                 the site published to GitHub Pages
  index.html            the whole app: parsers, charts, health checks and fault code decoder
  manifest.webmanifest  name, icons and Share menu entry for the installed app
  sw.js                 service worker: offline copy and files shared from other apps
  sitemap.xml           for search engines
parse_brc.py            command-line .brc reader and CSV converter
dev-server.mjs          local preview at http://localhost:5180/
tests/                  CSV layouts, .brc files, damaged files and statistics (npm test),
                        and a headless Chrome test of the whole page (npm run test:browser)
tools/screenshots.mjs   regenerates the README screenshots (headless Chrome)
tools/icons.mjs         regenerates the app icons in viewer/
tools/build-site.mjs    builds the GitHub Pages site, with its Content Security Policy
.github/workflows/      runs the tests on every push, and deploys viewer/ to GitHub Pages
docs/                   screenshots, logo and architecture notes
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how it works and the `.brc` format, and [CONTRIBUTING.md](CONTRIBUTING.md) to help out.

## Troubleshooting

- **"No readings were found in it"**: the file isn't a layout DriveTrace knows yet. Please [open a file format issue](https://github.com/Mahmooodsaeed/drivetrace/issues/new?template=file_format.md) with the header row and a few data rows. Remove anything private, such as GPS positions.
- **Times are a few hours off**: logs with Unix epoch or `Z` time stamps are shown in your computer's time zone. Open the file on a computer set to the zone where you drove.
- **Day and month look swapped**: DriveTrace picks day-first or month-first from the first date with a day above 12. If every day in the file is 12 or lower, slashed dates are read month-first.
- **A US unit wasn't converted**: please open an issue with the column name, for example `Fuel rate (gal/hr)`.

## ☕ Support

If DriveTrace saved you time, you can [buy me a coffee](https://www.patreon.com/Moodisaeed/posts/buy-me-coffee-177606544). It's a one-time tip on Patreon, no subscription.

[![Buy me a coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-Patreon-6B4F3A?style=for-the-badge&logo=patreon&logoColor=white)](https://www.patreon.com/Moodisaeed/posts/buy-me-coffee-177606544)

## Credits

- Typeface: [Barlow](https://github.com/jpt/barlow) by Jeremy Tribby (SIL Open Font License).
- Fault code descriptions are the standard generic meanings defined for OBD2 (SAE J2012).
- DriveTrace is an independent project. It is not affiliated with Car Scanner ELM OBD2, Torque Pro, OBDLink, OBD Fusion or their developers.

## License

[MIT](LICENSE) © 2026 Mahmood Saeed

<sub>Keywords: OBD2 log viewer, OBD-II data log analyser, Car Scanner ELM OBD2 .brc file, open BRC file on PC, BRC to CSV converter, Torque Pro log viewer, trackLog CSV, OBDLink CSV viewer, OBD Fusion log viewer, ELM327 data logging, car diagnostics, engine health check, fuel trim analysis, air-fuel ratio, DTC decoder, check engine light codes, fuel consumption km/L, vehicle telemetry charts.</sub>
