import { VIEWS, viewPath } from '../../utils/weddings';

/** What each tab holds. All but the last are the couple's own menu, in its order. */
const INTROS = {
  '': 'What guests see first: the names and cover, the welcome message, date, time, venue and countdown.',
  story: 'What guests read when they press Our Love Story.',
  photos: 'What guests see when they press Photographs: your videos, albums and pictures.',
  rsvp: 'What guests see when they press RSVP: your message and the people they can reply to.',
  schedule: 'What guests see when they press Schedule: the events of the day, then your pictures and the weather.',
  settings: 'For you, not guests: the link and password, publishing, who can see the page, and its colours.',
};
const TABS = [...VIEWS, ['settings', 'Sharing & Settings']];
const nameOf = (key) => TABS.find(([k]) => k === key)[1];

/** The parts of a couple's wedding, named as on the page guests open. */
export default function WeddingTabs({ active, onOpen, empty }) {
  return (
    <nav className="wed-tabs" aria-label="Parts of this wedding">
      {TABS.map(([key, label]) => (
        <button key={key} type="button" data-tab={key} className="wed-tabs__tab" aria-current={active === key ? 'page' : undefined} onClick={() => onOpen(key)}>
          {label}{empty[key] && <small>Empty</small>}
        </button>
      ))}
    </nav>
  );
}

/** One tab's content. It stays on the page when hidden, so uploads carry on. */
export function TabPanel({ tab, active, slug, onOpen, children }) {
  const next = TABS[TABS.findIndex(([key]) => key === tab) + 1];
  const guests = tab !== 'settings';
  return (
    <section className="wed-tab" data-tab={tab} hidden={active !== tab} aria-label={nameOf(tab)}>
      <div className="wed-tab__intro">
        <div><h3>{nameOf(tab)}</h3><p>{INTROS[tab]}</p></div>
        {guests && <a href={`${viewPath(slug, tab)}?preview=1`} target="_blank" rel="noopener noreferrer" className="admin-btn admin-btn--secondary admin-btn--sm">See this part ↗</a>}
      </div>
      {children}
      {next && <button type="button" className="admin-btn admin-btn--secondary wed-tab__next" onClick={() => onOpen(next[0])}>Next: {next[1]} →</button>}
    </section>
  );
}

/** Names another tab in a sentence, and opens it. */
export const TabLink = ({ to, onOpen }) => <button type="button" className="wed-tab-link" onClick={() => onOpen(to)}>{nameOf(to)}</button>;
