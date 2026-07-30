import React from 'react';

export default function InvoicePDFModal({ invoice, onClose }) {
  if (!invoice) return null;

  const isBuyer = invoice.invoiceType === 'buyer_invoice';

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="modal-overlay" style={overlayStyle}>
      <div className="glass-panel modal-content printable-invoice-container" style={modalStyle}>
        
        {/* Printable area */}
        <div id="printable-invoice-area" className="printable-area" style={printableAreaStyle}>
          {/* Header */}
          <div style={headerStyle}>
            <div>
              <h2 style={brandStyle}>⚡ GAVEL FORCE AUCTIONS</h2>
              <p style={subTextStyle}>VAT Reg: 4090123456 | Support: listings@gavelforce.co.za</p>
            </div>
            <div style={badgeContainerStyle}>
              <span style={invoiceTypeBadgeStyle(invoice.invoiceType)}>
                {isBuyer ? 'BUYER INVOICE' : 'SELLER PAYOUT'}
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
              <h4 style={sectionHeaderStyle}>{isBuyer ? 'Bill To' : 'Payee Details'}</h4>
              <p style={textStyle}><strong>Name:</strong> {isBuyer ? invoice.buyerName : invoice.sellerName}</p>
              <p style={textStyle}><strong>ID / Account Reference:</strong> {isBuyer ? invoice.buyerId : invoice.sellerId}</p>
            </div>
          </div>

          <h4 style={sectionHeaderStyle}>Auction Transaction Summary</h4>
          <div style={tableContainerStyle}>
            <table className="custom-table" style={tableStyle}>
              <thead>
                <tr>
                  <th style={thStyle}>Item Description</th>
                  <th style={thStyleRight}>Hammer Price</th>
                  <th style={thStyleRight}>{isBuyer ? 'Premium Rate' : 'Commission Rate'}</th>
                  <th style={thStyleRight}>{isBuyer ? 'Buyer Premium' : 'Seller Fee'}</th>
                  <th style={thStyleRight}>VAT (15%)</th>
                  <th style={thStyleRight}>{isBuyer ? 'Total Owed' : 'Net Payout'}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={tdStyle}>
                    <strong>Lot #{invoice.auctionId.replace('lot-', '')}</strong> - {invoice.auctionTitle}
                  </td>
                  <td style={tdStyleRight}>R {invoice.finalBidPrice.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td style={tdStyleRight}>{( (isBuyer ? invoice.appliedBuyerRate : invoice.appliedSellerRate) * 100).toFixed(1)}%</td>
                  <td style={tdStyleRight}>
                    {isBuyer ? '' : '-' }R {invoice.commission.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </td>
                  <td style={tdStyleRight}>
                    {isBuyer ? '' : '-' }R {invoice.vat.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </td>
                  <td style={tdStyleRightTotal}>R {invoice.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Legal Declarations & Instructions */}
          <div style={footerDeclarationStyle}>
            <p style={{ margin: '0 0 0.5rem 0', fontWeight: 'bold' }}>Important Financial Disclosures:</p>
            {isBuyer ? (
              <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                This document constitutes a legal Tax Invoice. VAT of {(invoice.appliedVatRate * 100).toFixed(1)}% has been calculated on the Buyer Premium Commission of {(invoice.appliedBuyerRate * 100).toFixed(1)}%. Payment is required within 48 hours to release the physical lot items.
              </p>
            ) : (
              <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                This is a Seller Remittance Statement. Commission of {(invoice.appliedSellerRate * 100).toFixed(1)}% and VAT of {(invoice.appliedVatRate * 100).toFixed(1)}% on that fee have been subtracted from the hammer price. Payouts are automated upon buyer invoice settlement.
              </p>
            )}
          </div>
        </div>

        {/* Action Controls */}
        <div style={actionRowStyle}>
          <button onClick={handlePrint} className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            🖨️ Print / Download PDF
          </button>
          <button onClick={onClose} className="btn btn-secondary">
            Close Viewer
          </button>
        </div>
      </div>

      {/* Embedded print styles */}
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
            background: none !important;
            color: #000 !important;
            box-shadow: none !important;
          }
          #printable-invoice-area, #printable-invoice-area * {
            visibility: visible;
          }
          #printable-invoice-area {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            padding: 2cm;
            margin: 0;
            background: #fff !important;
            border: none !important;
          }
          .modal-overlay, .modal-overlay * {
            background: transparent !important;
          }
          button {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
}

// Inline Styles to maintain UI design integrity and responsive layouts
const overlayStyle = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: 'rgba(0,0,0,0.7)',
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
  padding: '2.5rem',
  background: 'var(--bg-secondary)',
  borderRadius: 'var(--radius-lg)',
  border: '1px solid var(--border-color)',
};

const printableAreaStyle = {
  background: 'var(--bg-tertiary)',
  padding: '2rem',
  borderRadius: 'var(--radius-md)',
  border: '1px solid var(--border-color)',
  marginBottom: '2rem',
};

const headerStyle = {
  display: 'flex',
  justifyContent: 'space-between',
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
  background: type === 'buyer_invoice' ? 'rgba(59, 130, 246, 0.15)' : 'rgba(139, 92, 246, 0.15)',
  color: type === 'buyer_invoice' ? '#60a5fa' : '#a78bfa',
  border: `1px solid ${type === 'buyer_invoice' ? 'rgba(59, 130, 246, 0.3)' : 'rgba(139, 92, 246, 0.3)'}`,
  padding: '0.25rem 0.75rem',
  borderRadius: 'var(--radius-sm)',
  fontSize: '0.75rem',
  fontWeight: 'bold',
});

const statusBadgeStyle = (status) => {
  const isPaid = status === 'paid' || status === 'settled';
  return {
    background: isPaid ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
    color: isPaid ? 'var(--accent-green)' : 'var(--accent-gold)',
    border: `1px solid ${isPaid ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`,
    padding: '0.25rem 0.75rem',
    borderRadius: 'var(--radius-sm)',
    fontSize: '0.75rem',
    fontWeight: 'bold',
  };
};

const dividerStyle = {
  margin: '1.5rem 0',
  border: 'none',
  borderBottom: '1px solid var(--border-color)',
};

const detailsGridStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
  gap: '1.5rem',
  marginBottom: '2rem',
};

const sectionHeaderStyle = {
  fontSize: '1rem',
  margin: '0 0 0.75rem 0',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
  color: 'var(--text-primary)',
  borderBottom: '1px solid var(--border-color)',
  paddingBottom: '0.25rem',
};

const textStyle = {
  margin: '0.4rem 0',
  fontSize: '0.9rem',
  color: 'var(--text-secondary)',
};

const tableContainerStyle = {
  overflowX: 'auto',
  marginBottom: '2rem',
};

const tableStyle = {
  width: '100%',
  borderCollapse: 'collapse',
};

const thStyle = {
  textAlign: 'left',
  padding: '0.75rem',
  fontSize: '0.8rem',
  textTransform: 'uppercase',
  color: 'var(--text-muted)',
  borderBottom: '2px solid var(--border-color)',
};

const thStyleRight = {
  ...thStyle,
  textAlign: 'right',
};

const tdStyle = {
  padding: '1rem 0.75rem',
  fontSize: '0.9rem',
  borderBottom: '1px solid var(--border-color)',
};

const tdStyleRight = {
  ...tdStyle,
  textAlign: 'right',
};

const tdStyleRightTotal = {
  ...tdStyleRight,
  fontWeight: '800',
  color: 'var(--accent-gold)',
  fontSize: '1.1rem',
};

const footerDeclarationStyle = {
  padding: '1rem',
  background: 'var(--bg-secondary)',
  borderRadius: 'var(--radius-sm)',
  border: '1px solid var(--border-color)',
};

const actionRowStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  gap: '1rem',
};
