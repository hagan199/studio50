import api from '../../utils/api';
import useUploadJob from '../../hooks/useUploadJob';
import CoverEditor from './CoverEditor';
import { Section } from './AdminSection';
import { Field, HeadingField } from './weddingFields';
import { WEDDING_ACCEPT, uploadCoverFiles, uploadSchedulePicture } from '../../utils/weddingUpload';

const MAX_PICTURES = 3;

/** Pictures under the schedule. Stored as soon as they are added; order and position with Save. */
export function SchedulePicturesEditor({ galleryId, pictures, onChange, onStored, onUploadingChange }) {
  const { busy, error, run, setBusy } = useUploadJob(onUploadingChange);
  return (
    <Section title="Pictures Under the Schedule" count={pictures.length} defaultOpen>
      <p className="grad-admin-note">Optional. Up to three pictures shown right below the schedule, to everyone who can see the event details. Guests can press one to see all of it.</p>
      <CoverEditor
        slides={pictures}
        max={MAX_PICTURES}
        ratio={pictures.length === 1 ? '3 / 2' : '4 / 5'}
        start={{ x: 50, y: 28, zoom: 1 }}
        accept={WEDDING_ACCEPT}
        busy={busy}
        error={error}
        onChange={onChange}
        onUpload={(files) => run(() => uploadCoverFiles(files, {
          picture: async (file) => onStored(await uploadSchedulePicture(galleryId, file)),
          video: () => { throw new Error('Only pictures can go here.'); },
          onStatus: setBusy,
        }))}
        onRemove={(picture) => run(async () => onStored((await api.delete(`/api/weddings/admin/galleries/${galleryId}/schedule-images/${picture.id}`)).data))}
      />
    </Section>
  );
}

/** The weather shows by itself; the studio can hide it or correct the town. */
export function WeatherEditor({ draft, found, places, onChange }) {
  const place = draft.weatherPlace || found;
  let status = `Guests see the weather in ${place}, between the schedule and the RSVP.`;
  if (!draft.showWeather) status = 'Not on the page.';
  else if (!draft.date) status = 'Add the wedding date in the Welcome tab first.';
  else if (!place) status = 'Not on the page yet: choose the town below.';
  return (
    <Section title="Weather on the Day" defaultOpen>
      <label className="admin-checkbox">
        <input type="checkbox" checked={draft.showWeather} onChange={(e) => onChange({ showWeather: e.target.checked })} />
        Show the weather before the RSVP
      </label>
      <p className="grad-admin-note">{status}</p>
      <Field label="Town" hint="Taken from the venue and address. Choose the nearest town if it is wrong or missing.">
        <select className="admin-field__input" value={draft.weatherPlace} onChange={(e) => onChange({ weatherPlace: e.target.value })}>
          <option value="">{found ? `Automatic: ${found}` : 'Automatic: no town found yet'}</option>
          {places.map((name) => <option key={name}>{name}</option>)}
        </select>
      </Field>
      <HeadingField name="weather" draft={draft} onChange={onChange} />
      <p className="grad-admin-note">It updates by itself. Until about nine days before the wedding, it shows what the date is usually like there. Then it shows the forecast, and it leaves the page after the wedding day.</p>
    </Section>
  );
}
