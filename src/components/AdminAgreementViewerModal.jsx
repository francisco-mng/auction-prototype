'use client';

import React, { useState, useEffect } from 'react';

export default function AdminAgreementViewerModal({ sellerId, sellerName, onClose }) {
  const [agreements, setAgreements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!sellerId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    fetch(`http://localhost:5000/api/users/${sellerId}/seller-agreements`)
      .then(res => (res.ok ? res.json() : Promise.reject('Failed to load agreement')))
      .then(data => setAgreements(data))
      .catch(err => setError(err.toString()))
      .finally(() => setLoading(false));
  }, [sellerId]);

  if (!sellerId) return null;

  const latestAgreement = agreements[0];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        background: 'rgba(0,0,0,0.75)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem'
      }}
      onClick={onClose}
    >
      <div
        className="glass-panel"
        style={{
          width: '100%',
          maxWidth: '750px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-lg)',
          overflow: 'hidden'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'linear-gradient(135deg, rgba(217, 119, 6, 0.15), transparent)' }}>
          <div>
            <span style={{ fontSize: '0.75rem', fontWeight: '700', textTransform: 'uppercase', color: 'var(--accent-gold)' }}>Legal Compliance Audit</span>
            <h2 style={{ fontSize: '1.3rem', margin: 0, color: 'var(--text-primary)' }}>Signed Master Consignment Agreement — {sellerName}</h2>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontSize: '1.5rem', cursor: 'pointer' }}>&times;</button>
        </div>

        <div style={{ padding: '1.5rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {loading ? (
            <p style={{ color: 'var(--text-muted)' }}>Loading signed agreement records...</p>
          ) : error || !latestAgreement ? (
            <div className="badge badge-closed" style={{ width: '100%', padding: '0.75rem', justifyContent: 'center' }}>
              {error || 'No signed seller agreement on file for this user.'}
            </div>
          ) : (
            <>
              {/* Metadata Card */}
              <div style={{ background: 'var(--bg-tertiary)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
                <div>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block' }}>Signed Date & Time</span>
                  <strong style={{ fontSize: '0.85rem' }}>{new Date(latestAgreement.signedAt).toLocaleString('en-ZA')}</strong>
                </div>
                <div>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block' }}>IP Address Snapshot</span>
                  <strong style={{ fontSize: '0.85rem' }}>{latestAgreement.ipAddress || '127.0.0.1'}</strong>
                </div>
                <div>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block' }}>Payout Bank Account</span>
                  <strong style={{ fontSize: '0.85rem' }}>{latestAgreement.bankName} (Acc: {latestAgreement.accountNumber})</strong>
                </div>
              </div>

              {/* Acknowledged Terms */}
              <div>
                <h4 style={{ fontSize: '0.95rem', color: 'var(--accent-gold)', marginBottom: '0.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.25rem' }}>
                  ⚖️ Legal Acknowledgment & Terms
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  <div>✅ Agreed to Commission deduction + VAT on commission.</div>
                  <div>✅ Agreed to 7 working day payout window following auction conclusion.</div>
                  <div>✅ Agreed to Non-reserve sale condition once cataloged.</div>
                  <div>✅ Agreed to job lot / individual item listing discretion.</div>
                  <div>✅ Agreed to auto-relist unsold items & 5 day collection rule.</div>
                  <div>✅ Agreed to unpaid buyer relist procedure.</div>
                  <div>✅ Agreed to 15% admin fee on description dispute refunds.</div>
                  <div>✅ Confirmed receipt and acceptance of Seller Information Letter & Policies.</div>
                </div>
              </div>

              {/* Digital Signature Canvas Rendering */}
              <div>
                <h4 style={{ fontSize: '0.95rem', color: 'var(--accent-gold)', marginBottom: '0.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.25rem' }}>
                  ✍️ Executed Digital Signature
                </h4>
                <div style={{ background: '#FFF', padding: '0.5rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', display: 'inline-block' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={latestAgreement.digitalSignatureBase64}
                    alt="Digital Signature"
                    style={{ maxHeight: '120px', maxWidth: '300px', objectFit: 'contain' }}
                  />
                </div>
              </div>
            </>
          )}
        </div>

        <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid var(--border-color)', textAlign: 'right' }}>
          <button onClick={onClose} className="btn btn-secondary">Close Audit View</button>
        </div>
      </div>
    </div>
  );
}
