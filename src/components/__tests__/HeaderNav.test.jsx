import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import Header from '../Header.jsx';
import { AuctionContext } from '@/context/AuctionContext';

// Mock useRouter and usePathname
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/',
}));

const mockContextValue = {
  currentUser: null,
  allUsers: [
    { id: 'usr-1', name: 'John Doe', role: 'trader' },
    { id: 'usr-2', name: 'Admin User', role: 'admin' },
  ],
  watchlist: ['lot-101'],
  switchUser: vi.fn(),
  resetDb: vi.fn(),
};

describe('Header Component Navigation', () => {
  it('renders brand logo and top navigation links', () => {
    render(
      <AuctionContext.Provider value={mockContextValue}>
        <Header />
      </AuctionContext.Provider>
    );

    expect(screen.getByText(/AUCTIONS/i)).toBeDefined();
    expect(screen.getByText('HOME')).toBeDefined();
    expect(screen.getByText('DASHBOARD')).toBeDefined();
    expect(screen.getByText('CONTACT')).toBeDefined();
  });

  it('renders MY ACCOUNT for logged out state and opens dropdown on click', () => {
    render(
      <AuctionContext.Provider value={mockContextValue}>
        <Header />
      </AuctionContext.Provider>
    );

    const accountBtn = screen.getByText(/MY ACCOUNT/i);
    expect(accountBtn).toBeDefined();

    fireEvent.click(accountBtn);
    expect(screen.getByText('Register')).toBeDefined();
  });

  it('renders user name for logged in state and shows logout option', () => {
    const loggedInContext = {
      ...mockContextValue,
      currentUser: { id: 'usr-1', name: 'Christiaan Rust', role: 'trader' },
    };

    render(
      <AuctionContext.Provider value={loggedInContext}>
        <Header />
      </AuctionContext.Provider>
    );

    const userBtn = screen.getByText(/Christiaan Rust/i);
    expect(userBtn).toBeDefined();

    fireEvent.click(userBtn);
    expect(screen.getByText('Logout')).toBeDefined();
  });
});
