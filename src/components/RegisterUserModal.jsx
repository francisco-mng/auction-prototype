'use client';

import React, { useState, useEffect } from 'react';

export default function RegisterUserModal({ isOpen, onClose, onUserRegistered }) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    idNumber: '',
    cellPhoneNumber: '',
    address: '',
    bankName: '',
    accountHolder: '',
    accountNumber: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!formData.name.trim() || !formData.email.trim() || !formData.idNumber.trim()) {
      setErrorMessage('Full Name, Email Address, and SA ID Number are required.');
      return;
    }

    try {
      setSubmitting(true);
      const response = await fetch('http://localhost:5000/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to register account.');
      }

      if (onUserRegistered) {
        onUserRegistered(data.user);
      }
      onClose();
    } catch (err) {
      setErrorMessage(err.message || 'An error occurred during registration.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div 
      className="modal-backdrop"
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby="register-modal-title"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: '1rem'
      }}
    >
      <div 
        className="glass-panel"
        style={{
          width: '100%',
          maxWidth: '550px',
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: '2rem',
          borderRadius: 'var(--radius-lg)',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
          position: 'relative'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem' }}>
          <div>
            <h2 id="register-modal-title" style={{ margin: 0, fontSize: '1.5rem', color: 'var(--text-primary)' }}>
              ➕ Register Unified Account
            </h2>
            <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              Join Auctions Trading SA as a Unified Trader (Buyer & Seller capabilities).
            </p>
          </div>
          <button 
            onClick={onClose}
            className="btn btn-secondary btn-sm"
            style={{ borderRadius: '50%', width: '32px', height: '32px', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            aria-label="Close Register Modal"
          >
            ✕
          </button>
        </div>

        {errorMessage && (
          <div style={{ padding: '0.75rem 1rem', background: 'rgba(244, 63, 94, 0.15)', border: '1px solid rgba(244, 63, 94, 0.3)', borderRadius: 'var(--radius-md)', color: 'var(--accent-rose)', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
            ⚠️ {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="form-group">
            <label className="form-label" htmlFor="register-name">Full Name *</label>
            <input 
              id="register-name"
              type="text" 
              name="name" 
              value={formData.name} 
              onChange={handleChange} 
              placeholder="e.g. Dave Turner" 
              className="form-input" 
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label" htmlFor="register-email">Email Address *</label>
              <input 
                id="register-email"
                type="email" 
                name="email" 
                value={formData.email} 
                onChange={handleChange} 
                placeholder="dave@trader.co.za" 
                className="form-input" 
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="register-idNumber">SA ID / Passport Number *</label>
              <input 
                id="register-idNumber"
                type="text" 
                name="idNumber" 
                value={formData.idNumber} 
                onChange={handleChange} 
                placeholder="e.g. 9304125012089" 
                className="form-input" 
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="register-cell">Cellphone Contact Number</label>
            <input 
              id="register-cell"
              type="tel" 
              name="cellPhoneNumber" 
              value={formData.cellPhoneNumber} 
              onChange={handleChange} 
              placeholder="e.g. 083 987 6543" 
              className="form-input"
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="register-address">Physical / Delivery Address</label>
            <input 
              id="register-address"
              type="text" 
              name="address" 
              value={formData.address} 
              onChange={handleChange} 
              placeholder="123 Auction Way, Sandton, Johannesburg" 
              className="form-input"
            />
          </div>

          <div style={{ marginTop: '0.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 'bold', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.75rem' }}>
              Payout Banking Details (Optional - required for seller payouts)
            </span>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div className="form-group">
                <label className="form-label" htmlFor="register-bank">Bank Name</label>
                <input 
                  id="register-bank"
                  type="text" 
                  name="bankName" 
                  value={formData.bankName} 
                  onChange={handleChange} 
                  placeholder="e.g. FNB / Standard Bank" 
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="register-accountNumber">Account Number</label>
                <input 
                  id="register-accountNumber"
                  type="text" 
                  name="accountNumber" 
                  value={formData.accountNumber} 
                  onChange={handleChange} 
                  placeholder="62012345678" 
                  className="form-input"
                />
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)' }}>
            <button 
              type="button" 
              onClick={onClose} 
              className="btn btn-secondary"
              disabled={submitting}
            >
              Cancel
            </button>
            <button 
              type="submit" 
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? 'Registering Account...' : 'Complete Registration'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
