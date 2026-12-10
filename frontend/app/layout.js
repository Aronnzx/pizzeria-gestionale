import './globals.css';
import { AuthProvider, ToastProvider } from '@/components/providers';
import { CartProvider } from '@/components/Shop';

export const metadata = {
  title: 'Pizzeria Il Forno · Menù e ordini al tavolo',
  description: 'Sfoglia il menù, ordina dal tavolo con il QR e chiedi il conto dal telefono. Gestionale per sala, cassa, pizzeria e cucina.',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#b3261e',
};

export default function RootLayout({ children }) {
  return (
    <html lang="it">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=Roboto+Slab:wght@600;700&display=swap"
        />
      </head>
      <body>
        <AuthProvider>
          <ToastProvider>
            <CartProvider>{children}</CartProvider>
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
