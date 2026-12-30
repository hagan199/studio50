// Finding things on a CMS page for the walkthroughs. Steps name a control by
// the words the admin sees on it, so an instruction such as "press + Add event"
// and the button it highlights can never disagree.
//
//   { nav: '/admin/menu' }                 link in the sidebar
//   { panel: 'Hero Section' }              collapsible section or card, by heading
//   { panel: 'Hero Section', head: true }  only its heading row
//   { panel, field: 'Headline' }           a field, by (the start of) its label
//   { panel, button: '+ Add event' }       a button, link or checkbox row
//   { panel, css: '.admin-item-card' }     anything else in that panel
//   { css: '.admin-save-bar' }             anything else on the page
//   { tab: 'story', css: '…' }             opens that tab of a couple's wedding first
// `last: true` picks the last match, e.g. the item that was just added.

const PANELS = '.admin-section, .admin-card, .admin-theme-card';
const HEADINGS = '.admin-section__title, .admin-card__title, .admin-theme-card__label';

const words = (el) => el.textContent.replace(/\s+/g, ' ').trim();
const isShown = (el) => el.getClientRects().length > 0 && el.getBoundingClientRect().height > 0;
const page = () => document.querySelector('.admin-main__content');
const pick = (list, last) => (last ? list.filter(isShown).at(-1) : list.find(isShown)) || null;

/** Headings may carry a count ("Videos2") or a note ("Uploaded Images (hero)"). */
const isHeading = (el, title) => {
  const text = words(el);
  return text.startsWith(title) && /^\s*(\d*|\(.*\))$/.test(text.slice(title.length));
};

function findPanel(title) {
  const heading = pick([...(page()?.querySelectorAll(HEADINGS) || [])].filter((el) => isHeading(el, title)));
  return heading?.closest(PANELS) || null;
}

const cssMatches = (target) => {
  const root = target.panel ? findPanel(target.panel) : document;
  return root ? [...root.querySelectorAll(target.css)] : [];
};

/** How many there are now, to notice when one is added. */
export const countTargets = (target) => cssMatches(target).length;

export function findTarget(target) {
  if (!target) return null;
  if (target.css) return pick(cssMatches(target), target.last);
  if (target.nav) return pick([...document.querySelectorAll('.admin-sidebar__nav a')].filter((a) => a.getAttribute('href') === target.nav));

  const root = target.panel ? findPanel(target.panel) : page();
  if (!root) return null;
  if (target.field) {
    const labels = [...root.querySelectorAll('.admin-field__label')].filter((el) => words(el).startsWith(target.field));
    return pick(labels, target.last)?.closest('.admin-field') || null;
  }
  if (target.button) {
    const buttons = [...root.querySelectorAll('button, a, .admin-checkbox')].filter((el) => words(el).startsWith(target.button));
    return pick(buttons, target.last);
  }
  return target.head ? root.firstElementChild : root;
}

/** A couple's wedding is edited in tabs; go to the one that holds `tab`. */
function openTabOf(tab) {
  if (tab?.hidden) document.querySelector(`.wed-tabs button[data-tab="${tab.dataset.tab}"]`)?.click();
}

/** Open the tab and the collapsed section a step is about. */
export function openPanel(target) {
  if (target?.tab !== undefined) return openTabOf(document.querySelector(`.wed-tab[data-tab="${target.tab}"]`));
  if (!target?.panel) return;
  const heading = [...(page()?.querySelectorAll(HEADINGS) || [])].find((el) => isHeading(el, target.panel));
  openTabOf(heading?.closest('.wed-tab'));
  if (target.head) return;
  const panel = heading?.closest(PANELS);
  if (panel?.matches('.admin-section:not(.admin-section--open)')) panel.querySelector('.admin-section__toggle').click();
}

export const isPageLoading = () => !page() || Boolean(page().querySelector('.admin-loading'));

export const inWedding = () => Boolean(findTarget({ css: '.wed-tabs' }));
export const inTeamMember = () => Boolean(findTarget({ panel: 'Links & Enquiries' }));
export const hasRows = () => Boolean(findTarget({ css: '.admin-main__content .team-admin-row' }));
