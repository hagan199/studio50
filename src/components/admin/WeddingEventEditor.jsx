import { Section } from './AdminSection';
import { Area, Field, Input } from './weddingFields';
import { newId } from '../../utils/media';
import { DEFAULT_HEADINGS, formatTimeRange, formatWeddingDate } from '../../utils/weddings';

const HEADING_LABELS = { story: 'Story', schedule: 'Schedule', details: 'Date, venue and dress code', rsvp: 'RSVP', videos: 'Videos', photos: 'Photographs' };
const FORMAT_HINT = 'Leave a blank line between paragraphs. Start lines with “- ” for a bullet list.';
const MAP_HINT = 'Optional. Without it, the directions button searches Google Maps for the venue and address.';

const emptyEvent = (last) => ({
  id: newId('event'), title: '', date: last?.date || '', startTime: '', endTime: '',
  venue: '', address: '', mapUrl: '', dressCode: '', description: '',
});

/** Venue, dress code, directions, the day's schedule and the page's headings. */
export default function WeddingEventEditor({ draft, onChange }) {
  const { events, headings } = draft;
  const patchEvent = (id, changes) => onChange({ events: events.map((e) => (e.id === id ? { ...e, ...changes } : e)) });

  return (
    <>
      <Section title="Venue, Dress Code & Directions" defaultOpen>
        <div className="admin-grid-2">
          <Field label="Main venue"><Input value={draft.venue} onChange={(v) => onChange({ venue: v })} placeholder="e.g. St. Peter’s Cathedral Basilica" /></Field>
          <Field label="Venue address"><Input value={draft.address} onChange={(v) => onChange({ address: v })} placeholder="e.g. Roman Hill, Kumasi" /></Field>
        </div>
        <Field label="Map link" hint={MAP_HINT}><Input value={draft.mapUrl} onChange={(v) => onChange({ mapUrl: v })} placeholder="https://maps.app.goo.gl/…" /></Field>
        <Field label="Dress code"><Area value={draft.dressCode} onChange={(v) => onChange({ dressCode: v })} placeholder="e.g. Strictly formal. Colours: emerald and gold." /></Field>
        <Field label="Directions" hint={FORMAT_HINT}><Area rows={4} value={draft.directions} onChange={(v) => onChange({ directions: v })} placeholder="Landmarks, parking, transport…" /></Field>
      </Section>

      <Section title="Event Schedule" count={events.length} defaultOpen>
        <p className="grad-admin-note">Add each part of the celebration. The page sorts them by date and start time for you.</p>
        {events.map((e, i) => {
          const set = (key) => (value) => patchEvent(e.id, { [key]: value });
          const when = [formatWeddingDate(e.date), formatTimeRange(e.startTime, e.endTime)].filter(Boolean).join(', ');
          return (
            <div key={e.id} className="admin-item-card">
              <div className="admin-item-card__header">
                <span className="admin-item-card__title">{e.title || `Event ${i + 1}`}{when && ` · ${when}`}</span>
                <button type="button" className="admin-btn admin-btn--sm admin-btn--danger" onClick={() => onChange({ events: events.filter((x) => x.id !== e.id) })}>Remove</button>
              </div>
              <div className="admin-grid-2">
                <Field label="Event name"><Input value={e.title} onChange={set('title')} placeholder="e.g. Church Ceremony" /></Field>
                <Field label="Date" hint="Leave empty to use the wedding date."><Input type="date" value={e.date} onChange={set('date')} /></Field>
                <Field label="Starts"><Input type="time" value={e.startTime} onChange={set('startTime')} /></Field>
                <Field label="Ends (optional)"><Input type="time" value={e.endTime} onChange={set('endTime')} /></Field>
                <Field label="Venue"><Input value={e.venue} onChange={set('venue')} /></Field>
                <Field label="Address"><Input value={e.address} onChange={set('address')} /></Field>
                <Field label="Map link (optional)"><Input value={e.mapUrl} onChange={set('mapUrl')} placeholder="https://maps.app.goo.gl/…" /></Field>
                <Field label="Dress code (optional)"><Input value={e.dressCode} onChange={set('dressCode')} /></Field>
              </div>
              <Field label="Description" hint={FORMAT_HINT}><Area rows={3} value={e.description} onChange={set('description')} /></Field>
            </div>
          );
        })}
        <button type="button" className="admin-btn admin-btn--secondary" onClick={() => onChange({ events: [...events, emptyEvent(events.at(-1))] })}>+ Add event</button>
      </Section>

      <Section title="Section Headings">
        <p className="grad-admin-note">Optional. Leave a box empty to use the heading shown in grey. Sections with nothing in them are hidden.</p>
        <div className="admin-grid-2">
          {Object.entries(HEADING_LABELS).map(([key, label]) => (
            <Field key={key} label={label}>
              <Input value={headings[key]} onChange={(v) => onChange({ headings: { ...headings, [key]: v } })} placeholder={DEFAULT_HEADINGS[key]} />
            </Field>
          ))}
        </div>
      </Section>
    </>
  );
}
