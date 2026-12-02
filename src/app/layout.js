import './globals.css';

export const metadata = {
  title: 'INFORMERCH — Official Merchandise HMIF Unsoed',
  description: 'Official Merchandise & Apparel Store HMIF Universitas Jenderal Soedirman',
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body className="bg-[#FAFAFA] text-zinc-900 antialiased">{children}</body>
    </html>
  );
}
