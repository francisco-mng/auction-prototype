'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';

export default function AdminCommissionRatesModal({ isOpen, onClose }) {
  const [mounted, setMounted] = useState(false);
  const [buyerRate, setBuyerRate] = useState('');
  const [sellerRate, setSellerRate] = useState('');
  const [vatRate, setVatRate] = useState('');
  const [note, setNote] = useState('');
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  const fetchRatesHistory = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/admin/commission-rates');
      if (!res.ok) throw new Error('Failed to load rates history');
      const data = await res.json();
      setHistory(data.rates || []);
      
      // Seed fields with current active rate
      if (data.rates && data.rates.length > 0) {
        const active = data.rates[0]; // sorted desc by effective date
        setBuyerRate((active.buyerPremiumRate * 100).toString());
        setSellerRate((active.sellerCommissionRate * 100).toString());
        setVatRate((active.vatRate * 100).toString());
      }
    } catch (err) {
      console.error(err);
      setErrorMsg(err.message);
    }
  };

  useEffect(() => {
    if (isOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      fetchRatesHistory();
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !mounted) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const bRate = parseFloat(buyerRate) / 100;
      const sRate = parseFloat(sellerRate) / 100;
      const vRate = parseFloat(vatRate) / 100;

      if (isNaN(bRate) || isNaN(sRate) || isNaN(vRate) || bRate < 0 || sRate < 0 || vRate < 0) {
        throw new Error('Please enter valid positive percentages');
      }

      const res = await fetch('http://localhost:5000/api/admin/commission-rates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          buyerPremiumRate: bRate,
          sellerCommissionRate: sRate,
          vatRate: vRate,
          note: note.trim()
        })
      });

      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Failed to update rates');

      setSuccessMsg('✨ Global rates updated successfully and recorded in audit trail!');
      setNote('');
      await fetchRatesHistory();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget && onClose) {
      onClose();
    }
  };

  const modalContent = (
    <div
      className="modal-overlay"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        background: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '1.5rem',
        paddingTop: 'calc(var(--header-height, 70px) + 1.5rem)',
        boxSizing: 'border-box',
        overflowY: 'auto',
      }}
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-label="Global Commission and VAT Settings"
    >
      <div 
        className="glass-panel modal-content" 
        style={{
          width: '100%',
          maxWidth: '750px',
          maxHeight: '85vh',
          overflowY: 'auto',
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-lg)',
          padding: '2rem',
          boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
          position: 'relative',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.5rem', margin: 0, color: 'var(--accent-gold)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            ⚙️ Global Commission & VAT Settings
          </h2>
          <button 
            onClick={onClose} 
            className="btn btn-secondary btn-sm" 
            style={{ padding: '0.4rem 0.8rem', cursor: 'pointer' }}
            title="Close modal"
          >
            ✕ Close
          </button>
        </div>

        {errorMsg && (
          <div style={{ padding: '0.75rem 1rem', background: 'rgba(244,63,94,0.1)', color: 'var(--accent-rose)', border: '1px solid rgba(244,63,94,0.2)', borderRadius: 'var(--radius-md)', marginBottom: '1rem', fontSize: '0.9rem' }}>
            ⚠️ {errorMsg}
          </div>
        )}

        {successMsg && (
          <div style={{ padding: '0.75rem 1rem', background: 'rgba(16,185,129,0.1)', color: 'var(--accent-green)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 'var(--radius-md)', marginBottom: '1rem', fontSize: '0.9rem' }}>
            {successMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ marginBottom: '2rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1.25rem', marginBottom: '1.25rem' }}>
            <div>
              <label className="form-label">Buyer Premium Rate (%)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="100"
                value={buyerRate}
                onChange={(e) => setBuyerRate(e.target.value)}
                required
                className="form-input"
                placeholder="e.g. 10"
              />
            </div>

            <div>
              <label className="form-label">Seller Commission Rate (%)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="100"
                value={sellerRate}
                onChange={(e) => setSellerRate(e.target.value)}
                required
                className="form-input"
                placeholder="e.g. 8"
              />
            </div>

            <div>
              <label className="form-label">VAT Rate (%)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="100"
                value={vatRate}
                onChange={(e) => setVatRate(e.target.value)}
                required
                className="form-input"
                placeholder="e.g. 15"
              />
            </div>
          </div>

          <div style={{ marginBottom: '1.25rem' }}>
            <label className="form-label">Audit Log Note / Reason for Rate Change *</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              required
              placeholder="e.g. Annual Q3 Fee Revision Approved by Executive Board"
              className="form-input"
            />
          </div>

          <div style={{ textAlign: 'right' }}>
            <button type="submit" disabled={loading} className="btn btn-primary">
              {loading ? 'Updating Rates...' : '💾 Update Global Rates'}
            </button>
          </div>
        </form>

        {/* Audit History Log */}
        <div>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '0.75rem', color: 'var(--text-primary)' }}>
            📜 Commission Rate Audit Log History
          </h3>

          {history.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>No historical rate updates recorded.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="custom-table" style={{ fontSize: '0.82rem' }}>
                <thead>
                  <tr>
                    <th>Effective Date</th>
                    <th>Buyer Premium</th>
                    <th>Seller Fee</th>
                    <th>VAT</th>
                    <th>Audit Note</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((record) => (
                    <tr key={record.id}>
                      <td>{new Date(record.effectiveFrom).toLocaleDateString()} {new Date(record.effectiveFrom).toLocaleTimeString()}</td>
                      <td>{(record.buyerPremiumRate * 100).toFixed(1)}%</td>
                      <td>{(record.sellerCommissionRate * 100).toFixed(1)}%</td>
                      <td>{(record.vatRate * 100).toFixed(1)}%</td>
                      <td>{record.note || 'Initial System Default'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div style={{ marginTop: '1.5rem', textAlign: 'right' }}>
          <button onClick={onClose} className="btn btn-secondary">
            Close
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
