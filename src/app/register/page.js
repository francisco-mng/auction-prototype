'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuctions } from '@/context/AuctionContext';

export default function RegisterPage() {
  const router = useRouter();
  const { switchUser } = useAuctions();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    idNumber: '',
    cellPhoneNumber: '',
    address: '',
    bankName: '',
    accountHolder: '',
    accountNumber: '',
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);

    try {
      const response = await fetch('http://localhost:5000/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (response.ok && data.user) {
        // Automatically switch active context user to newly registered account
        switchUser(data.user.id);
        alert(`Account created successfully! Welcome, ${data.user.name}.`);
        router.push('/dashboard');
      } else {
        setErrorMessage(data.error || 'Registration failed. Please verify your details.');
      }
    } catch (err) {
      setErrorMessage('Network error connecting to API server.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: '800px', margin: '3rem auto' }}>
      <div className="glass-panel" style={{ padding: '2.5rem' }}>
        <div style={{ marginBottom: '2rem', textAlign: 'center' }}>
          <h1 style={{ color: 'var(--accent-gold)', fontSize: '2rem', marginBottom: '0.5rem' }}>
            ➕ Register Unified Trader Account
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
            Create your Auctions Trading SA account with integrated Buyer & Seller capabilities.
          </p>
        </div>

        {errorMessage && (
          <div 
            style={{ 
              background: 'rgba(244, 63, 94, 0.15)', 
              color: 'var(--accent-rose)', 
              padding: '1rem', 
              borderRadius: 'var(--radius-md)', 
              border: '1px solid rgba(244, 63, 94, 0.3)',
              marginBottom: '1.5rem',
              fontSize: '0.9rem' 
            }}
          >
            ⚠️ {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Personal Information */}
          <div style={{ background: 'var(--bg-tertiary)', padding: '1.25rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', color: 'var(--text-primary)' }}>
              1. Personal Information
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label className="form-label" htmlFor="reg-name">Full Name *</label>
                <input
                  id="reg-name"
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  placeholder="e.g. Sipho Nkosi"
                  className="form-input"
                />
              </div>

              <div>
                <label className="form-label" htmlFor="reg-email">Email Address *</label>
                <input
                  id="reg-email"
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  placeholder="e.g. sipho@example.co.za"
                  className="form-input"
                />
              </div>

              <div>
                <label className="form-label" htmlFor="reg-idNumber">South African ID / Passport No. *</label>
                <input
                  id="reg-idNumber"
                  type="text"
                  name="idNumber"
                  value={formData.idNumber}
                  onChange={handleChange}
                  required
                  placeholder="13-Digit SA ID Number"
                  className="form-input"
                />
              </div>

              <div>
                <label className="form-label" htmlFor="reg-cell">Cellphone Number *</label>
                <input
                  id="reg-cell"
                  type="tel"
                  name="cellPhoneNumber"
                  value={formData.cellPhoneNumber}
                  onChange={handleChange}
                  required
                  placeholder="082 123 4567"
                  className="form-input"
                />
              </div>
            </div>
          </div>

          {/* Delivery & Physical Address */}
          <div style={{ background: 'var(--bg-tertiary)', padding: '1.25rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', color: 'var(--text-primary)' }}>
              2. Physical & Delivery Address
            </h3>
            <div>
              <label className="form-label" htmlFor="reg-address">Street Address & Suburb *</label>
              <input
                id="reg-address"
                type="text"
                name="address"
                value={formData.address}
                onChange={handleChange}
                required
                placeholder="123 Main Road, Rosebank, Johannesburg"
                className="form-input"
              />
            </div>
          </div>

          {/* Banking Details */}
          <div style={{ background: 'var(--bg-tertiary)', padding: '1.25rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '0.25rem', color: 'var(--text-primary)' }}>
              3. Payout Banking Details (Optional)
            </h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
              Required for automated seller payouts if you intend to list liquidation lots.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
              <div>
                <label className="form-label" htmlFor="reg-bankName">Bank Name</label>
                <input
                  id="reg-bankName"
                  type="text"
                  name="bankName"
                  value={formData.bankName}
                  onChange={handleChange}
                  placeholder="e.g. FNB, Capitec"
                  className="form-input"
                />
              </div>

              <div>
                <label className="form-label" htmlFor="reg-accountHolder">Account Holder</label>
                <input
                  id="reg-accountHolder"
                  type="text"
                  name="accountHolder"
                  value={formData.accountHolder}
                  onChange={handleChange}
                  placeholder="Name on bank account"
                  className="form-input"
                />
              </div>

              <div>
                <label className="form-label" htmlFor="reg-accountNumber">Account Number</label>
                <input
                  id="reg-accountNumber"
                  type="text"
                  name="accountNumber"
                  value={formData.accountNumber}
                  onChange={handleChange}
                  placeholder="Account Number"
                  className="form-input"
                />
              </div>
            </div>
          </div>

          {/* Terms & Actions */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
            <Link href="/" className="btn btn-secondary">
              ← Cancel & Return Home
            </Link>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn btn-primary"
              style={{ padding: '0.75rem 2rem' }}
            >
              {isSubmitting ? 'Registering Account...' : '✨ Create Account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
