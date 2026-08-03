import React, { useState, useEffect } from 'react';

export default function AdminBankingSettingsModal({ isOpen, onClose }) {
  const [bankingSettings, setBankingSettings] = useState({
    bankName: '',
    accountName: '',
    accountNumber: '',
    branchCode: '',
    swiftCode: '',
    supportEmail: '',
    supportPhone: '',
  });

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  const fetchBankingSettings = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/settings/banking');
      if (!res.ok) throw new Error('Failed to load system banking settings');
      const data = await res.json();
      setBankingSettings({
        bankName: data.bankName || 'First National Bank (FNB)',
        accountName: data.accountName || 'Auctions Trading SA Trust Account',
        accountNumber: data.accountNumber || '62890123456',
        branchCode: data.branchCode || '250655',
        swiftCode: data.swiftCode || 'FIRNZAJJ',
        supportEmail: data.supportEmail || 'support@auctionstrading.co.za',
        supportPhone: data.supportPhone || '+27 (0)11 450 1234',
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      fetchBankingSettings();
    }
  }, [isOpen]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch('/api/admin/settings/banking', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bankingSettings),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update banking settings');

      setMessage('System trust banking details updated successfully!');
      setTimeout(() => {
        setMessage(null);
        onClose();
      }, 1200);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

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
      aria-label="Platform Banking and Support Settings"
    >
      <div className="glass-panel modal-content" style={modalStyle}>
        <div style={headerStyle}>
          <h3 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--text-primary)' }}>
            ⚙️ Platform Banking & Support Settings
          </h3>
          <button onClick={onClose} style={closeButtonStyle}>✕</button>
        </div>

        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
          Update the platform trust account details and support contacts rendered on all buyer invoices and seller payout statements.
        </p>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
            Loading platform banking settings...
          </div>
        ) : (
          <form onSubmit={handleSave}>
            {message && (
              <div style={successAlertStyle}>
                ✓ {message}
              </div>
            )}
            {error && (
              <div style={errorAlertStyle}>
                ⚠️ {error}
              </div>
            )}

            <div style={formGridStyle}>
              <div>
                <label style={labelStyle}>Bank Name</label>
                <input
                  type="text"
                  required
                  value={bankingSettings.bankName}
                  onChange={(e) => setBankingSettings({ ...bankingSettings, bankName: e.target.value })}
                  style={inputStyle}
                  placeholder="e.g. First National Bank (FNB)"
                />
              </div>

              <div>
                <label style={labelStyle}>Account Name / Beneficiary</label>
                <input
                  type="text"
                  required
                  value={bankingSettings.accountName}
                  onChange={(e) => setBankingSettings({ ...bankingSettings, accountName: e.target.value })}
                  style={inputStyle}
                  placeholder="e.g. Auctions Trading SA Trust Account"
                />
              </div>

              <div>
                <label style={labelStyle}>Account Number</label>
                <input
                  type="text"
                  required
                  value={bankingSettings.accountNumber}
                  onChange={(e) => setBankingSettings({ ...bankingSettings, accountNumber: e.target.value })}
                  style={inputStyle}
                  placeholder="e.g. 62890123456"
                />
              </div>

              <div>
                <label style={labelStyle}>Branch Code</label>
                <input
                  type="text"
                  required
                  value={bankingSettings.branchCode}
                  onChange={(e) => setBankingSettings({ ...bankingSettings, branchCode: e.target.value })}
                  style={inputStyle}
                  placeholder="e.g. 250655"
                />
              </div>

              <div>
                <label style={labelStyle}>SWIFT Code (Optional)</label>
                <input
                  type="text"
                  value={bankingSettings.swiftCode}
                  onChange={(e) => setBankingSettings({ ...bankingSettings, swiftCode: e.target.value })}
                  style={inputStyle}
                  placeholder="e.g. FIRNZAJJ"
                />
              </div>

              <div>
                <label style={labelStyle}>Support Contact Email</label>
                <input
                  type="email"
                  required
                  value={bankingSettings.supportEmail}
                  onChange={(e) => setBankingSettings({ ...bankingSettings, supportEmail: e.target.value })}
                  style={inputStyle}
                  placeholder="support@auctionstrading.co.za"
                />
              </div>

              <div>
                <label style={labelStyle}>Support Phone Number</label>
                <input
                  type="text"
                  required
                  value={bankingSettings.supportPhone}
                  onChange={(e) => setBankingSettings({ ...bankingSettings, supportPhone: e.target.value })}
                  style={inputStyle}
                  placeholder="+27 (0)11 450 1234"
                />
              </div>
            </div>

            <div style={actionRowStyle}>
              <button
                type="button"
                onClick={onClose}
                className="btn btn-secondary"
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
              >
                {saving ? 'Saving Settings...' : 'Save Banking Details'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// Inline Styles
const overlayStyle = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: 'rgba(0,0,0,0.75)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1000,
  padding: '1rem',
};

const modalStyle = {
  width: '100%',
  maxWidth: '650px',
  maxHeight: '90vh',
  overflowY: 'auto',
  padding: '2rem',
  background: 'var(--bg-secondary)',
  borderRadius: 'var(--radius-lg)',
  border: '1px solid var(--border-color)',
};

const headerStyle = {
  display: 'flex',
  justify: 'space-between',
  alignItems: 'center',
  marginBottom: '0.75rem',
};

const closeButtonStyle = {
  background: 'none',
  border: 'none',
  color: 'var(--text-muted)',
  fontSize: '1.2rem',
  cursor: 'pointer',
};

const formGridStyle = {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: '1rem',
  marginBottom: '1.5rem',
};

const labelStyle = {
  display: 'block',
  fontSize: '0.8rem',
  fontWeight: '600',
  color: 'var(--text-primary)',
  marginBottom: '0.35rem',
};

const inputStyle = {
  width: '100%',
  padding: '0.65rem 0.85rem',
  borderRadius: 'var(--radius-sm)',
  border: '1px solid var(--border-color)',
  background: 'var(--bg-tertiary)',
  color: 'var(--text-primary)',
  fontSize: '0.9rem',
};

const actionRowStyle = {
  display: 'flex',
  justify: 'flex-end',
  gap: '1rem',
  paddingTop: '1rem',
  borderTop: '1px solid var(--border-color)',
};

const successAlertStyle = {
  padding: '0.75rem 1rem',
  borderRadius: 'var(--radius-sm)',
  background: 'rgba(16, 185, 129, 0.15)',
  color: 'var(--accent-green)',
  border: '1px solid rgba(16, 185, 129, 0.3)',
  fontSize: '0.85rem',
  marginBottom: '1rem',
};

const errorAlertStyle = {
  padding: '0.75rem 1rem',
  borderRadius: 'var(--radius-sm)',
  background: 'rgba(239, 68, 68, 0.15)',
  color: '#ef4444',
  border: '1px solid rgba(239, 68, 68, 0.3)',
  fontSize: '0.85rem',
  marginBottom: '1rem',
};
