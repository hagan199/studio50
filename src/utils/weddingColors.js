// Turns the three colours chosen for a couple into the page's CSS variables.
// Whatever is picked, text stays readable: a pale accent is darkened where it
// is used for words, and the light and dark backgrounds are kept light and dark.

export const COLOR_DEFAULTS = { accent: '#fb3131', dark: '#171717', soft: '#f6f5f2' };

export const COLOR_PRESETS = [
  { name: 'Emerald & Gold', accent: '#b8862f', dark: '#0f3d2e', soft: '#f4f1e6' },
  { name: 'Burgundy & Blush', accent: '#9b2242', dark: '#4a1023', soft: '#fbf0ef' },
  { name: 'Navy & Champagne', accent: '#b08d57', dark: '#14213d', soft: '#f7f2ea' },
  { name: 'Magenta & Black', accent: '#a3247f', dark: '#1a1216', soft: '#f9f1f6' },
  { name: 'Royal Purple', accent: '#7b3fa0', dark: '#2d1646', soft: '#f5f0f9' },
  { name: 'Terracotta', accent: '#c05f3c', dark: '#4b2a1f', soft: '#fbf3ec' },
  { name: 'Sage', accent: '#6b8262', dark: '#2e3b2f', soft: '#f2f5ee' },
  { name: 'Dusty Blue', accent: '#557a9e', dark: '#23364a', soft: '#eff4f8' },
];

const isHex = (v) => /^#[0-9a-f]{6}$/i.test(v || '');
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (parts) => `#${parts.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
const mix = (a, b, amount) => {
  const [from, to] = [rgb(a), rgb(b)];
  return toHex(from.map((v, i) => v + (to[i] - v) * amount));
};

function luminance(hex) {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Move `color` towards `towards` until it stands out enough from `against`. */
function readable(color, against, ratio, towards) {
  let result = color;
  for (let i = 1; i <= 20 && contrast(result, against) < ratio; i += 1) result = mix(color, towards, i / 20);
  return result;
}

/** CSS variables for a couple's page; {} keeps Studio50's own colours. */
export function weddingTheme(colors) {
  const chosen = Object.fromEntries(Object.entries(COLOR_DEFAULTS).map(([key, fallback]) => [key, isHex(colors?.[key]) ? colors[key] : fallback]));
  if (!Object.keys(COLOR_DEFAULTS).some((key) => isHex(colors?.[key]))) return {};

  const soft = readable(chosen.soft, '#444444', 7, '#ffffff');
  const dark = readable(chosen.dark, '#ffffff', 7, '#000000');
  const onLight = readable(chosen.accent, soft, 4.5, '#000000');
  return {
    '--wed-accent': chosen.accent,
    '--wed-accent-ink': contrast(chosen.accent, '#ffffff') >= 3.4 ? '#ffffff' : '#171717',
    '--wed-accent-on-dark': readable(chosen.accent, dark, 4.5, '#ffffff'),
    '--wed-dark': dark,
    '--wed-nav': mix(dark, '#ffffff', 0.14), // the couple's menu, a shade off the countdown below it
    '--wed-soft': soft,
    // The names the shared section styles already use.
    '--color-primary-red': onLight,
    '--color-black': dark,
    '--btn-dark-bg': dark,
  };
}
