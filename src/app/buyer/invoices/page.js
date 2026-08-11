'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function BuyerInvoicesRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/dashboard?tab=invoices');
  }, [router]);

  return (
    <div className="container" style={{ padding: '4rem', textAlign: 'center' }}>
      <p style={{ color: 'var(--text-secondary)' }}>Redirecting to your Invoices in Dashboard...</p>
    </div>
  );
}
