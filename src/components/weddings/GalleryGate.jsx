import { useState } from 'react';
import { LongArrowIcon } from '../graduation/icons';
import { coupleNames, formatWeddingDate } from '../../utils/weddings';
import LockIcon from './LockIcon';
import WeddingHero from './WeddingHero';

/** What guests see before the password: the couple, the date and one field. */
export default function GalleryGate({ wedding, onUnlock }) {
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await onUnlock(password);
    } catch (err) {
      setError(err.response?.data?.error || 'We could not reach the gallery. Please check your connection and try again.');
      setBusy(false);
    }
  };

  return (
    <WeddingHero
      hero={{
        label: formatWeddingDate(wedding.date),
        headline: coupleNames(wedding),
        subheadline: wedding.intro,
        imageUrl: wedding.coverUrl,
      }}
    >
      <form className="wed-gate" onSubmit={submit}>
        <label className="wed-gate__label" htmlFor="gallery-password">
          <LockIcon width={16} height={16} /> Enter the password to view the photographs
        </label>
        <div className="wed-gate__row">
          <div className="wed-gate__field">
            <input
              id="gallery-password"
              type={visible ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Gallery password"
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'gallery-password-error' : undefined}
            />
            <button type="button" className="wed-gate__show" onClick={() => setVisible((v) => !v)} aria-pressed={visible}>
              {visible ? 'Hide' : 'Show'}
            </button>
          </div>
          <button type="submit" className="button hero-btn primary" disabled={busy}>
            <span>{busy ? 'Checking…' : 'View Gallery'}</span>
            <LongArrowIcon />
          </button>
        </div>
        {error && <p className="wed-gate__error" id="gallery-password-error" role="alert">{error}</p>}
      </form>
    </WeddingHero>
  );
}
