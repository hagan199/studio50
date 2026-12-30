import { Section } from './AdminSection';
import { TabLink } from './WeddingTabs';
import { Area, Field, HeadingField, Input } from './weddingFields';
import { newId } from '../../utils/media';
import { formatTimeRange, formatWeddingDate } from '../../utils/weddings';

const FORMAT_HINT = 'Leave an empty line between paragraphs.';
const MAP_HINT = 'Optional. Without it, the directions button searches Google Maps for the venue and address.';

const emptyEvent = (last) => ({
  id: newId('event'), title: '', date: last?.date || '', startTime: '', endTime: '',
  venue: '', address: '', mapUrl: '', dressCode: '', description: '',
});

/** The day's schedule, then the optional "Good to Know" below it. */
export default function WeddingEventEditor({ draft, onChange, onOpenTab }) {
  const { events } = draft;
  const patchEvent = (id, changes) => onChange({ events: events.map((e) => (e.id === id ? { ...e, ...changes } : e)) });

  return (
    <>
      <Section title="Event Schedule" count={events.length} defaultOpen>
        <HeadingField name="schedule" draft={draft} onChange={onChange} />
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

      <Section title="Good to Know (address, map and directions)">
        <label className="admin-checkbox">
          <input type="checkbox" checked={draft.showDetails} onChange={(ev) => onChange({ showDetails: ev.target.checked })} />
          Show “Good to Know” under the schedule
        </label>
        <p className="grad-admin-note">{draft.showDetails ? 'Guests see the venue, dress code, directions and extra cards below the events.' : 'Not on the page. What you type here is kept, but guests do not see it.'} The date, time, venue name and dress code are in <TabLink to="" onOpen={onOpenTab} />.</p>
        <HeadingField name="details" draft={draft} onChange={onChange} />
        <Field label="Venue address"><Input value={draft.address} onChange={(v) => onChange({ address: v })} placeholder="e.g. Roman Hill, Kumasi" /></Field>
        <Field label="Map link" hint={MAP_HINT}><Input value={draft.mapUrl} onChange={(v) => onChange({ mapUrl: v })} placeholder="https://maps.app.goo.gl/…" /></Field>
        <Field label="Directions" hint={FORMAT_HINT}><Area rows={4} value={draft.directions} onChange={(v) => onChange({ directions: v })} placeholder="Landmarks, parking, transport…" /></Field>
      </Section>
    </>
  );
}
