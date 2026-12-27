import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../utils/api';
import Navbar from '../components/layout/Navbar';
import BackToTop from '../components/ui/BackToTop';
import EditableSection from '../components/ui/EditableSection';
import ContactSection from '../components/sections/ContactSection';
import WeddingHero from '../components/weddings/WeddingHero';
import { WeddingExperience, WeddingPortfolio, WeddingShowcase } from '../components/weddings/WeddingSections';
import '../components/graduation/Graduation.css';
import '../components/weddings/Weddings.css';

export default function WeddingsPage() {
  const [data, setData] = useState(null);
  const [searchParams] = useSearchParams();
  const editMode = searchParams.get('edit') === '1';

  useEffect(() => {
    api.get('/api/weddings').then((res) => setData(res.data)).catch(() => {});
  }, []);

  const editable = (label, children) => (
    <EditableSection editMode={editMode} section="weddings" label={label}>{children}</EditableSection>
  );

  return (
    <div className="grad-page wed-page">
      <a className="skip-link" href="#main">Skip to content</a>
      <Navbar />
      <main id="main">
        {data ? (
          <>
            {editable('Weddings Hero', <WeddingHero hero={data.page.hero} />)}
            {editable('Wedding Experience', <WeddingExperience block={data.page.experience} />)}
            {editable('Wedding Galleries', <WeddingShowcase block={data.page.showcase} weddings={data.weddings} />)}
            {editable('Wedding Portfolio', <WeddingPortfolio block={data.page.portfolio} />)}
          </>
        ) : (
          <WeddingHero hero={null} />
        )}
        <EditableSection editMode={editMode} section="contact" label="Contact"><ContactSection /></EditableSection>
      </main>
      <BackToTop />
    </div>
  );
}
