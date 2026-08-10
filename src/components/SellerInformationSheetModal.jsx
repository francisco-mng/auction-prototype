'use client';

import React, { useState } from 'react';
import DigitalSignatureCanvas from './DigitalSignatureCanvas';
import { useAuctions } from '@/context/AuctionContext';

export default function SellerInformationSheetModal({ isOpen, onClose, currentUser, onSubmitted }) {
  let activeConfig = null;
  try {
    const ctx = useAuctions();
    activeConfig = ctx?.activeConfig;
  } catch {
    activeConfig = null;
  }
  const sellerCommRate = activeConfig?.sellerCommissionRate ? (activeConfig.sellerCommissionRate * 100).toFixed(0) : '15';
  const [bankName, setBankName] = useState(currentUser?.bankName || '');
  const [accountHolder, setAccountHolder] = useState(currentUser?.accountHolder || currentUser?.name || '');
  const [accountNumber, setAccountNumber] = useState(currentUser?.accountNumber || '');
  const [cellPhoneNumber, setCellPhoneNumber] = useState(currentUser?.cellPhoneNumber || '');
  const [signatureData, setSignatureData] = useState('');
  
  const [inventory, setInventory] = useState([
    { description: '', quantity: 1, conditionOrFaults: 'Good' }
  ]);
  
  const [terms, setTerms] = useState({
    commission: true,
    payout: true,
    nonReserve: true,
    jobLot: true,
    autoRelist: true,
    unpaidBuyer: true,
    refundFee: true,
    infoLetter: true
  });
  
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget && onClose) {
      onClose();
    }
  };

  if (!isOpen) return null;

  const handleAddInventoryRow = () => {
    setInventory([...inventory, { description: '', quantity: 1, conditionOrFaults: 'Good' }]);
  };

  const handleRemoveInventoryRow = (index) => {
    setInventory(inventory.filter((_, i) => i !== index));
  };

  const handleInventoryChange = (index, field, value) => {
    const updated = [...inventory];
    updated[index][field] = value;
    setInventory(updated);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!signatureData) {
      setError('Please draw your digital signature before submitting.');
      return;
    }

    if (!bankName || !accountHolder || !accountNumber) {
      setError('Complete banking details are required.');
      return;
    }

    const allTermsAccepted = Object.values(terms).every(Boolean);
    if (!allTermsAccepted) {
      setError('You must accept all terms and conditions to proceed.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('http://localhost:5000/api/users/me/seller-agreement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          digitalSignatureBase64: signatureData,
          bankName,
          accountHolder,
          accountNumber,
          cellPhoneNumber,
          inventoryItems: inventory.filter(i => i.description.trim().length > 0)
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit seller agreement.');
      }

      if (onSubmitted) onSubmitted();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 999,
        background: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem',
        overflowY: 'auto'
      }}
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-label="Seller Information Sheet and Agreement"
    >
      <div 
        className="glass-panel"
        style={{
          width: '100%',
          maxWidth: '900px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.5)',
          overflow: 'hidden',
          margin: 'auto'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div 
          style={{
            padding: '1.25rem 1.5rem',
            borderBottom: '1px solid var(--border-color)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: 'linear-gradient(135deg, rgba(217, 119, 6, 0.15), transparent)'
          }}
        >
          <div>
            <span style={{ fontSize: '0.75rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--accent-gold)' }}>
              Auctions Trading SA
            </span>
            <h2 style={{ fontSize: '1.35rem', fontWeight: '800', margin: 0, color: 'var(--text-primary)' }}>
              Seller Information Sheet & Agreement
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-secondary)',
              fontSize: '1.75rem',
              fontWeight: 'bold',
              cursor: 'pointer',
              lineHeight: 1
            }}
          >
            &times;
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} style={{ padding: '1.5rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1.5rem', flex: 1 }}>
          {error && (
            <div className="badge badge-closed" style={{ width: '100%', padding: '0.75rem', justifyContent: 'center' }}>
              {error}
            </div>
          )}

          {/* User Meta Card */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', padding: '1rem', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
            <div>
              <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: '600' }}>Seller Name</span>
              <span style={{ fontWeight: '700', color: 'var(--text-primary)', fontSize: '0.95rem' }}>{currentUser?.name || 'N/A'}</span>
            </div>
            <div>
              <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: '600' }}>Email / Account</span>
              <span style={{ fontWeight: '700', color: 'var(--text-primary)', fontSize: '0.95rem' }}>{currentUser?.email || 'N/A'}</span>
            </div>
            <div>
              <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: '600' }}>ID Number</span>
              <span style={{ fontWeight: '700', color: 'var(--text-primary)', fontSize: '0.95rem' }}>{currentUser?.idNumber || 'Standard Verification'}</span>
            </div>
          </div>

          {/* Terms & Conditions Acknowledgments */}
          <div>
            <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: 'var(--text-primary)', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '0.75rem' }}>
              Seller Acknowledgments & Terms
            </h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {[
                { key: 'commission', label: `1. A ${sellerCommRate}% commission fee plus VAT on commission will be deducted from the selling price of goods.` },
                { key: 'payout', label: '2. Payment for goods sold on auction will be completed on the 7th working day following auction conclusion.' },
                { key: 'nonReserve', label: '3. All goods will be sold non-reserve, and cannot be withdrawn once cataloged.' },
                { key: 'jobLot', label: '4. Listed goods can either be sold individually or as a job lot at the discretion of Auctions Trading SA.' },
                { key: 'autoRelist', label: '5. Unsold goods are automatically relisted once. If unsold after relist, goods must be collected within 5 working days or discarded.' },
                { key: 'unpaidBuyer', label: '6. Items unpaid by buyers are marked "Not Sold", auto-deducted from payout, and relisted in the following auction.' },
                { key: 'refundFee', label: '7. Seller is responsible for accurate item descriptions. Faulty description refunds incur a 15% admin fee plus courier & repair deductions from payouts.' },
                { key: 'infoLetter', label: '8. I confirm I have read and agree to the Seller Information Letter & Policies.' }
              ].map(({ key, label }) => (
                <label key={key} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', padding: '0.5rem', borderRadius: 'var(--radius-sm)', cursor: 'pointer', background: 'rgba(255,255,255,0.01)' }}>
                  <input
                    type="checkbox"
                    checked={terms[key]}
                    onChange={(e) => setTerms({ ...terms, [key]: e.target.checked })}
                    style={{ marginTop: '0.2rem', accentColor: 'var(--accent-gold)', width: '16px', height: '16px', flexShrink: 0 }}
                  />
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Banking Details */}
          <div>
            <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: 'var(--text-primary)', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '0.75rem' }}>
              Payout Banking Details
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label className="form-label">Bank Name *</label>
                <input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="e.g. First National Bank / Capitec"
                  className="form-input"
                  required
                />
              </div>
              <div>
                <label className="form-label">Account Holder Name *</label>
                <input
                  type="text"
                  value={accountHolder}
                  onChange={(e) => setAccountHolder(e.target.value)}
                  placeholder="Full name on bank account"
                  className="form-input"
                  required
                />
              </div>
              <div>
                <label className="form-label">Account Number *</label>
                <input
                  type="text"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="Bank Account Number"
                  className="form-input"
                  required
                />
              </div>
              <div>
                <label className="form-label">Cell Phone Number</label>
                <input
                  type="text"
                  value={cellPhoneNumber}
                  onChange={(e) => setCellPhoneNumber(e.target.value)}
                  placeholder="Contact cell number"
                  className="form-input"
                />
              </div>
            </div>
          </div>

          {/* Inventory Form */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '0.75rem' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: 'var(--text-primary)', margin: 0 }}>
                Lot Goods Inventory (Items to Sell)
              </h3>
              <button
                type="button"
                onClick={handleAddInventoryRow}
                className="btn btn-secondary btn-sm"
                style={{ fontSize: '0.75rem' }}
              >
                + Add Item
              </button>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {inventory.map((item, index) => (
                <div key={index} style={{ display: 'grid', gridTemplateColumns: '3fr 1fr 2fr auto', gap: '0.75rem', alignItems: 'center', background: 'var(--bg-tertiary)', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
                  <div>
                    <input
                      type="text"
                      placeholder="Item Description (e.g. Samsung 55 Smart TV)"
                      value={item.description}
                      onChange={(e) => handleInventoryChange(index, 'description', e.target.value)}
                      className="form-input"
                      style={{ fontSize: '0.8rem', padding: '0.4rem 0.6rem' }}
                    />
                  </div>
                  <div>
                    <input
                      type="number"
                      min={1}
                      placeholder="Qty"
                      value={item.quantity}
                      onChange={(e) => handleInventoryChange(index, 'quantity', parseInt(e.target.value) || 1)}
                      className="form-input"
                      style={{ fontSize: '0.8rem', padding: '0.4rem 0.6rem' }}
                    />
                  </div>
                  <div>
                    <input
                      type="text"
                      placeholder="Condition / Faults"
                      value={item.conditionOrFaults}
                      onChange={(e) => handleInventoryChange(index, 'conditionOrFaults', e.target.value)}
                      className="form-input"
                      style={{ fontSize: '0.8rem', padding: '0.4rem 0.6rem' }}
                    />
                  </div>
                  <div>
                    {inventory.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveInventoryRow(index)}
                        style={{ background: 'none', border: 'none', color: 'var(--accent-rose)', fontWeight: '700', fontSize: '0.8rem', cursor: 'pointer' }}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Digital Signature Canvas */}
          <div>
            <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: 'var(--text-primary)', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '0.75rem' }}>
              Digital Signature *
            </h3>
            <DigitalSignatureCanvas
              onSave={(data) => setSignatureData(data)}
              onClear={() => setSignatureData('')}
            />
          </div>

          {/* Actions */}
          <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1rem', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn btn-primary"
            >
              {submitting ? 'Signing & Submitting...' : 'Sign & Submit Seller Agreement'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
