# Text to paste on addons.mozilla.org

## Images

- Icon: `icon/icon-128.png` (`icon/icon-512.png` is the large version, for anywhere else)
- Screenshots, in this order, all 1280x800:

| File | Caption |
| --- | --- |
| `screenshots/1-popup.png` | Prayer times and azkar, one click away. |
| `screenshots/2-azkar.png` | One dhikr, one button. Large text, in short parts. |
| `screenshots/3-looks.png` | Five new looks, or keep Classic. |
| `screenshots/4-colours.png` | Ink comes in 12 colours. |
| `screenshots/5-daylight.png` | Prayer times under your own sky, even offline. |
| `screenshots/6-month.png` | The whole month at a glance, with Sunnah fasts marked. |
| `screenshots/7-settings.png` | Pick your city, and get alerts for adhan and iqama. |
| `screenshots/8-full-page.png` | A full page view of the day. |

`github-social-preview.png` is for GitHub: repository Settings, General, Social preview.

## Description

Zakkir puts prayer times and daily azkar (Hisn al-Muslim) in your Firefox toolbar.

- Prayer times worked out on your computer, so they work offline. Several calculation methods, and Standard or Hanafi Asr.
- Morning, evening, sleep, waking and after-prayer azkar, tasbih, and duas from the Quran and the prophets.
- Counts are remembered, so you can stop and come back.
- Five looks (Ink, Daylight, Flood, Line and Grove), plus Classic with its own themes.
- Several Arabic fonts, adjustable text size, and vowel marks on or off.
- Optional alerts before prayer, at adhan and at iqama.
- A month timetable with Sunnah fasting days marked.
- A sidebar and a full page, for reading while you browse.

No account, ads or analytics. Only the map's place search goes online, and Firefox asks you first.

## Release notes for v2.1.1

- Fixed the full page, which opened without its sky and prayer times.

- إصلاح الصفحة الكاملة التي كانت تفتح دون السماء ومواقيت الصلاة.

## Release notes for v2.1, if you publish it straight after v1.52: use the v2.0 notes below plus these lines

- A new icon, and a fifth new look called Ink, with 12 colour themes.
- Simpler reading in Ink: the whole dhikr in large text, and one button.
- Long sets come in short parts of a few minutes, so they're easier to finish.
- One minute: a few short adhkar when you don't have time for more.
- Eight Arabic fonts to choose from, vowel marks on or off, and an optional counting sound.
- Save the adhkar you love.

- أيقونة جديدة، وتصميم خامس باسم Ink بـ12 لونًا.
- قراءة أبسط في Ink: الذكر كاملًا بخط كبير، وزر واحد.
- الورد الطويل مقسّم إلى أجزاء قصيرة، كل منها بضع دقائق.
- دقيقة واحدة: أذكار قصيرة عندما يضيق وقتك.
- ثمانية خطوط عربية، وإظهار التشكيل أو إخفاؤه، وصوت اختياري للعدّ.
- احفظ الأذكار التي تحبها.

## Release notes for v2.0, English

Four new looks: Daylight, Flood, Line and Grove. Prefer the old one? It's still here as Classic, and you stay on it until you choose otherwise.

- Prayer times are now worked out on your computer, so they work offline.
- Corrected times for some cities, including Jerusalem, Gaza and Nablus.
- Azkar counts are remembered, and you can see how long each set takes.
- New sidebar and full page, so you can read while you browse.
- Optional azkar reminders, last third of the night, white days, and Hijri date adjustment.
- The location map works again, and is now built in.
- More private: Zakkir no longer needs access to any website. Only the map's search box goes online, and Firefox asks you first.
- Classic now has 8 themes. If yours was retired, you get the closest one.

## Release notes for v2.0, Arabic

أربعة تصاميم جديدة: Daylight وFlood وLine وGrove. وإن كنت تفضّل التصميم القديم فهو باقٍ باسم Classic، ولن يتغيّر شيء حتى تختار بنفسك.

- مواقيت الصلاة تُحسب الآن على جهازك وتعمل دون إنترنت.
- تصحيح المواقيت في بعض المدن، ومنها القدس وغزة ونابلس.
- حفظ عدد الأذكار، ومعرفة الوقت المتبقي لكل ورد.
- شريط جانبي وصفحة كاملة للقراءة أثناء التصفح.
- تذكير اختياري بالأذكار، والثلث الأخير من الليل، والأيام البيض، وتعديل التاريخ الهجري.
- خريطة اختيار الموقع تعمل من جديد، وهي الآن مدمجة في الإضافة.
- خصوصية أكبر: لم تعد الإضافة تحتاج إلى الوصول إلى أي موقع. البحث في الخريطة وحده يتصل بالإنترنت، ويستأذنك Firefox أولًا.
- في التصميم Classic الآن 8 سمات، وإن أُلغيت سمتك فستنتقل إلى الأقرب إليها.

## Privacy policy

Zakkir has no accounts, ads, analytics or servers. Your settings, location and azkar counts are saved only in your browser.

Prayer times are worked out on your computer. If you press Detect, Firefox finds your position using its own location service, and Zakkir saves the result in your browser without sending it anywhere.

The only time Zakkir sends anything is when you search for a place on the map. After you allow it, the words you typed go to OpenStreetMap's search service (nominatim.openstreetmap.org), which also sees your IP address, as any website does. Its policy: https://osmfoundation.org/wiki/Privacy_Policy. You can withdraw permission in about:addons, under Zakkir, Permissions and data.

## Notes to reviewer

- No build step or minified code of ours. vendor/leaflet.js is the unmodified Leaflet 1.9.4 release (https://unpkg.com/leaflet@1.9.4/dist/leaflet.js). vendor/land.json is Natural Earth 1:50m land (public domain), from the world-atlas 2.0.2 package.
- The only network request is the Nominatim search in map.js, made on a user's search after permissions.request({ data_collection: ["locationInfo"] }). This version removes all host permissions and the Aladhan API.
- innerHTML warnings: templates are built from bundled text and numbers. The stored place name is escaped before display. No remote text is inserted as HTML.
- To test: open the popup, then Settings to change look or city. The map opens from Settings, under location.
