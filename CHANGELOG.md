# Changelog

## 1.0.0 (2026-12-21)

First public release, online at <https://mahmooodsaeed.github.io/drivetrace/>.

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
