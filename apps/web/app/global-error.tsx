'use client';

/** The last resort, when even the root layout failed: no styles, no translations, so it speaks all three languages. */
export default function GlobalError() {
  return (
    <html lang="uz">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          background: '#f3ede3',
          color: '#161213',
          fontFamily: 'system-ui, sans-serif',
          textAlign: 'center',
        }}
      >
        <main style={{ padding: 24 }}>
          <h1>Sahifa ochilmadi</h1>
          <p lang="ru">Страница не открылась.</p>
          <p lang="en">The page could not be opened.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ minHeight: 44, padding: '0 24px', border: 0, borderRadius: 10, background: '#dfb06c', color: '#161213', font: 'inherit', fontWeight: 700 }}
          >
            Qayta urinish
          </button>
        </main>
      </body>
    </html>
  );
}
