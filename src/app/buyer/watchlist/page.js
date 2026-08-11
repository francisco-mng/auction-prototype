'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function BuyerWatchlistRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/dashboard?tab=watchlist');
  }, [router]);

  return (
    <div className="container" style={{ padding: '4rem', textAlign: 'center' }}>
      <p style={{ color: 'var(--text-secondary)' }}>Redirecting to your Watchlist in Dashboard...</p>
    </div>
  );
}
