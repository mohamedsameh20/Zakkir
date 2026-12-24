<img src="Screenshots/zakkir-icon.png" width="96" alt="Zakkir icon">

# Zakkir

Prayer times and azkar (Hisn al-Muslim) for Firefox, Android and the desktop.

| Version | Get it | Code |
| --- | --- | --- |
| **Firefox** | [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/zakkir-%D9%85%D9%88%D8%A7%D9%82%D9%8A%D8%AA-%D8%A7%D9%84%D8%B5%D9%84%D8%A7%D8%A9-%D9%88%D8%A3%D8%B0%D9%83%D8%A7%D8%B1/) | [`zakkir-firefox`](https://github.com/mohamedsameh20/Zakkir/tree/zakkir-firefox) |
| **Android** | Build from source | [`zakkir-android`](https://github.com/mohamedsameh20/Zakkir/tree/zakkir-android) |
| **Desktop** | [Downloads below](#download) | `main` (this branch) |

## Zakkir for Firefox

![Three Zakkir popups: Ink, Daylight and Line](Screenshots/Firefox/1-popup.png)

| | |
| :---: | :---: |
| ![Reading azkar](Screenshots/Firefox/2-azkar.png) | ![The five looks](Screenshots/Firefox/3-looks.png) |
| ![Ink colours](Screenshots/Firefox/4-colours.png) | ![Daylight through the day](Screenshots/Firefox/5-daylight.png) |
| ![Month timetable](Screenshots/Firefox/6-month.png) | ![Place and alert settings](Screenshots/Firefox/7-settings.png) |

![Full page view](Screenshots/Firefox/8-full-page.png)

## Zakkir Desktop

A lightweight, always-on-top desktop app for **prayer times** and **Azkar** (Hisn al-Muslim), built with Electron.

Prayer times come live from [Aladhan](https://aladhan.com); Azkar are bundled locally so the app works offline.

## Download

| Platform         | Download                                                                                                                           | Install                                                     |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Windows          | [Zakkir-Setup-1.4.0.exe](https://github.com/mohamedsameh20/Zakkir/releases/download/v1.4.0/Zakkir-Setup-1.4.0.exe)                 | Run the installer                                           |
| Debian / Ubuntu  | [zakkir-desktop_1.4.0_amd64.deb](https://github.com/mohamedsameh20/Zakkir/releases/download/v1.4.0/zakkir-desktop_1.4.0_amd64.deb) | `sudo dpkg -i zakkir-desktop_1.4.0_amd64.deb`               |
| Linux (AppImage) | [Zakkir-1.4.0.AppImage](https://github.com/mohamedsameh20/Zakkir/releases/download/v1.4.0/Zakkir-1.4.0.AppImage)                   | `chmod +x Zakkir-1.4.0.AppImage && ./Zakkir-1.4.0.AppImage` |

## Features

- **Prayer times** with a live next-prayer countdown and progress toward the next prayer.
- **Azkar library** with 8 categories, auto-switching between Morning and Evening collections.
- **Arabic-first reading** — 10 locally bundled fonts (Scheherazade, Amiri, Lateef, Cairo, and more), adjustable size, and separate rendering for opening basmala/istiadhah formulas.
- **70+ visual themes** including Frutiger Aero, Liquid Glass, Neobrutalist, and full dark counterparts for each family.
- **Accent palettes** — a large palette set that recolors any theme in place.
- **Tabbed settings** (General / Notifications / Reading / Appearance / Window) that switch in place without re-rendering or stuttering.
- **Prayer timeline notifications** — master switch plus independent *before*, *at*, and *after* athan reminders, per-prayer selection, reminder sounds, and a plain-language summary.
- **Flexible location** — GPS detection, embedded Leaflet map picker, city presets, or manual coordinates.
- **Always-on-top** frameless window with native controls; resizable from the Window section.
- **Offline-first** — fonts, azkar, sounds, and the map are all bundled locally.

## Screenshots

### Home

|                  Default (Frutiger Aero)                  |                  Frutiger Twilight (Dark)                  |
| :-------------------------------------------------------: | :--------------------------------------------------------: |
| ![Home Frutiger](Screenshots/Home_Frutiger.png) | ![Home Frutiger Dark](Screenshots/Home_Frutiger_Dark.png) |

### Settings

|                     General                      |                   Notifications                    |
| :----------------------------------------------: | :------------------------------------------------: |
| ![Settings General](Screenshots/Settings_General.png) | ![Settings Notifications](Screenshots/Settings_Notifications.png) |

|                       Reading                       |                      Appearance                       |
| :-------------------------------------------------: | :---------------------------------------------------: |
| ![Settings Reading](Screenshots/Settings_Reading.png) | ![Settings Appearance](Screenshots/Settings_Appearance.png) |

|                      Window                      |
| :----------------------------------------------: |
| ![Settings Window](Screenshots/Settings_Window.png) |

## Development

```bash
npm install        # install dependencies
npm start          # run the app
npm test           # run the Playwright + Electron end-to-end suite
npm run pack       # build an unpacked app
npm run dist       # build distributable packages (AppImage, deb, NSIS)
```

The end-to-end suite launches the app with a temporary settings profile so every test starts from a clean, first-run state (including the default Frutiger Aero theme).

## Tech Stack

- **Electron** — desktop shell, frameless window, native notifications, IPC storage.
- **Playwright** — Electron end-to-end testing.
- **Leaflet** — embedded map picker (OpenStreetMap tiles).
- **Aladhan API** — live prayer times.

## License

MIT
