import Link from 'next/link';

export default function NotFound() {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 32, textAlign: 'center' }}>
      <div>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '2.2rem', margin: '0 0 8px' }}>
          Page Not Found
        </h1>
        <p style={{ color: 'var(--text-muted)', margin: '0 0 20px' }}>
          The page you are looking for does not exist in Browser Game Store.
        </p>
        <Link href="/" className="btn btn-primary">
          Back to Storefront
        </Link>
      </div>
    </div>
  );
}
