<img src="store/icon/icon-512.png" width="96" alt="Zakkir icon">

# Zakkir for Firefox

Prayer times and azkar (Hisn al-Muslim) in your toolbar.

**[Get it on Firefox Add-ons](https://addons.mozilla.org/firefox/addon/zakkir-%D9%85%D9%88%D8%A7%D9%82%D9%8A%D8%AA-%D8%A7%D9%84%D8%B5%D9%84%D8%A7%D8%A9-%D9%88%D8%A3%D8%B0%D9%83%D8%A7%D8%B1/)** (Firefox 142 or later)

![Three Zakkir popups: Ink, Daylight and Line](store/screenshots/1-popup.png)

## What it does

- **Prayer times**, worked out on your computer, so they work offline.
- **Azkar** in eight sets. Counts are remembered, and in the Ink look long sets come in short parts.
- **Five looks**: Ink, Daylight, Flood, Line and Grove. Classic is still there too.
- **Alerts** before prayer, at adhan and at iqama, all optional.
- **Month timetable** with Mondays, Thursdays and white days marked.
- **Sidebar and full page**, for reading while you browse.

## Screenshots

| | |
| :---: | :---: |
| ![Reading azkar](store/screenshots/2-azkar.png) | ![The five looks](store/screenshots/3-looks.png) |
| ![Ink colours](store/screenshots/4-colours.png) | ![Daylight through the day](store/screenshots/5-daylight.png) |
| ![Month timetable](store/screenshots/6-month.png) | ![Place and alert settings](store/screenshots/7-settings.png) |

![Full page view](store/screenshots/8-full-page.png)

## Privacy

No account, ads, analytics or servers. Settings, location and counts stay in your browser. The only request Zakkir sends is the map's place search (OpenStreetMap), and Firefox asks you first.

## Development

There is no build step. Open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on**, and pick `manifest.json`.

```bash
node --test looks/text.test.cjs looks/times.test.cjs notification-scheduler.test.cjs
```

Store images and text are in [`store/`](store/listing.md).

This branch holds only the Firefox extension. The Android app is on [`zakkir-android`](https://github.com/mohamedsameh20/Zakkir/tree/zakkir-android) and the desktop app is on [`main`](https://github.com/mohamedsameh20/Zakkir/tree/main).
