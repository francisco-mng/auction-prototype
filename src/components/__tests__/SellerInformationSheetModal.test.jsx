import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import SellerInformationSheetModal from '../SellerInformationSheetModal.jsx';

describe('SellerInformationSheetModal Component', () => {
  const mockUser = {
    id: 'seller_1',
    name: 'Alice Vance',
    email: 'alice@example.com',
    idNumber: '8901015009088',
    bankName: 'FNB',
    accountHolder: 'Alice Vance',
    accountNumber: '62001122334'
  };

  it('does not render when isOpen is false', () => {
    const { container } = render(
      <SellerInformationSheetModal isOpen={false} onClose={vi.fn()} currentUser={mockUser} />
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders modal header, user metadata, banking fields, and signature area when isOpen is true', () => {
    render(
      <SellerInformationSheetModal isOpen={true} onClose={vi.fn()} currentUser={mockUser} />
    );

    expect(screen.getByText(/Seller Information Sheet & Agreement/i)).toBeDefined();
    expect(screen.getByText('Alice Vance')).toBeDefined();
    expect(screen.getByText('alice@example.com')).toBeDefined();
    expect(screen.getByPlaceholderText(/e.g. First National Bank/i)).toBeDefined();
    expect(screen.getByText(/Digital Signature \*/i)).toBeDefined();
  });

  it('invokes onClose when Close X or Cancel button is clicked', () => {
    const onCloseMock = vi.fn();
    render(
      <SellerInformationSheetModal isOpen={true} onClose={onCloseMock} currentUser={mockUser} />
    );

    const cancelBtn = screen.getByText('Cancel');
    fireEvent.click(cancelBtn);
    expect(onCloseMock).toHaveBeenCalled();
  });
});
