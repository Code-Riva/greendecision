import type { Metadata } from 'next';
import { ProjectProvider } from '@/context/ProjectContext';
import './globals.css';

export const metadata: Metadata = {
  title: 'GreenDecision — Sistem Pendukung Keputusan AHP–SAW',
  description:
    'Platform pendukung keputusan AHP–SAW untuk mengevaluasi kelayakan dan menentukan prioritas pendanaan berkelanjutan.',
  icons: {
    icon: '/icon.svg',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen antialiased">
        <ProjectProvider>{children}</ProjectProvider>
      </body>
    </html>
  );
}
