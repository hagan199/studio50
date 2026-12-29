import { useId, useState } from 'react';
import { LongArrowIcon } from '../graduation/icons';
import LockIcon from './LockIcon';

/** One password field. `light` is for use on a white section, not the hero. */
export default function PasswordForm({ label, buttonText, onUnlock, light = false }) {
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const id = useId();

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
    <form className={`wed-gate${light ? ' wed-gate--light' : ''}`} onSubmit={submit}>
      <label className="wed-gate__label" htmlFor={id}>
        <LockIcon width={16} height={16} /> {label}
      </label>
      <div className="wed-gate__row">
        <div className="wed-gate__field">
          <input
            id={id}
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
            aria-describedby={error ? `${id}-error` : undefined}
          />
          <button type="button" className="wed-gate__show" onClick={() => setVisible((v) => !v)} aria-pressed={visible}>
            {visible ? 'Hide' : 'Show'}
          </button>
        </div>
        <button type="submit" className="button hero-btn primary" disabled={busy}>
          <span>{busy ? 'Checking…' : buttonText}</span>
          <LongArrowIcon />
        </button>
      </div>
      {error && <p className="wed-gate__error" id={`${id}-error`} role="alert">{error}</p>}
    </form>
  );
}
