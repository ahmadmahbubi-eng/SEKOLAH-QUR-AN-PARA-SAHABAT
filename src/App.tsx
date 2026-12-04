import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { SqpsProvider } from './context/SqpsContext';
import { HomePage } from './pages/HomePage';
import { CampusDetailPage } from './pages/CampusDetailPage';
import { EducationUnitPage } from './pages/EducationUnitPage';
import {
  AboutPage,
  BrochuresPage,
  CalendarPage,
  CampusesDirectoryPage,
  ContactPage,
  GalleryPage,
  NewsPage,
  ProgramsPage,
} from './pages/PublicSecondaryPages';
import { PpdbPage } from './pages/PpdbPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

export default function App() {
  return (
    <SqpsProvider>
      <BrowserRouter>
        <Routes>
          {/* Central Website */}
          <Route path="/" element={<HomePage />} />
          <Route path="/tentang" element={<AboutPage />} />
          <Route path="/kampus" element={<CampusesDirectoryPage />} />
          <Route path="/program" element={<ProgramsPage />} />
          <Route path="/galeri" element={<GalleryPage />} />
          <Route path="/berita" element={<NewsPage />} />
          <Route path="/kalender" element={<CalendarPage />} />
          <Route path="/brosur" element={<BrochuresPage />} />
          <Route path="/spmb" element={<PpdbPage />} />
          <Route path="/ppdb" element={<PpdbPage />} />
          <Route path="/kontak" element={<ContactPage />} />

          {/* Dynamic Multi-Campus & Education Level Routes */}
          <Route path="/kampus/:campusSlug" element={<CampusDetailPage />} />
          <Route path="/kampus/:campusSlug/:educationSlug" element={<EducationUnitPage />} />

          {/* Centralized Admin Portal */}
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/admin/kampus/:campusSlug" element={<AdminDashboardPage />} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </SqpsProvider>
  );
}
