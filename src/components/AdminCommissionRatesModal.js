import React, { useState, useEffect } from 'react';

export default function AdminCommissionRatesModal({ onClose }) {
  const [buyerRate, setBuyerRate] = useState('');
  const [sellerRate, setSellerRate] = useState('');
  const [vatRate, setVatRate] = useState('');
  const [note, setNote] = useState('');
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const fetchRatesHistory = async () => {
    try {
      const res = await fetch('/api/admin/commission-rates');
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
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchRatesHistory();
  }, []);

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

      const res = await fetch('/api/admin/commission-rates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          buyerPremiumRate: bRate,
          sellerCommissionRate: sRate,
          vatRate: vRate,
          reservePriceOptional,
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

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget && onClose) {
      onClose();
    }
  };

  return (
    <div
      className="modal-overlay"
      style={overlayStyle}
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-label="Global Commission and VAT Settings"
    >
      <div className="glass-panel modal-content" style={modalStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.5rem', margin: 0 }}>🛡️ Global Commission & VAT Settings</h2>
          <button onClick={onClose} className="btn btn-secondary btn-sm" style={{ padding: '0.25rem 0.5rem' }}>✕ Close</button>
        </div>

        {errorMsg && (
          <div style={{ padding: '0.75rem 1rem', background: 'rgba(244,63,94,0.1)', color: 'var(--accent-rose)', border: '1px solid rgba(244,63,94,0.2)', borderRadius: 'var(--radius-md)', marginBottom: '1rem', fontSize: '0.9rem' }}>
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div style={{ padding: '0.75rem 1rem', background: 'rgba(16,185,129,0.1)', color: 'var(--accent-green)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 'var(--radius-md)', marginBottom: '1rem', fontSize: '0.9rem' }}>
            {successMsg}
          </div>
        )}

        <div style={gridStyle}>
          {/* Rates Form */}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <h3 style={sectionHeaderStyle}>Adjust Rates</h3>
            
            <div className="form-group">
              <label className="form-label">Buyer Premium Rate (%)</label>
              <input 
                type="number" 
                step="0.1" 
                min="0"
                value={buyerRate} 
                onChange={e => setBuyerRate(e.target.value)} 
                className="form-input"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Seller Commission Rate (%)</label>
              <input 
                type="number" 
                step="0.1" 
                min="0"
                value={sellerRate} 
                onChange={e => setSellerRate(e.target.value)} 
                className="form-input"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">VAT Rate (%)</label>
              <input 
                type="number" 
                step="0.1" 
                min="0"
                value={vatRate} 
                onChange={e => setVatRate(e.target.value)} 
                className="form-input"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Change Justification Note</label>
              <textarea 
                placeholder="Specify the reason for modifying the rate config (e.g. FY2026 Tax Adjustments)..."
                value={note} 
                onChange={e => setNote(e.target.value)} 
                className="form-input"
                rows="2"
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ marginTop: '0.5rem' }} disabled={loading}>
              {loading ? 'Saving Rates...' : 'Apply & Save Config'}
            </button>
          </form>

          {/* Audit History Log */}
          <div>
            <h3 style={sectionHeaderStyle}>Change Log Audit History</h3>
            <div style={historyContainerStyle}>
              {history.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>No history records found.</p>
              ) : (
                history.map((record, index) => (
                  <div key={record.id} style={historyCardStyle(index === 0)}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                      <span style={{ fontWeight: 'bold', fontSize: '0.85rem', color: index === 0 ? 'var(--accent-gold)' : 'var(--text-primary)' }}>
                        {index === 0 ? '✨ Active Configuration' : `Version #${history.length - index}`}
                      </span>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {new Date(record.effectiveFrom).toLocaleDateString()} {new Date(record.effectiveFrom).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                      Buyer: <strong>{(record.buyerPremiumRate * 100).toFixed(1)}%</strong> | Seller: <strong>{(record.sellerCommissionRate * 100).toFixed(1)}%</strong> | VAT: <strong>{(record.vatRate * 100).toFixed(1)}%</strong> | Reserve: <strong>{record.reservePriceOptional ? 'Optional' : 'Required'}</strong>
                    </div>
                    {record.note && (
                      <div style={{ fontSize: '0.75rem', fontStyle: 'italic', color: 'var(--text-muted)', borderTop: '1px solid var(--border-color)', paddingTop: '0.25rem', marginTop: '0.25rem' }}>
                        &quot;{record.note}&quot;
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Styles
const overlayStyle = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: 'rgba(0,0,0,0.7)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1000,
  padding: '1rem',
};

const modalStyle = {
  width: '100%',
  maxWidth: '900px',
  maxHeight: '90vh',
  overflowY: 'auto',
  padding: '2rem',
  background: 'var(--bg-secondary)',
  borderRadius: 'var(--radius-lg)',
  border: '1px solid var(--border-color)',
};

const gridStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))',
  gap: '2rem',
};

const sectionHeaderStyle = {
  fontSize: '1.1rem',
  margin: '0 0 1rem 0',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
  color: 'var(--text-primary)',
  borderBottom: '1px solid var(--border-color)',
  paddingBottom: '0.5rem',
};

const historyContainerStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.75rem',
  maxHeight: '400px',
  overflowY: 'auto',
  paddingRight: '0.5rem',
};

const historyCardStyle = (isActive) => ({
  padding: '0.75rem',
  background: 'var(--bg-tertiary)',
  borderRadius: 'var(--radius-sm)',
  border: `1px solid ${isActive ? 'var(--accent-gold)' : 'var(--border-color)'}`,
});
