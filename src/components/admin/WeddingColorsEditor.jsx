import { useEffect, useState } from 'react';
import { Section } from './AdminSection';
import { Field } from './weddingFields';
import { COLOR_DEFAULTS, COLOR_PRESETS, weddingTheme } from '../../utils/weddingColors';

const FIELDS = [
  ['accent', 'Main colour', 'Buttons, times, links and small headings.'],
  ['dark', 'Dark colour', 'The countdown, large headings and films.'],
  ['soft', 'Background tint', 'Behind the RSVP section. Works best very light.'],
];

function ColorInput({ label, value, fallback, onChange }) {
  const [text, setText] = useState(value || '');
  useEffect(() => { setText(value || ''); }, [value]);

  const type = (typed) => {
    setText(typed);
    const hex = `#${typed.trim().replace(/^#/, '')}`.toLowerCase();
    if (/^#[0-9a-f]{6}$/.test(hex)) onChange(hex);
    else if (!typed.trim()) onChange('');
  };

  return (
    <div className="wed-admin-color">
      <input type="color" value={value || fallback} onChange={(e) => onChange(e.target.value)} aria-label={`Choose: ${label}`} />
      <input className="admin-field__input" value={text} onChange={(e) => type(e.target.value)} onBlur={() => setText(value || '')} placeholder={fallback} aria-label={`${label} code`} spellCheck={false} />
    </div>
  );
}

/** Three colours for one couple's page. Empty means Studio50's own colours. */
export default function WeddingColorsEditor({ colors, names, onChange }) {
  const same = (preset) => FIELDS.every(([key]) => (colors[key] || '') === (preset[key] || ''));
  const pick = ({ accent = '', dark = '', soft = '' }) => onChange({ accent, dark, soft });

  return (
    <Section title="Page Colours" defaultOpen>
      <p className="grad-admin-note">Match the couple’s wedding theme. This only changes their page, not other couples’ or the rest of the website.</p>
      <div className="wed-admin-presets" role="group" aria-label="Ready-made palettes">
        {[{ name: 'Studio50' }, ...COLOR_PRESETS].map((preset) => (
          <button key={preset.name} type="button" className={`wed-admin-preset${same(preset) ? ' is-active' : ''}`} aria-pressed={same(preset)} onClick={() => pick(preset)}>
            <span className="wed-admin-preset__dots">
              {FIELDS.map(([key]) => <span key={key} style={{ background: preset[key] || COLOR_DEFAULTS[key] }} />)}
            </span>
            {preset.name}
          </button>
        ))}
      </div>
      <div className="wed-admin-colors">
        {FIELDS.map(([key, label, hint]) => (
          <Field key={key} label={label} hint={hint}>
            <ColorInput label={label} value={colors[key]} fallback={COLOR_DEFAULTS[key]} onChange={(v) => onChange({ ...colors, [key]: v })} />
          </Field>
        ))}
      </div>
      <div className="wed-admin-sample" style={weddingTheme(colors)} aria-label="Preview of the colours">
        <div className="wed-admin-sample__dark"><span>128</span> days to go</div>
        <div className="wed-admin-sample__soft">
          <small>Our story</small>
          <strong>{names}</strong>
          <span className="wed-admin-sample__button">RSVP</span>
        </div>
      </div>
      <p className="grad-admin-note">If a colour would make words hard to read, the page uses a slightly darker or lighter shade of it.</p>
    </Section>
  );
}
