import { Routes, Route } from 'react-router-dom';
import AdminLayout from '../components/admin/AdminLayout';
import ContentEditor from '../components/admin/ContentEditor';
import ServicesEditor from '../components/admin/ServicesEditor';
import ContactEditor from '../components/admin/ContactEditor';
import ThemeEditor from '../components/admin/ThemeEditor';
import ImageUploader from '../components/admin/ImageUploader';
import MenuEditor from '../components/admin/MenuEditor';
import SeoEditor from '../components/admin/SeoEditor';
import GraduationEditor from '../components/admin/GraduationEditor';
import WeddingsEditor from '../components/admin/WeddingsEditor';
import TeamEditor from '../components/admin/TeamEditor';

export default function AdminPage() {
  return (
    <Routes>
      <Route element={<AdminLayout />}>
        <Route index element={<ContentEditor />} />
        <Route path="menu" element={<MenuEditor />} />
        <Route path="graduation" element={<GraduationEditor />} />
        <Route path="weddings" element={<WeddingsEditor />} />
        <Route path="team" element={<TeamEditor />} />
        <Route path="services" element={<ServicesEditor />} />
        <Route path="contact" element={<ContactEditor />} />
        <Route path="theme" element={<ThemeEditor />} />
        <Route path="seo" element={<SeoEditor />} />
        <Route path="images" element={<ImageUploader />} />
      </Route>
    </Routes>
  );
}
