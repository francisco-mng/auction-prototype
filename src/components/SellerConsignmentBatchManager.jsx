'use client';

import React, { useState, useEffect, useCallback } from 'react';
import ConsignmentBatchPDFModal from './ConsignmentBatchPDFModal';

export default function SellerConsignmentBatchManager({ currentUser, onOpenSellerSheet }) {
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [createdRefCode, setCreatedRefCode] = useState(null);
  const [selectedBatchForPdf, setSelectedBatchForPdf] = useState(null);
  const [showInstructions, setShowInstructions] = useState(true);

  // Form state
  const [items, setItems] = useState([
    { description: '', quantity: 1, conditionOrFaults: 'Good condition', estimatedValue: '', images: [], uploading: false }
  ]);
  const [notes, setNotes] = useState('');

  const fetchMyBatches = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('http://localhost:5000/api/consignment-batches/my');
      if (res.ok) {
        const data = await res.json();
        setBatches(data);
      }
    } catch {
      // Ignore network fallback in test environments
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchMyBatches();
  }, [fetchMyBatches]);

  const handleAddItemRow = () => {
    setItems([...items, { description: '', quantity: 1, conditionOrFaults: 'Good condition', estimatedValue: '', images: [], uploading: false }]);
  };

  const handleRemoveItemRow = (index) => {
    if (items.length > 1) {
      setItems(items.filter((_, idx) => idx !== index));
    }
  };

  const handleItemChange = (index, field, value) => {
    const updated = [...items];
    updated[index][field] = value;
    setItems(updated);
  };

  const handleFileUpload = async (idx, files) => {
    if (!files || files.length === 0) return;

    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
      formData.append('files', files[i]);
    }

    const updated = [...items];
    updated[idx].uploading = true;
    setItems(updated);

    try {
      const res = await fetch('http://localhost:5000/api/uploads', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (res.ok && data.urls) {
        const currentImages = items[idx].images || [];
        handleItemChange(idx, 'images', [...currentImages, ...data.urls]);
      }
    } catch (err) {
      console.error('Failed to upload photos:', err);
    } finally {
      const doneUpdated = [...items];
      doneUpdated[idx].uploading = false;
      setItems(doneUpdated);
    }
  };

  const handleRemovePhoto = (itemIdx, photoIdx) => {
    const currentImages = items[itemIdx].images || [];
    const updatedImages = currentImages.filter((_, i) => i !== photoIdx);
    handleItemChange(itemIdx, 'images', updatedImages);
  };

  const handleSubmitBatch = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setCreatedRefCode(null);

    const validItems = items.filter(i => i.description.trim().length > 0);
    if (validItems.length === 0) {
      setError('Please add at least one item with a valid description.');
      return;
    }

    setCreating(true);
    try {
      const res = await fetch('http://localhost:5000/api/consignment-batches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: validItems.map(i => ({
            description: i.description.trim(),
            quantity: parseInt(i.quantity) || 1,
            conditionOrFaults: i.conditionOrFaults.trim() || 'Good condition',
            estimatedValue: parseFloat(i.estimatedValue) || 0,
            images: i.images || [],
            imageUrl: (i.images && i.images.length > 0) ? i.images[0] : null
          })),
          notes: notes.trim()
        })
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to create consignment batch.');
      }

      setCreatedRefCode(data.refCode);
      setSuccessMsg(data.message);

      // Reset form
      setItems([{ description: '', quantity: 1, conditionOrFaults: 'Good condition', estimatedValue: '', images: [], uploading: false }]);
      setNotes('');

      // Refresh list
      await fetchMyBatches();

      // Focus primary PDF action button
      setTimeout(() => {
        const btn = document.getElementById('pdf-download-btn');
        if (btn) btn.focus();
      }, 100);
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const isAgreementSigned = currentUser?.sellerAgreementSigned || currentUser?.SubmittedSellerForm;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      {/* Step-by-Step Instructions & Workflow Guidance */}
      <div className="glass-panel" style={{ padding: '1.75rem', borderColor: 'var(--accent-gold)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <h2 style={{ fontSize: '1.35rem', color: 'var(--accent-gold)', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            📦 Consignment Delivery & Fast Warehouse Intake
          </h2>
          <button
            onClick={() => setShowInstructions(!showInstructions)}
            className="btn btn-secondary btn-sm"
            style={{ fontSize: '0.75rem', padding: '0.3rem 0.6rem' }}
          >
            {showInstructions ? 'Hide Instructions' : 'Show Instructions'}
          </button>
        </div>

        {showInstructions && (
          <>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: '1.25rem' }}>
              Pre-registering your consignment items online generates a short <strong>Reference Code</strong> (e.g. <code>D4A-2026-0001</code>). When you arrive at our warehouse, simply give this code to the admin for <strong>instant, error-free lot publishing</strong> without re-keying item details.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
              <div style={{ background: 'var(--bg-tertiary)', padding: '1rem', borderRadius: 'var(--radius-md)', border: `1px solid ${isAgreementSigned ? 'var(--accent-green)' : 'var(--border-color)'}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--accent-gold)', fontWeight: '800', textTransform: 'uppercase' }}>Step 1</div>
                  {isAgreementSigned ? (
                    <span className="badge badge-won" style={{ fontSize: '0.7rem' }}>✅ Completed</span>
                  ) : (
                    <span className="badge badge-closed" style={{ fontSize: '0.7rem' }}>🟡 Action Required</span>
                  )}
                </div>
                <h4 style={{ margin: '0.35rem 0 0.4rem 0', fontSize: '0.95rem' }}>Sign Master Agreement</h4>
                <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Sign T&Cs and configure payout banking once. Valid for all future deliveries.
                </p>
                {isAgreementSigned ? (
                  <button onClick={onOpenSellerSheet} className="btn btn-secondary btn-sm" style={{ marginTop: '0.75rem', fontSize: '0.75rem', width: '100%' }}>
                    🏦 View / Update Payout Bank
                  </button>
                ) : (
                  <button onClick={onOpenSellerSheet} className="btn btn-primary btn-sm" style={{ marginTop: '0.75rem', fontSize: '0.75rem', width: '100%' }}>
                    📝 Sign Agreement Now
                  </button>
                )}
              </div>

              <div style={{ background: 'var(--bg-tertiary)', padding: '1rem', borderRadius: 'var(--radius-md)', border: `1px solid ${isAgreementSigned ? 'var(--accent-gold)' : 'var(--border-color)'}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--accent-gold)', fontWeight: '800', textTransform: 'uppercase' }}>Step 2</div>
                  {isAgreementSigned ? (
                    <span className="badge badge-active" style={{ fontSize: '0.7rem' }}>🔵 Active Step</span>
                  ) : (
                    <span className="badge" style={{ fontSize: '0.7rem', opacity: 0.6 }}>⏸️ Locked</span>
                  )}
                </div>
                <h4 style={{ margin: '0.35rem 0 0.4rem 0', fontSize: '0.95rem' }}>Declare Batch & Get Code</h4>
                <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Add item details below to get your unique reference code (e.g. <code>D4A-2026-0001</code>).
                </p>
              </div>

              <div style={{ background: 'var(--bg-tertiary)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--accent-gold)', fontWeight: '800', textTransform: 'uppercase' }}>Step 3</div>
                  <span className="badge" style={{ fontSize: '0.7rem', opacity: 0.8 }}>🚚 Warehouse Intake</span>
                </div>
                <h4 style={{ margin: '0.35rem 0 0.4rem 0', fontSize: '0.95rem' }}>Drop-Off at Warehouse</h4>
                <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Bring goods to 14 Auction Way and mention your Ref Code to the intake desk.
                </p>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Unsigned Agreement Alert Warning */}
      {!isAgreementSigned && (
        <div style={{ padding: '1.25rem', background: 'rgba(245, 158, 11, 0.12)', border: '1px solid rgba(245, 158, 11, 0.4)', borderRadius: 'var(--radius-md)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h4 style={{ margin: 0, color: 'var(--accent-gold)', fontSize: '1rem' }}>⚠️ Action Required: Sign Master Seller Agreement</h4>
            <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              You must digitally sign the agreement and provide payout banking before creating consignment batches.
            </p>
          </div>
          <button onClick={onOpenSellerSheet} className="btn btn-primary btn-sm">
            Complete Digital Agreement
          </button>
        </div>
      )}

      {/* Batch Creation Form OR Success View */}
      {isAgreementSigned && (
        <div id="consignment-batch-builder" className="glass-panel" style={{ padding: '1.75rem' }}>
          {createdRefCode ? (
            // DEDICATED SUCCESS VIEW
            <div style={{ textAlign: 'center', padding: '1.5rem 0' }}>
              <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🎉</div>
              <h3 style={{ fontSize: '1.5rem', color: 'var(--accent-green)', margin: '0 0 1rem 0' }}>
                Batch Pre-Registered Successfully!
              </h3>

              <div style={{ background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '1.5rem', display: 'inline-block', marginBottom: '1.5rem' }}>
                <span style={{ display: 'block', fontSize: '0.9rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: '700', marginBottom: '0.5rem' }}>
                  Your Reference Code
                </span>
                <strong style={{ fontSize: '2.5rem', color: 'var(--accent-gold)', fontFamily: 'monospace', letterSpacing: '2px' }}>
                  {createdRefCode}
                </strong>
              </div>

              <div style={{ maxWidth: '500px', margin: '0 auto 2rem auto', padding: '1rem', background: 'rgba(217, 119, 6, 0.08)', borderRadius: 'var(--radius-md)', border: '1px dashed var(--accent-gold)' }}>
                <h4 style={{ margin: '0 0 0.5rem 0', color: 'var(--accent-gold)', fontSize: '1.1rem' }}>📌 Next Steps</h4>
                <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-primary)', lineHeight: 1.5 }}>
                  Bring your physical items to <strong>14 Auction Way, Linbro Business Park</strong>. Give this Reference Code to the warehouse intake admin for instant processing!
                </p>
              </div>

              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
                <button
                  id="pdf-download-btn"
                  onClick={() => {
                    const b = batches.find(x => x.refCode === createdRefCode);
                    if (b) setSelectedBatchForPdf(b);
                  }}
                  className="btn btn-primary"
                  style={{ fontSize: '1rem', padding: '0.75rem 1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                >
                  🖨️ Download / Print Batch Summary PDF
                </button>
                <button
                  onClick={() => {
                    setCreatedRefCode(null);
                    setSuccessMsg(null);
                  }}
                  className="btn btn-secondary"
                  style={{ fontSize: '1rem', padding: '0.75rem 1.5rem' }}
                >
                  ➕ Create Another Batch
                </button>
              </div>
            </div>
          ) : (
            // ITEM ENTRY FORM
            <>
              <h3 style={{ fontSize: '1.25rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                ➕ Create New Consignment Drop-Off Batch
              </h3>

              {error && (
                <div className="badge badge-closed" style={{ width: '100%', padding: '0.75rem', marginBottom: '1rem', justifyContent: 'center' }}>
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmitBatch} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <div>
                    <label className="form-label" style={{ marginBottom: '0.2rem' }}>Consignment Item List *</label>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block' }}>
                      Add all items in this delivery. Specify accurate quantities & conditions for warehouse verification.
                    </span>
                  </div>

                  {/* Column Headers */}
                  <div style={{ display: 'grid', gridTemplateColumns: '3fr 1fr 2fr 1.5fr auto', gap: '0.75rem', padding: '0 0.5rem 0.25rem 0.5rem', fontSize: '0.72rem', fontWeight: '700', color: 'var(--accent-gold)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    <span>1. Item Description *</span>
                    <span>2. Quantity *</span>
                    <span>3. Item Condition *</span>
                    <span>4. Est. Value (R)</span>
                    <span></span>
                  </div>

                  {items.map((item, idx) => (
                    <div key={idx} style={{ display: 'grid', gridTemplateColumns: '3fr 1fr 2fr 1.5fr auto', gap: '0.75rem', alignItems: 'center', background: 'var(--bg-tertiary)', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
                      <div>
                        <input
                          type="text"
                          placeholder="Item Description (e.g. Bosch Professional Angle Grinder 2200W)"
                          value={item.description}
                          onChange={(e) => handleItemChange(idx, 'description', e.target.value)}
                          required
                          disabled={creating}
                          className="form-input"
                          style={{ fontSize: '0.85rem' }}
                        />
                      </div>
                      <div>
                        <input
                          type="number"
                          min="1"
                          placeholder="Qty"
                          value={item.quantity}
                          onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                          required
                          disabled={creating}
                          className="form-input"
                          style={{ fontSize: '0.85rem' }}
                        />
                      </div>
                      <div>
                        <input
                          type="text"
                          placeholder="Condition / Fault Notes"
                          value={item.conditionOrFaults}
                          onChange={(e) => handleItemChange(idx, 'conditionOrFaults', e.target.value)}
                          disabled={creating}
                          className="form-input"
                          style={{ fontSize: '0.85rem' }}
                        />
                      </div>
                      <div>
                        <input
                          type="number"
                          min="0"
                          step="50"
                          placeholder="Est. Value (R)"
                          value={item.estimatedValue}
                          onChange={(e) => handleItemChange(idx, 'estimatedValue', e.target.value)}
                          disabled={creating}
                          className="form-input"
                          style={{ fontSize: '0.85rem' }}
                        />
                      </div>
                      <div>
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveItemRow(idx)}
                            disabled={creating}
                            style={{ background: 'none', border: 'none', color: 'var(--accent-rose)', fontWeight: 'bold', fontSize: '1rem', cursor: creating ? 'not-allowed' : 'pointer', opacity: creating ? 0.5 : 1 }}
                            title="Remove row"
                          >
                            ✕
                          </button>
                        )}
                      </div>

                      {/* Item Photo Attachments Strip */}
                      <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '0.35rem', paddingTop: '0.35rem', borderTop: '1px dashed rgba(255,255,255,0.08)' }}>
                        <label className="btn btn-secondary btn-sm" style={{ fontSize: '0.75rem', padding: '0.2rem 0.6rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                          📷 {item.uploading ? 'Uploading Photos...' : 'Attach Photos'}
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            style={{ display: 'none' }}
                            onChange={(e) => handleFileUpload(idx, e.target.files)}
                            disabled={creating || item.uploading}
                          />
                        </label>
                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                          {(item.images || []).map((imgUrl, pIdx) => (
                            <div key={pIdx} style={{ position: 'relative', width: '38px', height: '38px', borderRadius: '4px', overflow: 'hidden', border: '1px solid var(--border-color)', background: '#000' }}>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={imgUrl.startsWith('/') ? `http://localhost:5000${imgUrl}` : imgUrl} alt="Item photo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                              <button
                                type="button"
                                onClick={() => handleRemovePhoto(idx, pIdx)}
                                style={{ position: 'absolute', top: 0, right: 0, background: 'rgba(225, 29, 72, 0.9)', color: '#fff', border: 'none', fontSize: '0.65rem', padding: '0 0.25rem', cursor: 'pointer', lineHeight: '1.2' }}
                                title="Remove photo"
                              >
                                ✕
                              </button>
                            </div>
                          ))}
                          {(item.images || []).length > 0 && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--accent-gold)', fontWeight: '600' }}>
                              {item.images.length} photo{item.images.length > 1 ? 's' : ''} attached
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={handleAddItemRow}
                    disabled={creating}
                    className="btn btn-secondary btn-sm"
                    style={{ alignSelf: 'flex-start', marginTop: '0.25rem', fontSize: '0.8rem' }}
                  >
                    + Add Another Item
                  </button>
                </div>

                <div>
                  <label className="form-label" htmlFor="batch-notes">Drop-Off Notes / Vehicle Registration (Optional)</label>
                  <textarea
                    id="batch-notes"
                    rows="2"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    disabled={creating}
                    placeholder="e.g. Arriving Wednesday 10am with Toyota Hilux Bakkie..."
                    className="form-input"
                    style={{ fontSize: '0.85rem' }}
                  />
                </div>

                <div style={{ textAlign: 'right' }}>
                  <button type="submit" disabled={creating} className="btn btn-primary" style={{ padding: '0.75rem 1.75rem' }}>
                    {creating ? '⏳ Generating Batch Ref Code...' : '✨ Submit Batch & Generate Ref Code'}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      )}

      {/* Seller's Submitted Batches List */}
      <div className="glass-panel" style={{ padding: '1.75rem' }}>
        <h3 style={{ fontSize: '1.25rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          📋 Your Registered Consignment Batches ({batches.length})
        </h3>

        {loading ? (
          <p style={{ color: 'var(--text-muted)' }}>Loading consignment batches...</p>
        ) : batches.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            No consignment batches created yet. Fill in the form above to prepare your first delivery.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {batches.map((batch) => (
              <div key={batch.id} style={{ background: 'var(--bg-tertiary)', padding: '1.25rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: '700' }}>Reference Code</span>
                    <h4 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--accent-gold)', fontFamily: 'monospace' }}>{batch.refCode}</h4>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span className={`badge ${batch.status === 'received' ? 'badge-won' : batch.status === 'completed' ? 'badge-active' : 'badge-info'}`}>
                      {batch.status === 'pending_dropoff' ? '⏳ Pending Drop-Off' : batch.status === 'received' ? '🟢 Verified at Warehouse' : '✨ All Lots Published'}
                    </span>
                    <button
                      onClick={() => setSelectedBatchForPdf(batch)}
                      className="btn btn-secondary btn-sm"
                      style={{ fontSize: '0.75rem', padding: '0.3rem 0.6rem' }}
                    >
                      🖨️ PDF
                    </button>
                  </div>
                </div>

                {/* Items Summary Table */}
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', fontSize: '0.82rem', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', textTransform: 'uppercase', fontSize: '0.7rem' }}>
                        <th style={{ textAlign: 'left', padding: '0.3rem 0.5rem' }}>Item Description</th>
                        <th style={{ textAlign: 'center', padding: '0.3rem 0.5rem' }}>Qty</th>
                        <th style={{ textAlign: 'left', padding: '0.3rem 0.5rem' }}>Condition Notes</th>
                        <th style={{ textAlign: 'right', padding: '0.3rem 0.5rem' }}>Est. Value</th>
                        <th style={{ textAlign: 'center', padding: '0.3rem 0.5rem' }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {batch.items.map((item) => (
                        <tr key={item.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                          <td style={{ padding: '0.4rem 0.5rem', fontWeight: '600' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              {(item.images && item.images.length > 0) ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img src={item.images[0].startsWith('/') ? `http://localhost:5000${item.images[0]}` : item.images[0]} alt="Thumbnail" style={{ width: '28px', height: '28px', borderRadius: '3px', objectFit: 'cover', flexShrink: 0 }} />
                              ) : item.imageUrl ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img src={item.imageUrl.startsWith('/') ? `http://localhost:5000${item.imageUrl}` : item.imageUrl} alt="Thumbnail" style={{ width: '28px', height: '28px', borderRadius: '3px', objectFit: 'cover', flexShrink: 0 }} />
                              ) : null}
                              <span>{item.description}</span>
                            </div>
                          </td>
                          <td style={{ padding: '0.4rem 0.5rem', textAlign: 'center' }}>{item.quantity}</td>
                          <td style={{ padding: '0.4rem 0.5rem', color: 'var(--text-secondary)' }}>{item.conditionOrFaults}</td>
                          <td style={{ padding: '0.4rem 0.5rem', textAlign: 'right' }}>R {(item.estimatedValue || 0).toLocaleString()}</td>
                          <td style={{ padding: '0.4rem 0.5rem', textAlign: 'center' }}>
                            {item.linkedListingId ? (
                              <span style={{ color: 'var(--accent-green)', fontWeight: '700' }}>✨ Published (#{item.linkedListingId.replace('lot-', '')})</span>
                            ) : (
                              <span style={{ color: 'var(--text-muted)' }}>{item.status}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Walk-in Guidance Notice */}
      <div style={{ padding: '1rem 1.25rem', background: 'rgba(255,255,255,0.02)', border: '1px dashed var(--border-color)', borderRadius: 'var(--radius-md)' }}>
        <h4 style={{ margin: '0 0 0.3rem 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>💡 Walk-In Delivery Policy</h4>
        <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
          Arrived at the warehouse without pre-registering a batch? Don&apos;t worry — our intake administrator can assist you on-site. As long as your Master Seller Agreement is signed, we will capture your physical inventory upon delivery.
        </p>
      </div>

      {/* Render PDF Modal */}
      {selectedBatchForPdf && (
        <ConsignmentBatchPDFModal
          batch={selectedBatchForPdf}
          seller={currentUser}
          onClose={() => setSelectedBatchForPdf(null)}
        />
      )}
    </div>
  );
}
