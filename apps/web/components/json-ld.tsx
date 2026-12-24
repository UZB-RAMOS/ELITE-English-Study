/** Structured data for search engines. `<` is escaped so that no text can close the element. */
export function JsonLd({ data }: { data: Record<string, unknown>[] }) {
  if (data.length === 0) return null;
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data.map((item) => ({ '@context': 'https://schema.org', ...item }))).replace(/</g, '\\u003c') }}
    />
  );
}
