import './globals.css';
import RouteLoader from '../components/RouteLoader';
import { LanguageProvider } from '../components/LanguageProvider';

export const metadata = {
  title: 'GMC Technology | منصات تعليمية وحلول برمجية',
  description:
    'متخصصون في بناء المنصات التعليمية (LMS) وتطبيقات المدرسين والمواقع الاحترافية — من التصميم للإطلاق والدعم المستمر.',
};

const FAVICON_URI =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%2304060f'/%3E%3Cpath d='M12 9L6 16l6 7M20 9l6 7-6 7' stroke='%2343C6F7' stroke-width='3' fill='none' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E";

export default function RootLayout({ children }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <link rel="icon" href={FAVICON_URI} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Inter:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <LanguageProvider>
          <RouteLoader />
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}

