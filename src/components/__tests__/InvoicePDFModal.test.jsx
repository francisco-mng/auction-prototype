import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import InvoicePDFModal from '../InvoicePDFModal';

describe('InvoicePDFModal Frontend Component', () => {
  const mockBuyerInvoice = {
    id: 'INV-1001',
    auctionId: 'lot-104',
    auctionTitle: 'High-Spec Gaming Laptop RTX 4070',
    buyerId: 'buyer_1',
    buyerName: 'John Doe',
    sellerId: 'seller_1',
    sellerName: 'Alice Vance',
    finalBidPrice: 11500,
    appliedBuyerRate: 0.10,
    appliedVatRate: 0.15,
    commission: 1150,
    vat: 172.50,
    totalAmount: 12822.50,
    invoiceType: 'buyer_invoice',
    status: 'unpaid',
    createdAt: '2026-08-01T12:00:00Z'
  };

  const mockSellerPayout = {
    id: 'INV-PAYOUT-101',
    auctionId: 'lot-101',
    auctionTitle: 'Heavy Duty Generator 5500W',
    buyerId: 'buyer_2',
    buyerName: 'Jane Smith',
    sellerId: 'seller_1',
    sellerName: 'Alice Vance',
    finalBidPrice: 10000,
    appliedSellerRate: 0.15,
    appliedVatRate: 0.15,
    commission: 1500,
    vat: 225,
    totalAmount: 8275,
    invoiceType: 'seller_payout',
    status: 'paid',
    createdAt: '2026-08-01T12:00:00Z'
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        bankName: 'First National Bank (FNB)',
        accountName: 'Auctions Trading SA Trust Account',
        accountNumber: '62890123456',
        branchCode: '250655',
        swiftCode: 'FIRNZAJJ',
        supportEmail: 'support@auctionstrading.co.za',
        supportPhone: '+27 (0)11 450 1234'
      })
    });
  });

  it('renders AUCTIONS TRADING SA branding without dummy Tax/VAT numbers', async () => {
    render(<InvoicePDFModal invoice={mockBuyerInvoice} onClose={vi.fn()} />);

    await waitFor(() => {
      const brandElements = screen.getAllByText(/AUCTIONS TRADING SA/i);
      expect(brandElements.length).toBeGreaterThan(0);
    });

    expect(screen.queryByText(/GAVEL FORCE/i)).toBeNull();
    expect(screen.queryByText(/VAT Reg:/i)).toBeNull();
  });

  it('renders dynamic FNB Trust Account banking details for buyer invoices', async () => {
    render(<InvoicePDFModal invoice={mockBuyerInvoice} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText(/TAX INVOICE \(BUYER\)/i)).toBeDefined();
      expect(screen.getByText(/First National Bank \(FNB\)/i)).toBeDefined();
      expect(screen.getByText(/62890123456/i)).toBeDefined();
    });
  });

  it('renders seller payout details and 7th working day schedule notice for seller payouts', async () => {
    render(<InvoicePDFModal invoice={mockSellerPayout} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText(/SELLER PAYOUT STATEMENT/i)).toBeDefined();
      expect(screen.getByText(/7th working day/i)).toBeDefined();
    });
  });

  it('spawns isolated iframe and triggers print when Print button is clicked', async () => {
    render(<InvoicePDFModal invoice={mockBuyerInvoice} onClose={vi.fn()} />);

    const printBtn = screen.getByRole('button', { name: /Print \/ Download PDF/i });
    fireEvent.click(printBtn);

    const iframes = document.querySelectorAll('iframe');
    expect(iframes.length).toBeGreaterThan(0);
  });

  it('invokes onClose callback when Close Viewer button is clicked', () => {
    const onCloseMock = vi.fn();
    render(<InvoicePDFModal invoice={mockBuyerInvoice} onClose={onCloseMock} />);

    const closeBtn = screen.getByRole('button', { name: /Close Viewer/i });
    fireEvent.click(closeBtn);

    expect(onCloseMock).toHaveBeenCalledTimes(1);
  });

  it('invokes onClose callback when clicking outside modal on backdrop overlay', () => {
    const onCloseMock = vi.fn();
    render(<InvoicePDFModal invoice={mockBuyerInvoice} onClose={onCloseMock} />);

    const dialog = screen.getByRole('dialog');
    fireEvent.click(dialog);

    expect(onCloseMock).toHaveBeenCalledTimes(1);
  });

  it('invokes onClose callback when pressing Escape key', () => {
    const onCloseMock = vi.fn();
    render(<InvoicePDFModal invoice={mockBuyerInvoice} onClose={onCloseMock} />);

    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });

    expect(onCloseMock).toHaveBeenCalledTimes(1);
  });
});
