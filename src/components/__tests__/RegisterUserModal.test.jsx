import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import RegisterUserModal from '../RegisterUserModal';

describe('RegisterUserModal Component', () => {
  it('renders modal dialog when isOpen is true', () => {
    render(<RegisterUserModal isOpen={true} onClose={vi.fn()} />);

    expect(screen.getByRole('dialog')).toBeDefined();
    expect(screen.getByText('➕ Register Unified Account')).toBeDefined();
  });

  it('does not render when isOpen is false', () => {
    const { container } = render(<RegisterUserModal isOpen={false} onClose={vi.fn()} />);
    expect(container.firstChild).toBeNull();
  });

  it('invokes onClose when clicking backdrop overlay', () => {
    const handleClose = vi.fn();
    render(<RegisterUserModal isOpen={true} onClose={handleClose} />);

    const backdrop = screen.getByRole('dialog');
    fireEvent.click(backdrop);

    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('invokes onClose when pressing Escape key', () => {
    const handleClose = vi.fn();
    render(<RegisterUserModal isOpen={true} onClose={handleClose} />);

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(handleClose).toHaveBeenCalledTimes(1);
  });
});
