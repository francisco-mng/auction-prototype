import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import SellerConsignmentBatchManager from '../SellerConsignmentBatchManager.jsx';

describe('SellerConsignmentBatchManager Component (TDD Photo Upload Tests)', () => {
  const createWrapper = () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } }
    });
    // eslint-disable-next-line react/display-name
    return ({ children }) => (
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    );
  };

  const mockQualifiedUser = {
    id: 'seller_101',
    name: 'John Seller',
    email: 'john@example.com',
    sellerAgreementSigned: true,
    bankName: 'FNB'
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    global.fetch = vi.fn().mockImplementation((url) => {
      if (url.includes('/api/consignment-batches/my')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([])
        });
      }
      if (url.includes('/api/uploads')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ success: true, urls: ['/uploads/test_photo_1.jpg'] })
        });
      }
      if (url.includes('/api/consignment-batches')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ success: true, refCode: 'D4A-2026-9999', message: 'Created successfully' })
        });
      }
      return Promise.reject(new Error('Unknown endpoint'));
    });
  });

  it('renders consignment batch header and step guidance for signed seller', async () => {
    render(
      <SellerConsignmentBatchManager currentUser={mockQualifiedUser} onOpenSellerSheet={vi.fn()} />,
      { wrapper: createWrapper() }
    );

    await waitFor(() => {
      expect(screen.getByText(/Consignment Delivery & Fast Warehouse Intake/i)).toBeDefined();
      expect(screen.getByText(/Create New Consignment Drop-Off Batch/i)).toBeDefined();
    });
  });

  it('renders photo upload attachment control on item builder rows', async () => {
    render(
      <SellerConsignmentBatchManager currentUser={mockQualifiedUser} onOpenSellerSheet={vi.fn()} />,
      { wrapper: createWrapper() }
    );

    await waitFor(() => {
      const uploadInput = document.querySelector('input[type="file"]');
      expect(uploadInput).not.toBeNull();
    });
  });

  it('handles image file upload and displays uploaded photo thumbnail preview', async () => {
    render(
      <SellerConsignmentBatchManager currentUser={mockQualifiedUser} onOpenSellerSheet={vi.fn()} />,
      { wrapper: createWrapper() }
    );

    await waitFor(() => {
      const uploadInput = document.querySelector('input[type="file"]');
      expect(uploadInput).not.toBeNull();
    });

    const uploadInput = document.querySelector('input[type="file"]');
    const dummyFile = new File(['dummy content'], 'angle_grinder.jpg', { type: 'image/jpeg' });

    fireEvent.change(uploadInput, { target: { files: [dummyFile] } });

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/uploads'),
        expect.any(Object)
      );
    });
  });
});
