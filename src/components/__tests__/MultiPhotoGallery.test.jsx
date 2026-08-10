import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import MultiPhotoGallery from '../MultiPhotoGallery.jsx';

describe('MultiPhotoGallery Component', () => {
  it('renders category placeholder icon when image list is empty', () => {
    render(<MultiPhotoGallery images={[]} title="Test Generator" category="Tools & Machinery" />);
    expect(screen.getByText('⚙️')).toBeDefined();
  });

  it('renders main image and thumbnail list when images are provided', () => {
    const sampleImages = ['/uploads/img1.png', '/uploads/img2.png'];
    render(<MultiPhotoGallery images={sampleImages} title="Test Laptop" category="Gadgets & Electronics" />);

    const mainImg = screen.getByAltText('Test Laptop - Photo 1');
    expect(mainImg).toBeDefined();
    expect(mainImg.getAttribute('src')).toBe('/uploads/img1.png');
    expect(screen.getByText('📷 1 / 2')).toBeDefined();
  });

  it('switches main image when a thumbnail is clicked', () => {
    const sampleImages = ['/uploads/img1.png', '/uploads/img2.png'];
    render(<MultiPhotoGallery images={sampleImages} title="Test Item" category="Tools & Machinery" />);

    const thumbnail2 = screen.getByAltText('Thumbnail 2');
    fireEvent.click(thumbnail2);

    const updatedMainImg = screen.getByAltText('Test Item - Photo 2');
    expect(updatedMainImg).toBeDefined();
    expect(updatedMainImg.getAttribute('src')).toBe('/uploads/img2.png');
    expect(screen.getByText('📷 2 / 2')).toBeDefined();
  });
});
