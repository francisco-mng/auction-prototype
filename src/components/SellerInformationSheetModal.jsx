'use client';

import React, { useState } from 'react';
import DigitalSignatureCanvas from './DigitalSignatureCanvas';
import { AuctionContext } from '@/context/AuctionContext';

export default function SellerInformationSheetModal({ isOpen, onClose, currentUser, onSubmitted }) {
  const ctx = React.useContext(AuctionContext);
  const activeConfig = ctx?.activeConfig;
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
  const [isSubmittedSuccess, setIsSubmittedSuccess] = useState(false);

  React.useEffect(() => {
    if (!isOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsSubmittedSuccess(false);
      return;
    }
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
      setIsSubmittedSuccess(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinishAndNavigate = () => {
    onClose();
    setTimeout(() => {
      const elem = document.getElementById('consignment-batch-builder');
      if (elem) {
        elem.scrollIntoView({ behavior: 'smooth', block: 'start' });
        const input = elem.querySelector('input, textarea');
        if (input) input.focus();
      }
    }, 150);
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
        {isSubmittedSuccess ? (
          <div style={{ padding: '2.5rem 1.5rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.25rem', overflowY: 'auto' }}>
            <div style={{
              width: '80px',
              height: '80px',
              borderRadius: '50%',
              background: 'rgba(16, 185, 129, 0.15)',
              border: '2px solid var(--accent-green)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '2.5rem',
              boxShadow: '0 0 25px rgba(16, 185, 129, 0.3)'
            }}>
              ✅
            </div>

            <div>
              <span style={{ fontSize: '0.75rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--accent-green)' }}>
                Database Persistence Confirmed
              </span>
              <h2 style={{ fontSize: '1.6rem', fontWeight: '800', margin: '0.25rem 0 0.5rem 0', color: 'var(--text-primary)' }}>
                Master Seller Agreement Signed & Saved!
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', maxWidth: '560px', margin: '0 auto', lineHeight: 1.5 }}>
                Your digital signature, accepted terms & conditions, and payout banking details (<strong>{bankName}</strong>) have been securely registered on our server. Your account is now fully qualified for physical consignment!
              </p>
            </div>

            <div style={{ width: '100%', maxWidth: '580px', background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '1.25rem', textAlign: 'left' }}>
              <h4 style={{ margin: '0 0 0.75rem 0', fontSize: '0.95rem', color: 'var(--accent-gold)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                📋 Next Steps for Consignment Drop-Off
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
                  <span style={{ background: 'var(--accent-gold)', color: '#000', fontWeight: '800', width: '22px', height: '22px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', flexShrink: 0 }}>1</span>
                  <div>
                    <strong style={{ color: 'var(--text-primary)' }}>Pre-Register Your Goods Online:</strong> Declare your items on the next screen to generate your unique warehouse intake <strong>Reference Code</strong> (e.g. <code>D4A-2026-0001</code>).
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
                  <span style={{ background: 'var(--accent-gold)', color: '#000', fontWeight: '800', width: '22px', height: '22px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', flexShrink: 0 }}>2</span>
                  <div>
                    <strong style={{ color: 'var(--text-primary)' }}>Drop Off at Warehouse:</strong> Bring items to 14 Auction Way and quote your Reference Code to warehouse staff for instant intake.
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleFinishAndNavigate}
              className="btn btn-primary"
              style={{ padding: '0.85rem 2.25rem', fontSize: '0.95rem', fontWeight: '700', marginTop: '0.5rem' }}
            >
              Proceed to Create Consignment Batch ➔
            </button>
          </div>
        ) : (
          <>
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
            <div style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '0.75rem' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: 'var(--text-primary)', margin: 0 }}>
                Seller Acknowledgments & Terms
              </h3>
              <span style={{ fontSize: '0.82rem', color: 'var(--accent-gold)', display: 'block', marginTop: '0.25rem', fontWeight: '600' }}>
                👉 Please read and check each box below to acknowledge agreement to our terms & conditions.
              </span>
            </div>
            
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
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '0.5rem' }}>
              <div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: 'var(--text-primary)', margin: 0 }}>
                  Lot Goods Inventory (Initial Delivery Items)
                </h3>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginTop: '0.2rem' }}>
                  List the items you plan to drop off. Quantity & condition default automatically but can be customized.
                </span>
              </div>
              <button
                type="button"
                onClick={handleAddInventoryRow}
                className="btn btn-secondary btn-sm"
                style={{ fontSize: '0.75rem' }}
              >
                + Add Item
              </button>
            </div>
            
            {/* Column Headers */}
            <div style={{ display: 'grid', gridTemplateColumns: '3fr 1fr 2fr auto', gap: '0.75rem', padding: '0 0.5rem 0.35rem 0.5rem', fontSize: '0.72rem', fontWeight: '700', color: 'var(--accent-gold)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              <span>1. Item Description *</span>
              <span>2. Quantity *</span>
              <span>3. Item Condition *</span>
              <span></span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {inventory.map((item, index) => (
                <div key={index} style={{ display: 'grid', gridTemplateColumns: '3fr 1fr 2fr auto', gap: '0.75rem', alignItems: 'center', background: 'var(--bg-tertiary)', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
                  <div>
                    <input
                      type="text"
                      placeholder="e.g. Samsung 55 Smart TV 4K"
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
                      placeholder="Qty (1)"
                      value={item.quantity}
                      onChange={(e) => handleInventoryChange(index, 'quantity', parseInt(e.target.value) || 1)}
                      className="form-input"
                      style={{ fontSize: '0.8rem', padding: '0.4rem 0.6rem', textAlign: 'center' }}
                    />
                  </div>
                  <div>
                    <select
                      value={item.conditionOrFaults}
                      onChange={(e) => handleInventoryChange(index, 'conditionOrFaults', e.target.value)}
                      className="form-input"
                      style={{ fontSize: '0.8rem', padding: '0.4rem 0.6rem' }}
                    >
                      <option value="Good condition">Good Condition (Tested)</option>
                      <option value="Brand New / Sealed">Brand New / Sealed Box</option>
                      <option value="Used - Normal Wear">Used (Normal Wear & Tear)</option>
                      <option value="Minor Faults">Minor Faults (Described)</option>
                      <option value="Needs Repair / Spares">Needs Repair / For Spares</option>
                    </select>
                  </div>
                  <div>
                    {inventory.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveInventoryRow(index)}
                        style={{ background: 'none', border: 'none', color: 'var(--accent-rose)', fontWeight: '700', fontSize: '0.8rem', cursor: 'pointer' }}
                        title="Remove row"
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
        </>
        )}
      </div>
    </div>
  );
}
