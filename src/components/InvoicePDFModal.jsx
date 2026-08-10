import React, { useState, useEffect } from 'react';

export default function InvoicePDFModal({ invoice, onClose }) {
  const [bankingSettings, setBankingSettings] = useState({
    bankName: 'First National Bank (FNB)',
    accountName: 'Auctions Trading SA Trust Account',
    accountNumber: '62890123456',
    branchCode: '250655',
    swiftCode: 'FIRNZAJJ',
    supportEmail: 'support@auctionstrading.co.za',
    supportPhone: '+27 (0)11 450 1234',
  });

  useEffect(() => {
    fetch('/api/settings/banking')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setBankingSettings({
            bankName: data.bankName || 'First National Bank (FNB)',
            accountName: data.accountName || 'Auctions Trading SA Trust Account',
            accountNumber: data.accountNumber || '62890123456',
            branchCode: data.branchCode || '250655',
            swiftCode: data.swiftCode || 'FIRNZAJJ',
            supportEmail: data.supportEmail || 'support@auctionstrading.co.za',
            supportPhone: data.supportPhone || '+27 (0)11 450 1234',
          });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!invoice) return null;

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget && onClose) {
      onClose();
    }
  };

  const isBuyer = invoice.invoiceType === 'buyer_invoice';

  const handlePrint = () => {
    // Isolated IFrame Print Engine: Guarantees 100% clean single-page PDF output without Next.js layout hiding bugs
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

    const hammerPrice = invoice.finalBidPrice?.toLocaleString(undefined, { minimumFractionDigits: 2 }) || '0.00';
    const commission = invoice.commission?.toLocaleString(undefined, { minimumFractionDigits: 2 }) || '0.00';
    const vat = invoice.vat?.toLocaleString(undefined, { minimumFractionDigits: 2 }) || '0.00';
    const totalAmount = invoice.totalAmount?.toLocaleString(undefined, { minimumFractionDigits: 2 }) || '0.00';
    const ratePercent = isBuyer ? ((invoice.appliedBuyerRate || 0.10) * 100).toFixed(0) : ((invoice.appliedSellerRate || 0.08) * 100).toFixed(0);
    const vatPercent = ((invoice.appliedVatRate || 0.15) * 100).toFixed(0);
    const dateFormatted = new Date(invoice.createdAt).toLocaleDateString();

    const invoiceHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>${isBuyer ? 'Tax Invoice' : 'Payout Statement'} - ${invoice.id}</title>
          <style>
            @page {
              size: A4 portrait;
              margin: 12mm 15mm;
            }
            body {
              font-family: Arial, Helvetica, sans-serif;
              color: #111827;
              background: #ffffff;
              margin: 0;
              padding: 20px;
              font-size: 13px;
              line-height: 1.4;
            }
            .header-container {
              display: flex;
              justify-content: space-between;
              align-items: flex-start;
              border-bottom: 2px solid #111827;
              padding-bottom: 12px;
              margin-bottom: 20px;
            }
            .brand-title {
              font-size: 22px;
              font-weight: 800;
              margin: 0 0 4px 0;
              letter-spacing: 0.5px;
            }
            .sub-contact {
              font-size: 11px;
              color: #4b5563;
              margin: 0;
            }
            .badge-title {
              display: inline-block;
              padding: 4px 10px;
              background: #111827;
              color: #ffffff;
              font-weight: 700;
              font-size: 11px;
              border-radius: 4px;
            }
            .details-grid {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 20px;
              margin-bottom: 20px;
            }
            .section-title {
              font-size: 11px;
              font-weight: 700;
              text-transform: uppercase;
              color: #6b7280;
              margin: 0 0 6px 0;
              border-bottom: 1px solid #e5e7eb;
              padding-bottom: 4px;
            }
            .info-row {
              margin: 3px 0;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-bottom: 20px;
            }
            th {
              background: #f3f4f6;
              color: #374151;
              font-size: 11px;
              font-weight: 700;
              text-transform: uppercase;
              padding: 8px 10px;
              border: 1px solid #e5e7eb;
              text-align: left;
            }
            th.right, td.right {
              text-align: right;
            }
            td {
              padding: 10px;
              border: 1px solid #e5e7eb;
            }
            .total-cell {
              font-weight: 800;
              font-size: 14px;
            }
            .bank-box {
              background: #f9fafb;
              border: 1px solid #e5e7eb;
              border-radius: 6px;
              padding: 12px 16px;
              margin-bottom: 20px;
            }
            .bank-title {
              font-weight: 700;
              font-size: 12px;
              margin: 0 0 6px 0;
            }
            .bank-grid {
              display: grid;
              grid-template-columns: repeat(2, 1fr);
              gap: 6px;
              font-size: 11px;
              color: #374151;
            }
            .disclaimer {
              border-top: 1px dashed #d1d5db;
              padding-top: 10px;
              font-size: 10px;
              color: #6b7280;
            }
          </style>
        </head>
        <body>
          <div class="header-container">
            <div>
              <h1 class="brand-title">⚡ AUCTIONS TRADING SA</h1>
              <p class="sub-contact">Support: ${bankingSettings.supportEmail} | Tel: ${bankingSettings.supportPhone}</p>
            </div>
            <div>
              <span class="badge-title">${isBuyer ? 'TAX INVOICE (BUYER)' : 'SELLER PAYOUT STATEMENT'}</span>
            </div>
          </div>

          <div class="details-grid">
            <div>
              <p class="section-title">Document Details</p>
              <p class="info-row"><strong>Reference No:</strong> ${invoice.id}</p>
              <p class="info-row"><strong>Date Generated:</strong> ${dateFormatted}</p>
              <p class="info-row"><strong>Status:</strong> ${invoice.status.toUpperCase()}</p>
            </div>
            <div>
              <p class="section-title">${isBuyer ? 'Bill To (Buyer)' : 'Payee Details (Seller)'}</p>
              <p class="info-row"><strong>Name:</strong> ${isBuyer ? invoice.buyerName : invoice.sellerName}</p>
              <p class="info-row"><strong>ID / Account Ref:</strong> ${isBuyer ? invoice.buyerId : invoice.sellerId}</p>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Item Description</th>
                <th class="right">Hammer Price</th>
                <th class="right">${isBuyer ? 'Buyer Premium' : 'Seller Commission'} (${ratePercent}%)</th>
                <th class="right">VAT (${vatPercent}%)</th>
                <th class="right">${isBuyer ? 'Total Owed' : 'Net Payout'}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Lot #${invoice.auctionId ? invoice.auctionId.replace('lot-', '') : ''}</strong> - ${invoice.auctionTitle}</td>
                <td class="right">R ${hammerPrice}</td>
                <td class="right">${isBuyer ? '' : '-' }R ${commission}</td>
                <td class="right">${isBuyer ? '' : '-' }R ${vat}</td>
                <td class="right total-cell">R ${totalAmount}</td>
              </tr>
            </tbody>
          </table>

          <div class="bank-box">
            <p class="bank-title">${isBuyer ? '🏦 Banking Payment Details (EFT Settlement):' : '🏦 Seller Settlement Schedule:'}</p>
            ${isBuyer ? `
              <div class="bank-grid">
                <div><strong>Bank Name:</strong> ${bankingSettings.bankName}</div>
                <div><strong>Account Name:</strong> ${bankingSettings.accountName}</div>
                <div><strong>Account Number:</strong> ${bankingSettings.accountNumber}</div>
                <div><strong>Branch Code:</strong> ${bankingSettings.branchCode}</div>
                <div><strong>SWIFT Code:</strong> ${bankingSettings.swiftCode}</div>
                <div><strong>Payment Reference:</strong> ${invoice.id}</div>
              </div>
            ` : `
              <p style="margin: 0; font-size: 11px;">Payouts are automatically scheduled to your registered bank account on the <strong>7th working day</strong> following buyer invoice settlement.</p>
            `}
          </div>

          <div class="disclaimer">
            <p style="margin: 0 0 2px 0; font-weight: bold;">Important Financial & Delivery Disclosures:</p>
            <p style="margin: 0;">${isBuyer ? '🚚 Buyer Delivery & Collection Policy: Item collection or courier dispatch is to be organized and paid directly by the buyer within 7 business days of invoice settlement. Physical collection is available at our central warehouse during business drop-off hours (Mon-Wed 08h00-17h00, Thu 08h00-12h00, Sat 08h00-14h00).' : '🚚 Seller Inventory Delivery Policy: Item transport and drop-off to our central warehouse is to be organized and paid directly by the seller during drop-off hours (Mon-Wed 08h00-17h00, Thu 08h00-12h00, Sat 08h00-14h00, Closed Fridays & Sundays). Statement outlines deductions per the Seller Agreement.'}</p>
          </div>
        </body>
      </html>
    `;

    doc.write(invoiceHtml);
    doc.close();

    setTimeout(() => {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 2000);
    }, 250);
  };

  return (
    <div
      className="modal-overlay"
      style={overlayStyle}
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-label={isBuyer ? 'Tax Invoice Viewer' : 'Seller Payout Statement Viewer'}
    >
      <div className="glass-panel modal-content printable-invoice-container" style={modalStyle}>
        
        {/* Printable area */}
        <div id="printable-invoice-area" className="printable-area" style={printableAreaStyle}>
          {/* Header */}
          <div style={headerStyle}>
            <div>
              <h2 style={brandStyle}>⚡ AUCTIONS TRADING SA</h2>
              <p style={subTextStyle}>Support: {bankingSettings.supportEmail} | Tel: {bankingSettings.supportPhone}</p>
            </div>
            <div style={badgeContainerStyle}>
              <span style={invoiceTypeBadgeStyle(invoice.invoiceType)}>
                {isBuyer ? 'TAX INVOICE (BUYER)' : 'SELLER PAYOUT STATEMENT'}
              </span>
              <span style={statusBadgeStyle(invoice.status)}>
                {invoice.status.toUpperCase()}
              </span>
            </div>
          </div>

          <hr style={dividerStyle} />

          {/* Details Metadata */}
          <div style={detailsGridStyle}>
            <div>
              <h4 style={sectionHeaderStyle}>Document Details</h4>
              <p style={textStyle}><strong>Reference No:</strong> {invoice.id}</p>
              <p style={textStyle}><strong>Date Generated:</strong> {new Date(invoice.createdAt).toLocaleDateString()}</p>
              {invoice.paidAt && (
                <p style={textStyle}><strong>Date Settled:</strong> {new Date(invoice.paidAt).toLocaleDateString()}</p>
              )}
            </div>
            <div>
              <h4 style={sectionHeaderStyle}>{isBuyer ? 'Bill To (Buyer)' : 'Payee Details (Seller)'}</h4>
              <p style={textStyle}><strong>Name:</strong> {isBuyer ? invoice.buyerName : invoice.sellerName}</p>
              <p style={textStyle}><strong>ID / Account Ref:</strong> {isBuyer ? invoice.buyerId : invoice.sellerId}</p>
            </div>
          </div>

          <h4 style={sectionHeaderStyle}>Auction Transaction Summary</h4>
          <div style={tableContainerStyle}>
            <table className="custom-table" style={tableStyle}>
              <thead>
                <tr>
                  <th style={thStyle}>Item Description</th>
                  <th style={thStyleRight}>Hammer Price</th>
                  <th style={thStyleRight}>{isBuyer ? 'Buyer Premium' : 'Seller Commission'}</th>
                  <th style={thStyleRight}>VAT ({((invoice.appliedVatRate || 0.15) * 100).toFixed(0)}%)</th>
                  <th style={thStyleRight}>{isBuyer ? 'Total Owed' : 'Net Payout'}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={tdStyle}>
                    <strong>Lot #{invoice.auctionId ? invoice.auctionId.replace('lot-', '') : ''}</strong> - {invoice.auctionTitle}
                  </td>
                  <td style={tdStyleRight}>R {invoice.finalBidPrice?.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td style={tdStyleRight}>
                    {isBuyer ? '' : '-' }R {invoice.commission?.toLocaleString(undefined, { minimumFractionDigits: 2 })} ({( (isBuyer ? invoice.appliedBuyerRate : invoice.appliedSellerRate) * 100).toFixed(1)}%)
                  </td>
                  <td style={tdStyleRight}>
                    {isBuyer ? '' : '-' }R {invoice.vat?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </td>
                  <td style={tdStyleRightTotal}>R {invoice.totalAmount?.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Payment & Banking Trust Account Details */}
          <div style={bankingBlockStyle}>
            <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.9rem', color: 'var(--text-primary)' }}>
              {isBuyer ? '🏦 Banking Payment Details (EFT Settlement):' : '🏦 Seller Settlement Details:'}
            </h4>
            {isBuyer ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.5rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                <div><strong>Bank Name:</strong> {bankingSettings.bankName}</div>
                <div><strong>Account Name:</strong> {bankingSettings.accountName}</div>
                <div><strong>Account Number:</strong> {bankingSettings.accountNumber}</div>
                <div><strong>Branch Code:</strong> {bankingSettings.branchCode}</div>
                <div><strong>Payment Ref:</strong> {invoice.id}</div>
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                Payouts are automatically scheduled to your registered bank account on the <strong>7th working day</strong> following buyer payment settlement.
              </p>
            )}
          </div>

          {/* Legal Declarations & Instructions */}
          <div style={footerDeclarationStyle}>
            <p style={{ margin: '0 0 0.25rem 0', fontWeight: 'bold', fontSize: '0.85rem' }}>Important Financial & Delivery Disclosures:</p>
            {isBuyer ? (
              <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                🚚 Buyer Delivery & Collection Policy: Item collection or courier dispatch is to be organized and paid directly by the buyer within 7 business days of invoice settlement. Physical collection is available at our central warehouse during business drop-off hours (Mon-Wed 08h00-17h00, Thu 08h00-12h00, Sat 08h00-14h00). All sales are non-reserve final auction transactions.
              </p>
            ) : (
              <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                🚚 Seller Inventory Delivery Policy: Item transport and drop-off to our central warehouse is to be organized and paid directly by the seller during drop-off hours (Mon-Wed 08h00-17h00, Thu 08h00-12h00, Sat 08h00-14h00, Closed Fridays & Sundays). Statement outlines deductions per the Seller Agreement.
              </p>
            )}
          </div>
        </div>

        {/* Action Controls */}
        <div className="no-print action-row-controls" style={actionRowStyle}>
          <button onClick={handlePrint} className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            🖨️ Print / Download PDF
          </button>
          <button onClick={onClose} className="btn btn-secondary">
            Close Viewer
          </button>
        </div>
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
  maxWidth: '850px',
  maxHeight: '90vh',
  overflowY: 'auto',
  padding: '2rem',
  background: 'var(--bg-secondary)',
  borderRadius: 'var(--radius-lg)',
  border: '1px solid var(--border-color)',
};

const printableAreaStyle = {
  background: 'var(--bg-tertiary)',
  padding: '2rem',
  borderRadius: 'var(--radius-md)',
  border: '1px solid var(--border-color)',
  marginBottom: '1.5rem',
};

const headerStyle = {
  display: 'flex',
  justify: 'space-between',
  alignItems: 'flex-start',
  flexWrap: 'wrap',
  gap: '1rem',
};

const brandStyle = {
  margin: 0,
  fontSize: '1.4rem',
  fontWeight: '800',
  letterSpacing: '1px',
  color: 'var(--accent-gold)',
};

const subTextStyle = {
  margin: '0.25rem 0 0 0',
  fontSize: '0.8rem',
  color: 'var(--text-secondary)',
};

const badgeContainerStyle = {
  display: 'flex',
  gap: '0.5rem',
};

const invoiceTypeBadgeStyle = (type) => ({
  padding: '0.25rem 0.6rem',
  borderRadius: 'var(--radius-sm)',
  fontSize: '0.75rem',
  fontWeight: '700',
  background: 'var(--bg-secondary)',
  color: 'var(--text-primary)',
  border: '1px solid var(--border-color)',
});

const statusBadgeStyle = (status) => ({
  padding: '0.25rem 0.6rem',
  borderRadius: 'var(--radius-sm)',
  fontSize: '0.75rem',
  fontWeight: '700',
  background: status === 'paid' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
  color: status === 'paid' ? 'var(--accent-green)' : '#f59e0b',
  border: `1px solid ${status === 'paid' ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`,
});

const dividerStyle = {
  border: 0,
  borderTop: '1px solid var(--border-color)',
  margin: '1.25rem 0',
};

const detailsGridStyle = {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: '1.5rem',
  marginBottom: '1.5rem',
};

const sectionHeaderStyle = {
  margin: '0 0 0.5rem 0',
  fontSize: '0.95rem',
  color: 'var(--text-primary)',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
};

const textStyle = {
  margin: '0.2rem 0',
  fontSize: '0.85rem',
  color: 'var(--text-secondary)',
};

const tableContainerStyle = {
  overflowX: 'auto',
  marginBottom: '1.5rem',
};

const tableStyle = {
  width: '100%',
  borderCollapse: 'collapse',
};

const thStyle = {
  textAlign: 'left',
  padding: '0.6rem 0.8rem',
  borderBottom: '1px solid var(--border-color)',
  fontSize: '0.8rem',
  color: 'var(--text-muted)',
};

const thStyleRight = {
  ...thStyle,
  textAlign: 'right',
};

const tdStyle = {
  padding: '0.8rem',
  borderBottom: '1px solid var(--border-color)',
  fontSize: '0.85rem',
};

const tdStyleRight = {
  ...tdStyle,
  textAlign: 'right',
};

const tdStyleRightTotal = {
  ...tdStyleRight,
  fontWeight: '800',
  fontSize: '1rem',
  color: 'var(--accent-gold)',
};

const bankingBlockStyle = {
  background: 'rgba(255,255,255,0.02)',
  padding: '1rem',
  borderRadius: 'var(--radius-sm)',
  border: '1px solid var(--border-color)',
  marginBottom: '1rem',
};

const footerDeclarationStyle = {
  paddingTop: '0.75rem',
  borderTop: '1px dashed var(--border-color)',
};

const actionRowStyle = {
  display: 'flex',
  justify: 'flex-end',
  gap: '1rem',
};
