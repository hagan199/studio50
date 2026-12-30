// Ghanaian towns the weather on a couple's page can be shown for: name,
// latitude, longitude, and other names for the area.
const LIST = [
  ["Accra", 5.56, -0.2, ["East Legon", "Legon", "Osu", "Cantonments", "Labone", "Labadi", "Spintex", "Madina", "Adenta", "Adentan", "Dansoman", "Achimota", "Teshie", "Nungua", "Dzorwulu", "Tesano", "Trasacco"]],
  ["Tema", 5.67, -0.02, ["Ashaiman", "Sakumono", "Prampram", "Kpone"]],
  ["Kumasi", 6.69, -1.62, ["Ahodwo", "Asokwa", "Bantama", "Suame"]],
  ["Aburi", 5.85, -0.17],
  ["Ada Foah", 5.78, 0.63, ["Big Ada"]],
  ["Aflao", 6.12, 1.19],
  ["Agona Swedru", 5.53, -0.7, ["Swedru"]],
  ["Akim Oda", 5.93, -0.99],
  ["Akosombo", 6.3, 0.05],
  ["Axim", 4.87, -2.24],
  ["Bawku", 11.06, -0.24],
  ["Berekum", 7.45, -2.59],
  ["Bolgatanga", 10.79, -0.85],
  ["Cape Coast", 5.11, -1.25],
  ["Damongo", 9.08, -1.82],
  ["Dodowa", 5.88, -0.1],
  ["Dormaa Ahenkro", 7.28, -2.88],
  ["Ejisu", 6.73, -1.47],
  ["Elmina", 5.08, -1.35],
  ["Goaso", 6.8, -2.52],
  ["Ho", 6.6, 0.47],
  ["Hohoe", 7.15, 0.47],
  ["Kasoa", 5.53, -0.42],
  ["Keta", 5.92, 0.99],
  ["Kintampo", 8.05, -1.73],
  ["Koforidua", 6.09, -0.26],
  ["Konongo", 6.62, -1.22],
  ["Mankessim", 5.27, -1.02],
  ["Mampong", 7.06, -1.4],
  ["Navrongo", 10.9, -1.09],
  ["Nkawkaw", 6.55, -0.77],
  ["Nsawam", 5.81, -0.35],
  ["Obuasi", 6.2, -1.67],
  ["Somanya", 6.1, -0.01],
  ["Sunyani", 7.34, -2.33],
  ["Takoradi", 4.9, -1.76, ["Sekondi"]],
  ["Tamale", 9.4, -0.84],
  ["Tarkwa", 5.3, -1.99],
  ["Techiman", 7.59, -1.94],
  ["Wa", 10.06, -2.5],
  ["Winneba", 5.35, -0.62],
  ["Yendi", 9.44, -0.01],
];

export const PLACES = LIST.map(([name, lat, lon, areas = []]) => {
  const words = [name, ...areas].join("|");
  return {
    name, lat, lon,
    // Whole words only; very short names must be written as names ("Ho", "Wa").
    pattern: new RegExp(`(?<![\\p{L}])(?:${words})(?![\\p{L}])`, name.length < 4 ? "u" : "iu"),
  };
});

export const placeNamed = (name) => PLACES.find((p) => p.name === name) || null;

/** The town mentioned earliest in the wedding's own addresses, or null. */
export function placeFor(g) {
  const sameDay = g.events.filter((e) => !e.date || e.date === g.date);
  const written = [g.location, g.venue, g.address, ...sameDay.flatMap((e) => [e.address, e.venue])];
  for (const text of written) {
    const found = PLACES.map((p) => [String(text || "").search(p.pattern), p]).filter(([at]) => at >= 0).sort((a, b) => a[0] - b[0]);
    if (found.length) return found[0][1];
  }
  return null;
}
