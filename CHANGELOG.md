# Changelog

## 1.1.1 (2026-12-28)

Fixes from a recording made with Car Scanner's "Toyota OBD-II / EOBD ~2006-2009 CAN + extra sensors" profile.

- **Fuel trims:** sensors named "Short term fuel % trim - Bank 1" are now checked and charted. Before, the health check skipped them and Key Sensors charted the rear oxygen sensor's own trim instead.
- **Cold engine:** when coolant never reaches 75 °C, the health check says which checks it skipped (fuel trims, idle speed, air-fuel mixture) instead of leaving them out silently.
- **Car name:** the name you give your car in Car Scanner, such as "Altis 1.6", is shown next to the profile. The default "My car" is hidden. The header's first two strings were swapped before.
- **Units:** pressure (kPa), RPM, timing advance (°) and oxygen sensor current (mA) codes are recognised, and "Engine RPM x1000" is labelled ×1000 rpm.
- **Repeated names:** a profile that reads the same value twice under one name shows the second as "Name (2)".
- **Trip figures:** a top speed of 0 and fuel used that rounds to 0.0 L are no longer shown.

## 1.1.0 (2026-12-25)

- **Works offline:** a service worker keeps a copy of DriveTrace, so once you've opened it, it opens and works with no connection.
- **Android Share menu:** installed DriveTrace appears when you share a `.brc` or CSV file, so Car Scanner can send a recording straight to it. The file stays on your phone.
- Tests cover installing the service worker, a shared file arriving, and the page working with the server switched off.

## 1.0.3 (2026-12-21)

- **Link previews:** the image shown when the site is shared is now the light opening screen, at 2400 × 1260 (LinkedIn's shape) with the content filling the frame, served as `og-image.jpg`.
- **Opening screen:** the heading is now "Visualize Your Car Data".
- **Footer:** what DriveTrace is and isn't affiliated with, links to the source, how it works, privacy and problem reports, a Buy Me a Coffee button and the author's LinkedIn.

## 1.0.2 (2026-12-21)

- **Phones: All Sensors cards.** Each sensor is now a compact card with proper inner spacing: its name, then the unit and reading count, then Min, Average and Max side by side, lined up under the name. Before, the labels sat against the card's edge and each sensor took six rows.

## 1.0.1 (2026-12-21)

- **Fixed: CSV averages.** Runs of repeated values are stored compactly, and averages, medians and the health checks used to count each stored point once, which could skew them. For example, ten readings of 0 and one of 100 averaged 33.3 instead of 9.1. Every row of the file now counts.
- **Fixed: distance from speed.** In a CSV without a distance sensor, steady cruising of 5 seconds or more could be left out of the trip distance. It now counts in full, while real recording gaps are still skipped.
- **Security:** the online version sends a Content Security Policy that only lets DriveTrace's own scripts run.
- **Accessibility:** the page header is a standard `<header>` landmark.
- **Removed** a Claude-only script that kept form text across reloads. The Claude download fallback stays, and is documented.
- **Tests:** `.brc` files, damaged files, statistics and distance, plus a headless Chrome test of the whole page, run on every push and before every deploy.

## 1.0.0 (2026-12-21)

First public release, online at <https://mahmooodsaeed.github.io/Drivetrace/>.

- **Files:** Car Scanner ELM OBD2 `.brc` recordings decoded directly, Car Scanner CSV exports (wide and long), Torque Pro `trackLog` CSVs, OBDLink and OBD Fusion CSV logs, and other CSVs with one column per sensor.
- **Time stamps:** seconds, clock times, ISO, `29-Nov-2026 17:05:40.123`, US dates with AM/PM, European dotted dates and Unix epoch numbers, with day-first or month-first worked out from the file.
- **Units:** US units converted to metric (mph, m/s, °F, miles, feet, psi, inHg, gallons, MPG, lb/min, lb-ft), and L/100 km shown as km/L.
- **Trip figures:** duration, distance, fuel used, average consumption in km/L, top speed, highest RPM and peak coolant.
- **Health check:** coolant temperature, air-fuel mixture, fuel trims, idle speed, charging voltage, intake air and catalyst temperature, check engine light signals, recording gaps and missing sensors.
- **Charts:** shared timeline, synced crosshair, drag to zoom, overview strip, min/max bands for dense data and off-scale handling for extreme readings.
- **Fault code decoder:** meanings, system and area for generic codes, and maker-specific codes flagged.
- **All sensors table** with tick boxes, and **CSV export** of charted or all sensors.
- **Sample trip**, light and dark mode, phone layout with touch readouts, and Reopen for the last file.
- **Website:** GitHub Pages deploy, search and link-preview tags, and home screen icons.
- `parse_brc.py` command-line `.brc` reader and CSV converter.
