// Coordinates and time zones for every city in the picker, so times work with no network.
// [time zone, { city: [lat, lng, own time zone if it differs] }]
(function (root) {
  const DATA = {
    "Saudi Arabia": ["Asia/Riyadh", { Mecca: [21.4225, 39.8262], Medina: [24.4686, 39.6142], Riyadh: [24.7136, 46.6753], Jeddah: [21.5433, 39.1728], Dammam: [26.4207, 50.0888], Khobar: [26.2794, 50.2083], Taif: [21.2703, 40.4158], Tabuk: [28.3838, 36.555], Abha: [18.2164, 42.5053], "Khamis Mushait": [18.3, 42.7333], Jubail: [27.0046, 49.646], Yanbu: [24.0895, 38.0618], Hail: [27.5219, 41.6907], Buraydah: [26.326, 43.975], Najran: [17.4933, 44.1277] }],
    Egypt: ["Africa/Cairo", { Cairo: [30.0444, 31.2357], Alexandria: [31.2001, 29.9187], Giza: [30.0131, 31.2089], Mansoura: [31.0409, 31.3785], Tanta: [30.7865, 31.0004], Asyut: [27.1809, 31.1837], Luxor: [25.6872, 32.6396], Aswan: [24.0889, 32.8998], "Port Said": [31.2653, 32.3019], Suez: [29.9668, 32.5498], Ismailia: [30.6043, 32.2723], Hurghada: [27.2579, 33.8116], "Sharm El Sheikh": [27.9158, 34.33], Damietta: [31.4165, 31.8133], Zagazig: [30.5877, 31.502] }],
    "United Arab Emirates": ["Asia/Dubai", { Dubai: [25.2048, 55.2708], "Abu Dhabi": [24.4539, 54.3773], Sharjah: [25.3463, 55.4209], Ajman: [25.4052, 55.5136], "Ras Al Khaimah": [25.8007, 55.9762], Fujairah: [25.1288, 56.3265], "Al Ain": [24.2075, 55.7447] }],
    Kuwait: ["Asia/Kuwait", { "Kuwait City": [29.3759, 47.9774], Hawalli: [29.3328, 48.0286], Salmiya: [29.3339, 48.0762], Jahra: [29.3375, 47.6581], Farwaniya: [29.2775, 47.9586] }],
    Qatar: ["Asia/Qatar", { Doha: [25.2854, 51.531], "Al Wakrah": [25.1659, 51.5976], "Al Khor": [25.6804, 51.4969], "Al Rayyan": [25.2919, 51.4244] }],
    Bahrain: ["Asia/Bahrain", { Manama: [26.2285, 50.586], Muharraq: [26.2572, 50.6119], Riffa: [26.13, 50.555], "Hamad Town": [26.1153, 50.5069] }],
    Oman: ["Asia/Muscat", { Muscat: [23.588, 58.3829], Salalah: [17.0151, 54.0924], Sohar: [24.3476, 56.7094], Nizwa: [22.9333, 57.5333], Sur: [22.5667, 59.5289] }],
    Jordan: ["Asia/Amman", { Amman: [31.9539, 35.9106], Zarqa: [32.0728, 36.088], Irbid: [32.5556, 35.85], Aqaba: [29.5321, 35.0063], Madaba: [31.716, 35.7939] }],
    Palestine: ["Asia/Hebron", { Jerusalem: [31.7683, 35.2137], Gaza: [31.5017, 34.4668, "Asia/Gaza"], Hebron: [31.5326, 35.0998], Nablus: [32.2211, 35.2544], Ramallah: [31.9038, 35.2034], Bethlehem: [31.7054, 35.2024] }],
    Lebanon: ["Asia/Beirut", { Beirut: [33.8938, 35.5018], Tripoli: [34.4367, 35.8497], Sidon: [33.5571, 35.3729], Tyre: [33.2705, 35.2038], Zahle: [33.8463, 35.902] }],
    Syria: ["Asia/Damascus", { Damascus: [33.5138, 36.2765], Aleppo: [36.2021, 37.1343], Homs: [34.7324, 36.7137], Hama: [35.1318, 36.7578], Latakia: [35.5317, 35.7901] }],
    Iraq: ["Asia/Baghdad", { Baghdad: [33.3152, 44.3661], Basra: [30.5085, 47.7804], Mosul: [36.34, 43.13], Erbil: [36.1911, 44.0092], Najaf: [32, 44.3333], Karbala: [32.616, 44.0249], Sulaymaniyah: [35.557, 45.4351] }],
    Yemen: ["Asia/Aden", { Sanaa: [15.3694, 44.191], Aden: [12.7855, 45.0187], Taiz: [13.5795, 44.0209], Hodeidah: [14.7978, 42.9545], Ibb: [13.9667, 44.1833] }],
    Turkey: ["Europe/Istanbul", { Istanbul: [41.0082, 28.9784], Ankara: [39.9334, 32.8597], Izmir: [38.4237, 27.1428], Bursa: [40.1885, 29.061], Antalya: [36.8969, 30.7133], Konya: [37.8746, 32.4932], Gaziantep: [37.0662, 37.3833] }],
    Morocco: ["Africa/Casablanca", { Casablanca: [33.5731, -7.5898], Rabat: [34.0209, -6.8416], Marrakech: [31.6295, -7.9811], Fes: [34.0181, -5.0078], Tangier: [35.7595, -5.834], Agadir: [30.4278, -9.5981], Meknes: [33.8935, -5.5473] }],
    Algeria: ["Africa/Algiers", { Algiers: [36.7538, 3.0588], Oran: [35.6971, -0.6308], Constantine: [36.365, 6.6147], Annaba: [36.9, 7.7667], Setif: [36.1898, 5.4108] }],
    Tunisia: ["Africa/Tunis", { Tunis: [36.8065, 10.1815], Sfax: [34.7406, 10.7603], Sousse: [35.8256, 10.6084], Kairouan: [35.6781, 10.0963], Bizerte: [37.2744, 9.8739] }],
    Libya: ["Africa/Tripoli", { Tripoli: [32.8872, 13.1913], Benghazi: [32.1167, 20.0667], Misrata: [32.3754, 15.0925], Sabha: [27.0377, 14.4283] }],
    Sudan: ["Africa/Khartoum", { Khartoum: [15.5007, 32.5599], Omdurman: [15.6445, 32.4777], "Port Sudan": [19.6158, 37.2164], Kassala: [15.451, 36.4] }],
    Somalia: ["Africa/Mogadishu", { Mogadishu: [2.0469, 45.3182], Hargeisa: [9.56, 44.065], Kismayo: [-0.3582, 42.5454], Bosaso: [11.2842, 49.1816] }],
    Pakistan: ["Asia/Karachi", { Karachi: [24.8607, 67.0011], Lahore: [31.5204, 74.3587], Islamabad: [33.6844, 73.0479], Rawalpindi: [33.5651, 73.0169], Faisalabad: [31.4504, 73.135], Multan: [30.1575, 71.5249], Peshawar: [34.0151, 71.5249], Quetta: [30.1798, 66.975] }],
    India: ["Asia/Kolkata", { "New Delhi": [28.6139, 77.209], Mumbai: [19.076, 72.8777], Hyderabad: [17.385, 78.4867], Bangalore: [12.9716, 77.5946], Chennai: [13.0827, 80.2707], Kolkata: [22.5726, 88.3639], Lucknow: [26.8467, 80.9462], Ahmedabad: [23.0225, 72.5714] }],
    Bangladesh: ["Asia/Dhaka", { Dhaka: [23.8103, 90.4125], Chittagong: [22.3569, 91.7832], Khulna: [22.8456, 89.5403], Sylhet: [24.8949, 91.8687], Rajshahi: [24.3745, 88.6042] }],
    Indonesia: ["Asia/Jakarta", { Jakarta: [-6.2088, 106.8456], Surabaya: [-7.2575, 112.7521], Bandung: [-6.9175, 107.6191], Medan: [3.5952, 98.6722], Makassar: [-5.1477, 119.4327, "Asia/Makassar"], Yogyakarta: [-7.7956, 110.3695] }],
    Malaysia: ["Asia/Kuala_Lumpur", { "Kuala Lumpur": [3.139, 101.6869], "George Town": [5.4141, 100.3288], "Johor Bahru": [1.4927, 103.7414], Ipoh: [4.5975, 101.0901], "Shah Alam": [3.0733, 101.5185] }],
    Singapore: ["Asia/Singapore", { Singapore: [1.3521, 103.8198] }],
    Iran: ["Asia/Tehran", { Tehran: [35.6892, 51.389], Mashhad: [36.2605, 59.6168], Isfahan: [32.6546, 51.668], Shiraz: [29.5918, 52.5837], Tabriz: [38.0962, 46.2738], Qom: [34.6416, 50.8746] }],
    Afghanistan: ["Asia/Kabul", { Kabul: [34.5553, 69.2075], Kandahar: [31.6289, 65.7372], Herat: [34.3529, 62.204], "Mazar-i-Sharif": [36.7069, 67.1102] }],
    Nigeria: ["Africa/Lagos", { Lagos: [6.5244, 3.3792], Abuja: [9.0765, 7.3986], Kano: [12.0022, 8.592], Ibadan: [7.3775, 3.947], Kaduna: [10.5105, 7.4165] }],
    "United Kingdom": ["Europe/London", { London: [51.5074, -0.1278], Manchester: [53.4808, -2.2426], Birmingham: [52.4862, -1.8904], Leeds: [53.8008, -1.5491], Glasgow: [55.8642, -4.2518], Liverpool: [53.4084, -2.9916], Bradford: [53.796, -1.7594] }],
    "United States": ["America/New_York", { "New York": [40.7128, -74.006], "Los Angeles": [34.0522, -118.2437, "America/Los_Angeles"], Chicago: [41.8781, -87.6298, "America/Chicago"], Houston: [29.7604, -95.3698, "America/Chicago"], Dallas: [32.7767, -96.797, "America/Chicago"], Detroit: [42.3314, -83.0458, "America/Detroit"], Minneapolis: [44.9778, -93.265, "America/Chicago"], Washington: [38.9072, -77.0369], Atlanta: [33.749, -84.388] }],
    Canada: ["America/Toronto", { Toronto: [43.6532, -79.3832], Montreal: [45.5017, -73.5673], Vancouver: [49.2827, -123.1207, "America/Vancouver"], Ottawa: [45.4215, -75.6972], Calgary: [51.0447, -114.0719, "America/Edmonton"], Edmonton: [53.5461, -113.4938, "America/Edmonton"] }],
    France: ["Europe/Paris", { Paris: [48.8566, 2.3522], Marseille: [43.2965, 5.3698], Lyon: [45.764, 4.8357], Toulouse: [43.6047, 1.4442], Nice: [43.7102, 7.262], Strasbourg: [48.5734, 7.7521] }],
    Germany: ["Europe/Berlin", { Berlin: [52.52, 13.405], Hamburg: [53.5511, 9.9937], Munich: [48.1351, 11.582], Cologne: [50.9375, 6.9603], Frankfurt: [50.1109, 8.6821], Stuttgart: [48.7758, 9.1829] }],
    Netherlands: ["Europe/Amsterdam", { Amsterdam: [52.3676, 4.9041], Rotterdam: [51.9244, 4.4777], "The Hague": [52.0705, 4.3007], Utrecht: [52.0907, 5.1214] }],
    Belgium: ["Europe/Brussels", { Brussels: [50.8503, 4.3517], Antwerp: [51.2194, 4.4025], Ghent: [51.0543, 3.7174] }],
    Spain: ["Europe/Madrid", { Madrid: [40.4168, -3.7038], Barcelona: [41.3874, 2.1686], Valencia: [39.4699, -0.3763], Seville: [37.3891, -5.9845], Granada: [37.1773, -3.5986] }],
    Italy: ["Europe/Rome", { Rome: [41.9028, 12.4964], Milan: [45.4642, 9.19], Naples: [40.8518, 14.2681], Turin: [45.0703, 7.6869], Florence: [43.7696, 11.2558] }],
    Sweden: ["Europe/Stockholm", { Stockholm: [59.3293, 18.0686], Gothenburg: [57.7089, 11.9746], "Malmö": [55.605, 13.0038] }],
    Australia: ["Australia/Sydney", { Sydney: [-33.8688, 151.2093], Melbourne: [-37.8136, 144.9631, "Australia/Melbourne"], Brisbane: [-27.4698, 153.0251, "Australia/Brisbane"], Perth: [-31.9505, 115.8605, "Australia/Perth"], Adelaide: [-34.9285, 138.6007, "Australia/Adelaide"] }],
    "South Africa": ["Africa/Johannesburg", { Johannesburg: [-26.2041, 28.0473], "Cape Town": [-33.9249, 18.4241], Durban: [-29.8587, 31.0218], Pretoria: [-25.7479, 28.2293] }],
  };
  const find = (country, city) => {
    const c = DATA[country], p = c?.[1][city];
    return p ? { name: city, country, lat: p[0], lng: p[1], tz: p[2] || c[0] } : null;
  };
  /** The listed city at these coordinates, if there is one. */
  function at(lat, lng) { for (const country in DATA) for (const city in DATA[country][1]) { const p = DATA[country][1][city]; if (Math.abs(p[0] - lat) < 0.02 && Math.abs(p[1] - lng) < 0.02) return find(country, city); } return null; }
  /** Name of the closest listed city within 40 km, or "". Lets a detected position be named without asking a website. */
  function near(lat, lng) {
    let best = 40, name = "";
    for (const country in DATA) for (const city in DATA[country][1]) {
      const p = DATA[country][1][city], d = Math.hypot(p[0] - lat, (p[1] - lng) * Math.cos((lat * Math.PI) / 180)) * 111.2;
      if (d < best) { best = d; name = city; }
    }
    return name;
  }
  const api = { DATA, find, at, near };
  if (typeof module === "object" && module.exports) module.exports = api; else root.ZakkirCities = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
