'use client';

import React, { useState, useEffect } from 'react';
import { useAuctions } from '@/context/AuctionContext';
import { useRouter } from 'next/navigation';
import AdminAgreementViewerModal from '@/components/AdminAgreementViewerModal';

export default function AdminLotsPage() {
  const { listings, currentUser, invoices, allUsers, refreshData } = useAuctions();
  const router = useRouter();

  // Protect Admin Route
  useEffect(() => {
    if (currentUser && currentUser.role !== 'admin') {
      router.push('/');
    }
  }, [currentUser, router]);

  // Admin Consignment Lot Form state
  const [selectedSellerId, setSelectedSellerId] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Tools & Machinery');
  const [customCategory, setCustomCategory] = useState('');
  const [isCustom, setIsCustom] = useState(false);
  const [newDescription, setNewDescription] = useState('');
  const [newStartingBid, setNewStartingBid] = useState('');
  const [newDuration, setNewDuration] = useState('weekly');
  const [consignmentFormRef, setConsignmentFormRef] = useState('');
  const [uploadedImages, setUploadedImages] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
  const [consignorProfile, setConsignorProfile] = useState(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [formMsg, setFormMsg] = useState(null);
  const [formMsgType, setFormMsgType] = useState('info');

  // Consignment Batch Quick-Lookup & Agreement Audit state
  const [batchRefSearch, setBatchRefSearch] = useState('');
  const [searchedBatch, setSearchedBatch] = useState(null);
  const [isSearchingBatch, setIsSearchingBatch] = useState(false);
  const [batchSearchError, setBatchSearchError] = useState(null);
  const [selectedBatchItemId, setSelectedBatchItemId] = useState(null);
  const [showAgreementAuditModal, setShowAgreementAuditModal] = useState(false);

  useEffect(() => {
    if (!selectedSellerId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setConsignorProfile(null);
      return;
    }
    setIsLoadingProfile(true);
    fetch(`http://localhost:5000/api/users/${selectedSellerId}/consignor-profile`)
      .then((res) => res.json())
      .then((data) => {
        if (!data.error) {
          setConsignorProfile(data);
        } else {
          setConsignorProfile(null);
        }
      })
      .catch(() => setConsignorProfile(null))
      .finally(() => setIsLoadingProfile(false));
  }, [selectedSellerId]);

  if (!currentUser || currentUser.role !== 'admin') return null;

  const handleSearchBatch = async (e) => {
    if (e) e.preventDefault();
    if (!batchRefSearch.trim()) return;

    setIsSearchingBatch(true);
    setBatchSearchError(null);
    try {
      const res = await fetch(`http://localhost:5000/api/consignment-batches/${batchRefSearch.trim()}`);
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Batch not found.');
      }
      setSearchedBatch(data);
      if (data.seller && data.seller.id) {
        setSelectedSellerId(data.seller.id);
      }
    } catch (err) {
      setSearchedBatch(null);
      setBatchSearchError(err.message);
    } finally {
      setIsSearchingBatch(false);
    }
  };

  const handleReceiveBatch = async (batchId) => {
    try {
      const res = await fetch(`http://localhost:5000/api/consignment-batches/${batchId}/receive`, {
        method: 'PUT'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to mark batch received');
      alert(data.message || 'Batch marked as received!');
      // Re-fetch batch
      handleSearchBatch();
    } catch (err) {
      alert(`Error: ${err.message}`);
    }
  };

  const handleQuickFillFromBatchItem = (item) => {
    setNewTitle(item.description);
    setNewDescription(`Physical Lot: ${item.description}. Quantity: ${item.quantity}. Declared Condition / Faults: ${item.conditionOrFaults}.`);
    setConsignmentFormRef(searchedBatch ? searchedBatch.refCode : '');
    setSelectedBatchItemId(item.id);

    // Auto-populate seller uploaded photos if available
    const sellerImages = item.images && item.images.length > 0 ? item.images : (item.imageUrl ? [item.imageUrl] : []);
    if (sellerImages.length > 0) {
      setUploadedImages(sellerImages);
    }

    setFormMsgType('info');
    setFormMsg(`Pre-filled lot form & seller photos from pre-registered batch item: "${item.description}". Complete details & click Publish below.`);
  };

  const handleFileUpload = async (e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
      formData.append('files', files[i]);
    }

    try {
      const res = await fetch('http://localhost:5000/api/uploads', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to upload images');
      }
      setUploadedImages((prev) => [...prev, ...data.urls]);
    } catch (err) {
      alert(`Upload error: ${err.message}`);
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveImage = (indexToRemove) => {
    setUploadedImages((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleCreateListing = async (e) => {
    e.preventDefault();
    setFormMsg(null);
    try {
      const categoryToSubmit = isCustom ? customCategory.trim() : newCategory;
      if (!categoryToSubmit) {
        throw new Error('Please specify a category');
      }
      if (!selectedSellerId) {
        throw new Error('Please select an approved consignor (seller)');
      }

      const res = await fetch('http://localhost:5000/api/auctions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTitle,
          category: categoryToSubmit,
          description: newDescription,
          startingBid: parseFloat(newStartingBid),
          durationMinutes: newDuration,
          sellerId: selectedSellerId,
          images: uploadedImages,
          consignmentFormRef: consignmentFormRef.trim(),
          batchItemId: selectedBatchItemId
        })
      });
      const data = await res.json();
      
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to create listing');
      }

      setFormMsgType('success');
      setFormMsg(`Consigned lot published successfully! LOT ID: #${data.listing.id.replace('lot-', '')}. Live countdown active.`);
      
      // Clear form
      setNewTitle('');
      setNewDescription('');
      setNewStartingBid('');
      setNewDuration('weekly');
      setConsignmentFormRef('');
      setCustomCategory('');
      setIsCustom(false);
      setNewCategory('Tools & Machinery');
      setUploadedImages([]);
      setSelectedBatchItemId(null);

      // Refresh listings and searched batch if any
      await refreshData();
      if (batchRefSearch) handleSearchBatch();
    } catch (err) {
      setFormMsgType('error');
      setFormMsg(err.message);
    }
  };

  // Admin calculations
  const totalListings = listings.length;
  const activeListings = listings.filter(l => l.status === 'active').length;
  const closedListings = listings.filter(l => l.status === 'closed').length;
  const totalRevenue = invoices.reduce((sum, inv) => inv.status === 'paid' ? sum + inv.commission : sum, 0);

  return (
    <div className="container" style={{ paddingTop: '2rem', paddingBottom: '3rem' }}>
      <h1 style={{ fontSize: '2rem', marginBottom: '2rem' }}>Inventory & Consignments</h1>

      {/* Stat Cards Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.5rem', marginBottom: '2.5rem' }}>
        <div className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center' }}>
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', display: 'block', marginBottom: '0.5rem' }}>Total Listings</span>
          <span style={{ fontSize: '2.25rem', fontWeight: '800' }}>{totalListings}</span>
          <span style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
            {activeListings} Active | {closedListings} Closed
          </span>
        </div>
        <div className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center' }}>
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', display: 'block', marginBottom: '0.5rem' }}>Total System Invoices</span>
          <span style={{ fontSize: '2.25rem', fontWeight: '800' }}>{invoices.length}</span>
          <span style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
            {invoices.filter(i => i.status === 'unpaid').length} Outstanding Payments
          </span>
        </div>
        <div className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center', borderColor: 'var(--accent-green)' }}>
          <span style={{ color: 'var(--accent-green)', fontSize: '0.9rem', display: 'block', marginBottom: '0.5rem' }}>Collected Commissions (Net)</span>
          <span style={{ fontSize: '2.25rem', fontWeight: '800', color: 'var(--accent-green)' }}>
            R {totalRevenue.toLocaleString()}
          </span>
          <span style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
            VAT Collected: R {(totalRevenue * 0.15).toLocaleString()}
          </span>
        </div>
      </div>

      {/* Consignment Batch Quick-Lookup Bar (Fast Intake) */}
      <div className="glass-panel" style={{ padding: '1.5rem', marginBottom: '2rem', background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.08), rgba(0, 0, 0, 0.2))', borderColor: 'var(--accent-blue)' }}>
        <h3 style={{ fontSize: '1.15rem', color: 'var(--accent-blue)', margin: '0 0 0.5rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          🔍 Fast Warehouse Intake — Pre-Registered Batch Lookup
        </h3>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
          Enter the seller&apos;s <strong>Reference Code</strong> (e.g. <code>D4A-2026-0001</code>) to auto-fill consignor details & item manifests instantly.
        </p>

        <form onSubmit={handleSearchBatch} style={{ display: 'flex', gap: '0.75rem', maxWidth: '600px' }}>
          <input
            type="text"
            placeholder="Enter Ref Code (e.g. D4A-2026-0001)..."
            value={batchRefSearch}
            onChange={(e) => setBatchRefSearch(e.target.value)}
            className="form-input"
            style={{ fontSize: '0.9rem', flex: 1, fontFamily: 'monospace' }}
          />
          <button type="submit" disabled={isSearchingBatch} className="btn btn-primary" style={{ whiteSpace: 'nowrap' }}>
            {isSearchingBatch ? 'Searching...' : '🔍 Lookup Batch'}
          </button>
        </form>

        {batchSearchError && (
          <div style={{ marginTop: '0.75rem', fontSize: '0.85rem', color: 'var(--accent-rose)' }}>
            ⚠️ {batchSearchError}
          </div>
        )}

        {/* Loaded Batch Manifest Card */}
        {searchedBatch && (
          <div style={{ marginTop: '1.25rem', padding: '1.25rem', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--accent-gold)', fontWeight: '700' }}>Loaded Consignment Batch</span>
                <h4 style={{ margin: 0, fontSize: '1.2rem', fontFamily: 'monospace' }}>{searchedBatch.refCode}</h4>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Seller: <strong>{searchedBatch.seller?.name}</strong> ({searchedBatch.seller?.email})</span>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <span className={`badge ${searchedBatch.status === 'received' ? 'badge-won' : 'badge-info'}`}>
                  Status: {searchedBatch.status}
                </span>
                {searchedBatch.status === 'pending_dropoff' && (
                  <button onClick={() => handleReceiveBatch(searchedBatch.id)} className="btn btn-secondary btn-sm" style={{ fontSize: '0.75rem' }}>
                    🟢 Mark Received at Warehouse
                  </button>
                )}
              </div>
            </div>

            <div style={{ overflowX: 'auto', marginTop: '0.5rem' }}>
              <table style={{ width: '100%', fontSize: '0.82rem', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', textTransform: 'uppercase', fontSize: '0.7rem' }}>
                    <th style={{ textAlign: 'left', padding: '0.4rem' }}>Pre-Registered Item Description</th>
                    <th style={{ textAlign: 'center', padding: '0.4rem' }}>Qty</th>
                    <th style={{ textAlign: 'left', padding: '0.4rem' }}>Condition / Faults</th>
                    <th style={{ textAlign: 'right', padding: '0.4rem' }}>Est. Value</th>
                    <th style={{ textAlign: 'center', padding: '0.4rem' }}>Intake Action</th>
                  </tr>
                </thead>
                <tbody>
                  {searchedBatch.items.map((item) => (
                    <tr key={item.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                      <td style={{ padding: '0.4rem', fontWeight: '600' }}>{item.description}</td>
                      <td style={{ padding: '0.4rem', textAlign: 'center' }}>{item.quantity}</td>
                      <td style={{ padding: '0.4rem', color: 'var(--text-secondary)' }}>{item.conditionOrFaults}</td>
                      <td style={{ padding: '0.4rem', textAlign: 'right' }}>R {(item.estimatedValue || 0).toLocaleString()}</td>
                      <td style={{ padding: '0.4rem', textAlign: 'center' }}>
                        {item.linkedListingId ? (
                          <span style={{ color: 'var(--accent-green)', fontWeight: '700' }}>✨ Published (#{item.linkedListingId.replace('lot-', '')})</span>
                        ) : (
                          <button
                            onClick={() => handleQuickFillFromBatchItem(item)}
                            className="btn btn-secondary btn-sm"
                            style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}
                          >
                            ⚡ Quick-Fill Lot Form
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Admin Listing Manager Form (Publish Consignment Lot) */}
      <div className="glass-panel" style={{ padding: '1.75rem', borderColor: 'var(--accent-gold)' }}>
        <h2 style={{ fontSize: '1.4rem', marginBottom: '0.5rem', color: 'var(--accent-gold)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          🔨 Admin Consignment Lot Manager
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
          Publish a verified physical consignment item received at the warehouse on behalf of a qualified seller.
        </p>

        {formMsg && (
          <div className={`badge ${formMsgType === 'success' ? 'badge-won' : 'badge-closed'}`} style={{ width: '100%', padding: '0.75rem', marginBottom: '1.25rem', justifyContent: 'center' }}>
            {formMsg}
          </div>
        )}

        <form onSubmit={handleCreateListing} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
          {/* Consignor Selector & Auto-Lookup Summary Card */}
          <div style={{ gridColumn: '1 / -1' }}>
            <label className="form-label" htmlFor="consignor-select">Assigned Consignor (Approved Seller Account) *</label>
            <select
              id="consignor-select"
              value={selectedSellerId}
              onChange={(e) => setSelectedSellerId(e.target.value)}
              required
              className="form-input"
            >
              <option value="">-- Select Consignor (Seller Account) --</option>
              {allUsers.map((usr) => (
                <option key={usr.id} value={usr.id}>
                  {usr.name} ({usr.email} • {usr.role === 'admin' ? 'ADMIN' : 'TRADER'})
                </option>
              ))}
            </select>

            {isLoadingProfile && (
              <div style={{ marginTop: '0.75rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                ⚡ Auto-fetching verified consignor profile & master agreement...
              </div>
            )}

            {consignorProfile && !isLoadingProfile && (
              <div style={{ marginTop: '0.75rem', padding: '1rem', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
                <div>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block', fontWeight: '600' }}>Consignor Details</span>
                  <strong style={{ color: 'var(--text-primary)', fontSize: '0.9rem' }}>{consignorProfile.name}</strong>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'block' }}>{consignorProfile.email}</span>
                </div>
                <div>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block', fontWeight: '600' }}>Verified Payout Bank Account</span>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-primary)', fontWeight: '600', display: 'block' }}>🏦 {consignorProfile.bankName}</span>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'block' }}>Acc: {consignorProfile.maskedAccountNumber} ({consignorProfile.accountHolder})</span>
                </div>
                <div>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block', fontWeight: '600' }}>Master Agreement Status</span>
                  {consignorProfile.sellerAgreementSigned ? (
                    <div>
                      <span className="badge badge-active" style={{ display: 'inline-block', fontSize: '0.75rem' }}>
                        🟢 Active Master Agreement (#{consignorProfile.masterAgreementRef})
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowAgreementAuditModal(true)}
                        className="btn btn-secondary btn-sm"
                        style={{ marginTop: '0.4rem', fontSize: '0.75rem', padding: '0.2rem 0.5rem', display: 'block' }}
                      >
                        📄 View Signed Agreement Audit
                      </button>
                    </div>
                  ) : (
                    <span className="badge badge-closed" style={{ display: 'inline-block', fontSize: '0.75rem' }}>
                      🟡 Master Agreement Pending
                    </span>
                  )}
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginTop: '0.2rem' }}>
                    Active Consigned Lots: {consignorProfile.activeLotCount}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="form-label" htmlFor="lot-title">Item / Lot Title *</label>
            <input
              id="lot-title"
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              required
              placeholder="e.g. Industrial Diesel Generator 10KVA"
              className="form-input"
            />
          </div>

          <div>
            <label className="form-label" htmlFor="lot-category">Category *</label>
            <select
              id="lot-category"
              value={isCustom ? 'custom' : newCategory}
              onChange={(e) => {
                if (e.target.value === 'custom') {
                  setIsCustom(true);
                } else {
                  setIsCustom(false);
                  setNewCategory(e.target.value);
                }
              }}
              className="form-input"
            >
              <option value="Tools & Machinery">Tools & Machinery</option>
              <option value="Gadgets & Electronics">Gadgets & Electronics</option>
              <option value="Furniture">Furniture</option>
              <option value="Vehicles & Transport">Vehicles & Transport</option>
              <option value="custom">➕ Add New Custom Category...</option>
            </select>
            {isCustom && (
              <input
                type="text"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                placeholder="Type custom category name..."
                className="form-input"
                style={{ marginTop: '0.5rem' }}
                required
              />
            )}
          </div>

          <div>
            <label className="form-label" htmlFor="starting-bid">Starting Bid (ZAR) *</label>
            <input
              id="starting-bid"
              type="number"
              min="1"
              step="1"
              value={newStartingBid}
              onChange={(e) => setNewStartingBid(e.target.value)}
              required
              placeholder="Starting price in Rand..."
              className="form-input"
            />
          </div>

          <div>
            <label className="form-label" htmlFor="duration-select">Auction Duration *</label>
            <select
              id="duration-select"
              value={newDuration}
              onChange={(e) => setNewDuration(e.target.value)}
              className="form-input"
            >
              <option value="weekly">📅 Standard Weekly Window (Ends Sunday 17h00)</option>
              <option value="5">⚡ 5 Minutes (Test / Fast Auction)</option>
              <option value="15">⚡ 15 Minutes</option>
              <option value="60">⏱️ 1 Hour</option>
              <option value="1440">📆 24 Hours</option>
            </select>
          </div>

          <div>
            <label className="form-label" htmlFor="sis-ref">Seller Information Sheet Ref # (Optional)</label>
            <input
              id="sis-ref"
              type="text"
              value={consignmentFormRef}
              onChange={(e) => setConsignmentFormRef(e.target.value)}
              placeholder="e.g. SIS-2026-1042"
              className="form-input"
            />
          </div>

          <div style={{ gridColumn: '1 / -1' }}>
            <label className="form-label" htmlFor="lot-description">Full Description & Fault Notes *</label>
            <textarea
              id="lot-description"
              rows="3"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              required
              placeholder="Detailed technical specifications, condition report, faults, and drop-off inspection notes..."
              className="form-input"
            />
          </div>

          {/* Multi-Photo Upload Field */}
          <div style={{ gridColumn: '1 / -1', background: 'var(--bg-secondary)', padding: '1.25rem', borderRadius: 'var(--radius-md)', border: '1px dashed var(--border-color)' }}>
            <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>📷 Multi-Photo Gallery Uploads (Optional)</span>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>JPG, PNG, WEBP (Max 10MB per photo)</span>
            </label>
            <input 
              type="file"
              multiple
              accept="image/*"
              onChange={handleFileUpload}
              className="form-input"
              style={{ padding: '0.5rem' }}
              disabled={isUploading}
            />
            {isUploading && (
              <span style={{ fontSize: '0.8rem', color: 'var(--accent-gold)', display: 'block', marginTop: '0.5rem' }}>
                ⏳ Uploading image assets...
              </span>
            )}

            {/* Thumbnail Row */}
            {uploadedImages.length > 0 && (
              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem', flexWrap: 'wrap' }}>
                {uploadedImages.map((imgUrl, idx) => (
                  <div key={idx} style={{ position: 'relative', width: '80px', height: '80px', borderRadius: 'var(--radius-md)', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img 
                      src={`http://localhost:5000${imgUrl}`} 
                      alt={`Uploaded preview ${idx + 1}`} 
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(idx)}
                      style={{
                        position: 'absolute',
                        top: '4px',
                        right: '4px',
                        background: 'rgba(244, 63, 94, 0.85)',
                        color: '#FFF',
                        border: 'none',
                        borderRadius: '50%',
                        width: '20px',
                        height: '20px',
                        fontSize: '0.75rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                      title="Remove image"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ gridColumn: '1 / -1', textAlign: 'right' }}>
            <button type="submit" className="btn btn-primary" style={{ padding: '0.75rem 2rem' }}>
              ✨ Publish Consignment Lot
            </button>
          </div>
        </form>
      </div>
      {/* Render Signed Agreement Audit Modal for Admin */}
      {showAgreementAuditModal && consignorProfile && (
        <AdminAgreementViewerModal
          sellerId={consignorProfile.id}
          sellerName={consignorProfile.name}
          onClose={() => setShowAgreementAuditModal(false)}
        />
      )}
    </div>
  );
}
