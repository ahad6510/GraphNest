export const metadata = {
  title: 'GraphNest | Live Coding & Interview Platform',
  description: 'Timed coding assessments and technical interview simulator.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, backgroundColor: '#0f0f0f' }}>
        {children}
      </body>
    </html>
  );
}