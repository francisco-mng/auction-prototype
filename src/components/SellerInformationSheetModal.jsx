'use client';

import React, { useState } from 'react';
import DigitalSignatureCanvas from './DigitalSignatureCanvas';

export default function SellerInformationSheetModal({ isOpen, onClose, currentUser, onSubmitted }) {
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm overflow-y-auto"
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-label="Seller Information Sheet and Agreement"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col my-auto">
        {/* Header */}
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center bg-gradient-to-r from-amber-500/10 to-transparent">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Auctions Trading SA
            </span>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
              Seller Information Sheet & Agreement
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-2xl font-bold p-1"
          >
            &times;
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-6 flex-1 text-sm text-slate-700 dark:text-slate-300">
          {error && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 font-medium">
              {error}
            </div>
          )}

          {/* User Meta */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800">
            <div>
              <span className="block text-xs text-slate-500 uppercase font-semibold">Seller Name</span>
              <span className="font-semibold text-slate-900 dark:text-white">{currentUser?.name || 'N/A'}</span>
            </div>
            <div>
              <span className="block text-xs text-slate-500 uppercase font-semibold">Email / Account</span>
              <span className="font-semibold text-slate-900 dark:text-white">{currentUser?.email || 'N/A'}</span>
            </div>
            <div>
              <span className="block text-xs text-slate-500 uppercase font-semibold">ID Number</span>
              <span className="font-semibold text-slate-900 dark:text-white">{currentUser?.idNumber || 'Standard Verification'}</span>
            </div>
          </div>

          {/* Terms & Conditions Acknowledgments */}
          <div className="space-y-3">
            <h3 className="font-bold text-slate-900 dark:text-white text-base border-b border-slate-200 dark:border-slate-800 pb-2">
              Seller Acknowledgments & Terms
            </h3>
            
            <div className="space-y-2">
              {[
                { key: 'commission', label: '1. A 15% commission fee plus VAT on commission will be deducted from the selling price of goods.' },
                { key: 'payout', label: '2. Payment for goods sold on auction will be completed on the 7th working day following auction conclusion.' },
                { key: 'nonReserve', label: '3. All goods will be sold non-reserve, and cannot be withdrawn once cataloged.' },
                { key: 'jobLot', label: '4. Listed goods can either be sold individually or as a job lot at the discretion of Auctions Trading SA.' },
                { key: 'autoRelist', label: '5. Unsold goods are automatically relisted once. If unsold after relist, goods must be collected within 5 working days or discarded.' },
                { key: 'unpaidBuyer', label: '6. Items unpaid by buyers are marked "Not Sold", auto-deducted from payout, and relisted in the following auction.' },
                { key: 'refundFee', label: '7. Seller is responsible for accurate item descriptions. Faulty description refunds incur a 15% admin fee plus courier & repair deductions from payouts.' },
                { key: 'infoLetter', label: '8. I confirm I have read and agree to the Seller Information Letter & Policies.' }
              ].map(({ key, label }) => (
                <label key={key} className="flex items-start gap-3 p-2 rounded hover:bg-slate-50 dark:hover:bg-slate-800/30 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={terms[key]}
                    onChange={(e) => setTerms({ ...terms, [key]: e.target.checked })}
                    className="mt-1 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                  />
                  <span className="text-xs leading-relaxed">{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Banking Details */}
          <div className="space-y-3">
            <h3 className="font-bold text-slate-900 dark:text-white text-base border-b border-slate-200 dark:border-slate-800 pb-2">
              Payout Banking Details
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Bank Name *</label>
                <input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="e.g. First National Bank / Capitec"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-amber-500 outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Account Holder Name *</label>
                <input
                  type="text"
                  value={accountHolder}
                  onChange={(e) => setAccountHolder(e.target.value)}
                  placeholder="Full name on bank account"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-amber-500 outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Account Number *</label>
                <input
                  type="text"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="Bank Account Number"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-amber-500 outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Cell Phone Number</label>
                <input
                  type="text"
                  value={cellPhoneNumber}
                  onChange={(e) => setCellPhoneNumber(e.target.value)}
                  placeholder="Contact cell number"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>
            </div>
          </div>

          {/* Inventory Form */}
          <div className="space-y-3">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-800 pb-2">
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                Lot Goods Inventory (Items to Sell)
              </h3>
              <button
                type="button"
                onClick={handleAddInventoryRow}
                className="px-3 py-1 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 text-xs font-bold rounded-lg transition"
              >
                + Add Item
              </button>
            </div>
            
            <div className="space-y-3">
              {inventory.map((item, index) => (
                <div key={index} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-slate-50 dark:bg-slate-800/40 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="md:col-span-6">
                    <input
                      type="text"
                      placeholder="Item Description (e.g. Samsung 55 Smart TV)"
                      value={item.description}
                      onChange={(e) => handleInventoryChange(index, 'description', e.target.value)}
                      className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs focus:ring-1 focus:ring-amber-500"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <input
                      type="number"
                      min={1}
                      placeholder="Qty"
                      value={item.quantity}
                      onChange={(e) => handleInventoryChange(index, 'quantity', parseInt(e.target.value) || 1)}
                      className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs focus:ring-1 focus:ring-amber-500"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <input
                      type="text"
                      placeholder="Condition / Faults"
                      value={item.conditionOrFaults}
                      onChange={(e) => handleInventoryChange(index, 'conditionOrFaults', e.target.value)}
                      className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs focus:ring-1 focus:ring-amber-500"
                    />
                  </div>
                  <div className="md:col-span-1 text-right">
                    {inventory.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveInventoryRow(index)}
                        className="text-rose-500 hover:text-rose-700 text-xs font-bold p-1"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Digital Signature Canvas */}
          <div className="space-y-3">
            <h3 className="font-bold text-slate-900 dark:text-white text-base border-b border-slate-200 dark:border-slate-800 pb-2">
              Digital Signature *
            </h3>
            <DigitalSignatureCanvas
              onSave={(data) => setSignatureData(data)}
              onClear={() => setSignatureData('')}
            />
          </div>

          {/* Actions */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold shadow-lg shadow-amber-500/20 disabled:opacity-50 transition"
            >
              {submitting ? 'Signing & Submitting...' : 'Sign & Submit Seller Agreement'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
