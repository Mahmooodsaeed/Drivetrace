# DriveTrace – OBD2 Log Viewer

A single-page viewer for OBD2 trip recordings. Open a `.brc` recording or `.csv` export from the **Car Scanner ELM OBD2** app, or a `.csv` log from **Torque Pro**, **OBDLink**, **OBD Fusion** or a similar app, and get:

- **Trip figures:** duration, distance, fuel used, average consumption (km/L), top speed and peak coolant temperature.
- **Health check:** automatic checks for overheating, air-fuel mixture, fuel trims, idle speed, charging voltage, intake air temperature, check engine light signals and recording gaps.
- **Charts:** every sensor on a shared timeline, with zoom, hover or touch readouts and a whole-trip overview strip.
- **Fault code decoder:** paste codes from the app's Fault Codes screen to see what each one means.
- **All sensors table and CSV export:** min, average and max per sensor, and one row per second for Excel.

Files are read in the browser and never uploaded. Light and dark mode, and works on phones.

Not affiliated with Car Scanner, Torque Pro, OBDLink, OBD Fusion or their developers.

## Supported files

| Source | File | Notes |
| --- | --- | --- |
| Car Scanner ELM OBD2 | `.brc` recording | Full detail, including the car profile, adapter and start time |
| Car Scanner ELM OBD2 | `.csv` export | Wide (a `time` column and one column per sensor) or long (`SECONDS;PID;VALUE;UNITS`) |
| Torque Pro | `trackLog-….csv` | Reads the `Device Time` stamps; `-` cells count as no reading |
| OBDLink, OBD Fusion | CSV log | Time in seconds or as a full date and time. Convert a binary data log to CSV in the app first (Share) |
| Other apps | CSV | One column per sensor with a time column in seconds, `HH:MM:SS` or a date and time. Comma, semicolon or tab separated |

Time stamps can be ISO (`2026-11-29 17:05:40`), `29-Nov-2026 17:05:40.123`, `11/29/2026 5:05:40 PM` or `29.11.2026 17:05:40` (day or month first is worked out from the file), or Unix epoch numbers.

US units are converted to metric so the trip figures and health checks read them: mph and m/s to km/h, °F to °C, miles to km, feet to m, psi and inHg to kPa, gallons to litres, MPG (US) to km/L, lb/min to g/s and lb-ft to N·m. L/100 km is shown as km/L.

The Torque Pro, OBDLink and OBD Fusion layouts were built from their documentation and tested with sample files, not real exports, since none of these apps publishes its exact column names.

## Use it

Open `viewer/index.html` in a browser, then drop a recording or CSV log on the page or choose **Open File**. No install or build step is needed.

## Python scripts

- `parse_brc.py` reads a `.brc` recording and prints a summary of every sensor. Pass a second path to write all readings to a CSV:

  ```
  python parse_brc.py "recording.brc" readings.csv
  ```

- `make_report.py` builds a static HTML trip report from a recording (the first, one-off report for the 29 Nov 2026 trip):

  ```
  python make_report.py "recording.brc" trip-report.html
  ```

## The `.brc` format

Worked out from real recordings. Little-endian, with .NET-style length-prefixed UTF-8 strings.

| Part | Layout |
| --- | --- |
| Header | string `CARSCANNERRECORD`, int32 version, 1 byte, strings for profile, car profile and adapter, int64 .NET ticks for the start time |
| Sensor definition | int32 `0x00D56190`, int32 sensor id, string name, string short name, int32 unit code |
| Reading | int32 `0x01274350`, float64 seconds from start, int32 sensor id, float64 value |

Unit codes seen so far: 0 none, 1 km/h, 3 km, 8 g/s, 10 V, 12 L/h, 14 %, 15 °C, 20 m, 22 L/100 km, 24 L, 43 m/s², 45 hp, 46 kW.

The app's CSV export is wide: a `time` column with clock times (`HH:MM:SS.mmm`) and one column per sensor named `Name (unit)`, in the units set in the app.

## Data files

Recordings, CSV exports and generated reports are personal car data, so `.gitignore` keeps `*.brc`, `*.csv` and `trip-report.html` out of the repository.
