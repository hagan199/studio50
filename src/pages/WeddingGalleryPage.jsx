import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import api from '../utils/api';
import Navbar from '../components/layout/Navbar';
import BackToTop from '../components/ui/BackToTop';
import ContactSection from '../components/sections/ContactSection';
import GalleryGate from '../components/weddings/GalleryGate';
import GalleryView from '../components/weddings/GalleryView';
import WeddingHero from '../components/weddings/WeddingHero';
import { weddingTheme } from '../utils/weddingColors';
import { VIEWS, coupleNames, viewPath } from '../utils/weddings';
import '../components/graduation/Graduation.css';
import '../components/weddings/Weddings.css';

const SITE_TITLE = 'studio50';
const MIN_REFRESH_GAP_MS = 30 * 1000;

const PROBLEMS = {
  404: ['Wedding not found', 'Please check that you have the complete link.'],
  410: ['This gallery is closed', 'Access to these photographs has been turned off. Please ask the couple for help.'],
  error: ['Something went wrong', 'We couldn’t load this gallery. Please try again shortly.'],
};

export default function WeddingGalleryPage() {
  const { slug, view: address } = useParams();
  const view = VIEWS.some(([key]) => key === address) ? address : '';
  const [searchParams] = useSearchParams();
  const preview = searchParams.get('preview') === '1';
  const [state, setState] = useState({ status: 'loading' });
  const [downloadError, setDownloadError] = useState('');
  const lastLoad = useRef(0);

  const base = `/api/weddings/g/${encodeURIComponent(slug)}`;
  const params = preview ? { preview: 1 } : undefined;

  const load = useCallback(async ({ background = false } = {}) => {
    lastLoad.current = Date.now();
    try {
      const res = await api.get(base, { params: preview ? { preview: 1 } : undefined });
      setState(res.data);
    } catch (err) {
      const code = err.response?.status;
      // Keep showing the page if a background refresh merely lost connection.
      if (background && !code) return;
      setState({ status: 'problem', code: PROBLEMS[code] ? code : 'error' });
    }
  }, [base, preview]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    setState({ status: 'loading' });
    load();
  }, [load]);

  // Photo links are temporary: renew them before they run out.
  useEffect(() => {
    if (state.status !== 'open') return undefined;
    const timer = setTimeout(() => load({ background: true }), state.refreshInMs);
    return () => clearTimeout(timer);
  }, [state, load]);

  // A phone that slept past the expiry wakes up with dead links.
  const onImageError = useCallback(() => {
    if (Date.now() - lastLoad.current > MIN_REFRESH_GAP_MS) load({ background: true });
  }, [load]);

  // An older link still opens the page; show and share the current one.
  const navigate = useNavigate();
  useEffect(() => {
    if (state.slug && state.slug !== slug) navigate({ pathname: viewPath(state.slug, view), search: window.location.search }, { replace: true });
  }, [state.slug, slug, view, navigate]);

  const title = state.wedding ? coupleNames(state.wedding) : '';
  useEffect(() => {
    if (!title) return undefined;
    document.title = `${title} — ${SITE_TITLE}`;
    return () => { document.title = SITE_TITLE; };
  }, [title]);

  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  const unlock = async (password) => {
    const res = await api.post(`${base}/unlock`, { password });
    lastLoad.current = Date.now();
    // Unlocking further down an open page keeps the guest where they are.
    if (state.status === 'locked') window.scrollTo({ top: 0, behavior: 'instant' });
    setState(res.data);
  };

  const leave = async () => {
    await api.post(`${base}/lock`).catch(() => {});
    load();
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const download = async (what) => {
    setDownloadError('');
    try {
      const res = await api.post(`${base}/download`, what, { params });
      const link = document.createElement('a');
      link.href = res.data.url;
      link.download = '';
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      if ([403, 404, 410].includes(err.response?.status)) load(); // signed out, revoked or removed
      setDownloadError(err.response?.data?.error || 'The download could not start. Please try again.');
      setTimeout(() => setDownloadError(''), 5000);
    }
  };

  const [heading, message] = PROBLEMS[state.code] || [];

  return (
    <div className="grad-page wed-page">
      <a className="skip-link" href="#main">Skip to content</a>
      <Navbar />
      <main id="main">
        {state.status === 'loading' && <WeddingHero hero={null} couple />}
        {state.status === 'problem' && (
          <WeddingHero hero={{ label: 'Weddings', headline: heading, subheadline: message }}>
            <div className="hero-buttons">
              <Link to="/weddings" className="button hero-btn primary"><span>Back to Weddings</span></Link>
            </div>
          </WeddingHero>
        )}
        {/* The couple's colours: only their own sections, not the menu or footer. */}
        <div className="wed-theme" style={weddingTheme(state.wedding?.colors)}>
        {state.status === 'locked' && <GalleryGate key={slug} wedding={state.wedding} onUnlock={unlock} />}
        {state.status === 'open' && (
          <GalleryView
            key={slug}
            slug={slug}
            view={view}
            wedding={state.wedding}
            onDownload={download}
            onImageError={onImageError}
            onLeave={leave}
            onUnlock={unlock}
            downloadError={downloadError}
            preview={preview}
          />
        )}
        </div>
        <ContactSection />
      </main>
      {preview && state.status === 'open' && (
        <div className="wed-toast wed-toast--info" role="status">Admin preview — this shows everything. Visitors see what you chose under Visibility, once it is published.</div>
      )}
      <BackToTop />
    </div>
  );
}
