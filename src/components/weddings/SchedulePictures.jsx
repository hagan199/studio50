import { useMemo, useState } from 'react';
import Lightbox from '../graduation/Lightbox';
import { slideStyle } from '../../utils/coverSlides';

/** Up to three pictures the studio placed under the schedule. */
export default function SchedulePictures({ pictures, onImageError }) {
  const [open, setOpen] = useState(null);
  const items = useMemo(() => pictures.map(({ id, url }) => ({ id, url })), [pictures]);
  if (!pictures.length) return null;
  return (
    <section className="wed-pictures" aria-label="Pictures of the couple">
      <div className="grad-container">
        <ul className={`wed-pictures__list wed-pictures__list--${pictures.length}`} data-animate="fade-up">
          {pictures.map((p, i) => (
            <li key={p.id}>
              <button type="button" onClick={() => setOpen(i)} aria-label={`Open picture ${i + 1} of ${pictures.length}`}>
                <img className="cover-img" src={p.url} alt="" style={slideStyle(p)} loading="lazy" decoding="async" onError={onImageError} />
              </button>
            </li>
          ))}
        </ul>
      </div>
      <Lightbox items={items} index={open} onChange={setOpen} onClose={() => setOpen(null)} />
    </section>
  );
}
