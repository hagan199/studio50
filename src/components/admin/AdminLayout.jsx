import { useState, useEffect, useRef } from 'react';
import { useNavigate, NavLink, Outlet, useLocation } from 'react-router-dom';
import PreviewPane from './PreviewPane';
import HelpPanel from './tour/HelpPanel';
import TourRunner from './tour/TourRunner';
import { OVERVIEW, findGuide } from './tour/guides';
import { dismissGreeting, openPanel, resetView, startGuide, useTour } from './tour/tourStore';
import api from '../../utils/api';
import './Admin.css';
import './tour/Tour.css';

const navItems = [
  {
    to: '/admin', label: 'Content', end: true,
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>,
  },
  {
    to: '/admin/menu', label: 'Menu',
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>,
  },
  {
    to: '/admin/graduation', label: 'Graduation',
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/><line x1="22" y1="10" x2="22" y2="16"/></svg>,
  },
  {
    to: '/admin/weddings', label: 'Weddings',
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="14" r="6"/><circle cx="16" cy="14" r="6"/><path d="M8 8 6 4h4z"/></svg>,
  },
  {
    to: '/admin/team', label: 'Our Team',
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
  },
  {
    to: '/admin/services', label: 'Services',
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>,
  },
  {
    to: '/admin/contact', label: 'Contact',
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>,
  },
  {
    to: '/admin/theme', label: 'Theme',
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="13.5" cy="6.5" r="0.5" fill="currentColor"/><circle cx="17.5" cy="10.5" r="0.5" fill="currentColor"/><circle cx="8.5" cy="7.5" r="0.5" fill="currentColor"/><circle cx="6.5" cy="12.5" r="0.5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>,
  },
  {
    to: '/admin/seo', label: 'SEO',
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>,
  },
  {
    to: '/admin/images', label: 'Media',
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>,
  },
];

// Which public page the Preview button opens for each editor.
const previewPages = { '/admin/graduation': '/graduation', '/admin/weddings': '/weddings' };

const pageTitles = {
  '/admin': 'Content Editor',
  '/admin/menu': 'Menu',
  '/admin/graduation': 'Graduation Page',
  '/admin/weddings': 'Weddings',
  '/admin/team': 'Our Team',
  '/admin/services': 'Services',
  '/admin/contact': 'Contact Info',
  '/admin/theme': 'Theme & Colors',
  '/admin/seo': 'SEO Settings',
  '/admin/images': 'Media Library',
};

export default function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { run, panelOpen, met } = useTour();
  const helpButton = useRef(null);
  // While a walkthrough explains (or the help panel is open) the page behind it
  // can't be used; steps where the admin does the task leave it available.
  const pageLocked = panelOpen || Boolean(run && !findGuide(run.id).steps[run.index].act);

  useEffect(() => resetView, []);

  // Give the keyboard back to the help button when help closes.
  const helping = Boolean(run || panelOpen);
  const wasHelping = useRef(false);
  useEffect(() => {
    if (wasHelping.current && !helping) helpButton.current?.focus({ preventScroll: true });
    wasHelping.current = helping;
  }, [helping]);

  useEffect(() => {
    const token = localStorage.getItem('studio50_token');
    if (!token) {
      navigate('/admin/login');
      return;
    }
    // A stored token can still be expired; check before the editor looks ready.
    // A 401 here is handled by the api interceptor, which sends us to login.
    api.get('/api/auth/verify').catch(() => {});
  }, [navigate]);

  const logout = () => {
    localStorage.removeItem('studio50_token');
    navigate('/admin/login');
  };

  const currentTitle = pageTitles[location.pathname] || 'Dashboard';

  return (
    <>
    <div className="admin-layout" inert={pageLocked}>
      {sidebarOpen && <div className="admin-overlay" onClick={() => setSidebarOpen(false)} />}

      <aside className={`admin-sidebar ${sidebarOpen ? 'admin-sidebar--open' : ''}`}>
        <div className="admin-sidebar__header">
          <div className="admin-sidebar__brand">
            <div className="admin-sidebar__logo-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>
            </div>
            <div>
              <span className="admin-sidebar__logo">HMR</span>
              <span className="admin-sidebar__badge">CMS</span>
            </div>
          </div>
        </div>

        <div className="admin-sidebar__section-label">Main</div>
        <nav className="admin-sidebar__nav">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `admin-sidebar__link ${isActive ? 'admin-sidebar__link--active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <span className="admin-sidebar__icon">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="admin-sidebar__footer">
          <a href="/" target="_blank" rel="noopener noreferrer" className="admin-sidebar__link" data-tour="view-site">
            <span className="admin-sidebar__icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
            </span>
            View Site
          </a>
          <button className="admin-sidebar__link admin-sidebar__link--logout" onClick={logout}>
            <span className="admin-sidebar__icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
            </span>
            Logout
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <button className="admin-topbar__menu" onClick={() => setSidebarOpen(!sidebarOpen)}>
            <span /><span /><span />
          </button>
          <div className="admin-topbar__left">
            <h2 className="admin-topbar__title">{currentTitle}</h2>
            <span className="admin-topbar__breadcrumb">Dashboard / {currentTitle}</span>
          </div>
          <div className="admin-topbar__help-wrap">
            <button ref={helpButton} className="admin-topbar__preview-btn admin-topbar__help" data-tour="help" onClick={openPanel} aria-label="Show me around">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10"/>
                <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>
              </svg>
              <span>Show me around</span>
            </button>
            {!met && !helping && (
              <div className="admin-greeting" role="status">
                <p className="admin-greeting__title">New here?</p>
                <p>Take a two-minute tour, or open this button whenever you need help with something.</p>
                <div className="admin-greeting__actions">
                  <button type="button" className="admin-btn admin-btn--sm admin-btn--primary" onClick={() => startGuide(OVERVIEW.id)}>Show me around</button>
                  <button type="button" className="admin-btn admin-btn--sm" onClick={dismissGreeting}>Not now</button>
                </div>
              </div>
            )}
          </div>
          <button className="admin-topbar__preview-btn" data-tour="preview" aria-label="Preview" onClick={() => setPreviewOpen(true)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
              <circle cx="12" cy="12" r="3"/>
            </svg>
            <span>Preview</span>
          </button>
        </header>
        <div className="admin-main__content">
          <Outlet />
        </div>
      </main>
      {previewOpen && (
        <PreviewPane
          onClose={() => setPreviewOpen(false)}
          page={previewPages[location.pathname] || '/'}
        />
      )}
    </div>
    {panelOpen && <HelpPanel pathname={location.pathname} />}
    {run && <TourRunner run={run} onSidebar={setSidebarOpen} />}
    </>
  );
}
