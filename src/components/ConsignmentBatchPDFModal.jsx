'use client';

import React from 'react';

export default function ConsignmentBatchPDFModal({ batch, seller, onClose }) {
  if (!batch) return null;

  const handlePrint = () => {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';

    document.body.appendChild(iframe);
    const doc = iframe.contentWindow.document;
    doc.open();

    const createdDate = new Date(batch.createdAt).toLocaleDateString('en-ZA', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const itemsHtml = batch.items.map((item, idx) => {
      const itemImages = item.images && item.images.length > 0 ? item.images : (item.imageUrl ? [item.imageUrl] : []);
      const photoThumb = itemImages.length > 0
        ? `<img src="${itemImages[0].startsWith('/') ? `http://localhost:5000${itemImages[0]}` : itemImages[0]}" style="width: 32px; height: 32px; object-fit: cover; border-radius: 4px; vertical-align: middle; margin-right: 6px;" alt="Photo" />`
        : '';

      return `
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #E2E8F0; text-align: center;">${idx + 1}</td>
          <td style="padding: 8px; border-bottom: 1px solid #E2E8F0; font-weight: 600;">
            <div style="display: flex; align-items: center;">
              ${photoThumb}
              <span>${item.description}</span>
            </div>
          </td>
          <td style="padding: 8px; border-bottom: 1px solid #E2E8F0; text-align: center;">${item.quantity}</td>
          <td style="padding: 8px; border-bottom: 1px solid #E2E8F0;">${item.conditionOrFaults || 'Good'}</td>
          <td style="padding: 8px; border-bottom: 1px solid #E2E8F0; text-align: right;">R ${(item.estimatedValue || 0).toLocaleString()}</td>
        </tr>
      `;
    }).join('');

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Consignment Batch Summary - ${batch.refCode}</title>
          <style>
            @page { size: A4 portrait; margin: 15mm; }
            body { font-family: Arial, sans-serif; color: #0F172A; margin: 0; padding: 20px; line-height: 1.5; font-size: 13px; }
            .header { display: flex; justify-content: space-between; border-bottom: 2px solid #D97706; padding-bottom: 12px; margin-bottom: 20px; }
            .company-name { font-size: 20px; font-weight: bold; color: #D97706; }
            .ref-badge { background: #FEF3C7; color: #92400E; border: 1px solid #F59E0B; padding: 6px 12px; font-size: 18px; font-weight: bold; border-radius: 6px; display: inline-block; }
            .section-title { font-size: 14px; font-weight: bold; border-bottom: 1px solid #CBD5E1; padding-bottom: 4px; margin-top: 20px; margin-bottom: 10px; color: #334155; }
            table { width: 100%; border-collapse: collapse; margin-top: 8px; }
            th { background: #F8FAFC; padding: 8px; text-align: left; border-bottom: 2px solid #E2E8F0; font-size: 11px; text-transform: uppercase; color: #64748B; }
            .box { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 6px; padding: 12px; margin-bottom: 16px; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
            .footer { margin-top: 40px; font-size: 11px; color: #64748B; border-top: 1px solid #E2E8F0; padding-top: 12px; text-align: center; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <div class="company-name">AUCTIONS TRADING SA</div>
              <div style="font-size: 11px; color: #64748B;">Physical Warehouse Intake & Consignment Clearance</div>
              <div style="font-size: 11px; color: #64748B;">14 Auction Way, Linbro Business Park, Sandton</div>
            </div>
            <div style="text-align: right;">
              <div class="ref-badge">${batch.refCode}</div>
              <div style="font-size: 11px; color: #64748B; margin-top: 4px;">Created: ${createdDate}</div>
            </div>
          </div>

          <div class="box">
            <div class="grid">
              <div>
                <strong>Consignor (Seller):</strong> ${seller?.name || 'N/A'}<br/>
                <strong>Email:</strong> ${seller?.email || 'N/A'}<br/>
                <strong>ID Number:</strong> ${seller?.idNumber || 'Verified'}
              </div>
              <div>
                <strong>Master Agreement Ref:</strong> ${seller?.masterAgreementRef || 'Active'}<br/>
                <strong>Verified Bank Account:</strong> ${seller?.bankName || 'Provided'} (${seller?.maskedAccountNumber || 'Configured'})<br/>
                <strong>Status:</strong> ${batch.status.toUpperCase()}
              </div>
            </div>
          </div>

          <div class="section-title">Declared Consignment Items (${batch.items.length})</div>
          <table>
            <thead>
              <tr>
                <th style="text-align: center; width: 40px;">#</th>
                <th>Item Description</th>
                <th style="text-align: center; width: 60px;">Qty</th>
                <th>Declared Condition / Fault Notes</th>
                <th style="text-align: right; width: 100px;">Est. Value</th>
              </tr>
            </thead>
            <tbody>
              ${itemsHtml}
            </tbody>
          </table>

          ${batch.notes ? `
            <div class="section-title">Drop-Off Notes / Special Instructions</div>
            <div class="box">${batch.notes}</div>
          ` : ''}

          <div class="section-title">Warehouse Intake Instructions</div>
          <ol style="margin-top: 4px; padding-left: 20px; font-size: 12px; color: #334155;">
            <li>Present this reference code (<strong>${batch.refCode}</strong>) or sheet to the intake administrator upon arrival.</li>
            <li>Intake hours: Monday–Wednesday 08h00–17h00 | Thursday 08h00–12h00 | Saturday 08h00–14h00.</li>
            <li>Admin will physically verify goods against this manifest and publish live auction lots.</li>
          </ol>

          <div class="footer">
            Auctions Trading SA — Official Commercial Liquidation Consignment Manifest & Paperwork Backup
          </div>
        </body>
      </html>
    `;

    doc.write(html);
    doc.close();

    iframe.contentWindow.focus();
    setTimeout(() => {
      iframe.contentWindow.print();
      document.body.removeChild(iframe);
    }, 250);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        background: 'rgba(0,0,0,0.75)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem'
      }}
      onClick={onClose}
    >
      <div
        className="glass-panel"
        style={{
          width: '100%',
          maxWidth: '650px',
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-lg)',
          padding: '1.75rem'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <div>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-gold)', fontWeight: '700', textTransform: 'uppercase' }}>Consignment Batch Reference</span>
            <h2 style={{ fontSize: '1.5rem', margin: 0, color: 'var(--text-primary)' }}>{batch.refCode}</h2>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '1.5rem', cursor: 'pointer' }}>&times;</button>
        </div>

        <div style={{ background: 'var(--bg-tertiary)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', marginBottom: '1.5rem' }}>
          <p style={{ margin: '0 0 0.5rem 0', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            Batch containing <strong>{batch.items.length} item(s)</strong> pre-registered for warehouse delivery.
          </p>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span className="badge badge-active" style={{ fontSize: '0.8rem' }}>Reference Code: {batch.refCode}</span>
            <span className="badge badge-info" style={{ fontSize: '0.8rem' }}>Status: {batch.status}</span>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <button onClick={onClose} className="btn btn-secondary">Close</button>
          <button onClick={handlePrint} className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            🖨️ Print / Download Batch Summary PDF
          </button>
        </div>
      </div>
    </div>
  );
}
