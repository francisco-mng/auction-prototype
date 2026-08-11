'use client';

import React, { useState } from 'react';

export default function MultiPhotoGallery({ images = [], title = '', category = '' }) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  // Normalize image list
  const photoList = Array.isArray(images) && images.length > 0
    ? images
    : [];

  const currentImage = photoList[selectedIndex] || null;

  // Category fallback styling
  let categoryGradient = 'linear-gradient(135deg, #1C1C1C, #404040)';
  let categoryIcon = '📦';

  if (category === 'Tools & Machinery') {
    categoryGradient = 'linear-gradient(135deg, #18181B, #3F3F46)';
    categoryIcon = '⚙️';
  } else if (category === 'Gadgets & Electronics') {
    categoryGradient = 'linear-gradient(135deg, #0F172A, #334155)';
    categoryIcon = '💻';
  } else if (category === 'Furniture') {
    categoryGradient = 'linear-gradient(135deg, #27272A, #52525B)';
    categoryIcon = '🛋️';
  }

  return (
    <div className="multi-photo-gallery" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Main Image Stage */}
      <div 
        style={{
          position: 'relative',
          height: '340px',
          width: '100%',
          borderRadius: 'var(--radius-lg)',
          overflow: 'hidden',
          background: 'var(--bg-tertiary)',
          border: '1px solid var(--border-color)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: currentImage ? 'zoom-in' : 'default'
        }}
        onClick={() => currentImage && setIsLightboxOpen(true)}
      >
        {currentImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img 
            src={currentImage} 
            alt={`${title} - Photo ${selectedIndex + 1}`}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              transition: 'transform 0.3s ease',
              background: '#050505'
            }}
          />
        ) : (
          <div 
            style={{ 
              height: '100%', 
              width: '100%', 
              background: categoryGradient, 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              fontSize: '6rem'
            }}
          >
            {categoryIcon}
          </div>
        )}

        {/* Multi-Photo Count Badge */}
        {photoList.length > 0 && (
          <div 
            style={{
              position: 'absolute',
              bottom: '1rem',
              right: '1rem',
              background: 'rgba(0, 0, 0, 0.75)',
              backdropFilter: 'blur(8px)',
              color: '#FFF',
              fontSize: '0.75rem',
              fontWeight: '600',
              padding: '0.35rem 0.75rem',
              borderRadius: 'var(--radius-full)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem'
            }}
          >
            📷 {selectedIndex + 1} / {photoList.length}
          </div>
        )}
      </div>

      {/* Thumbnails Row */}
      {photoList.length > 1 && (
        <div 
          style={{ 
            display: 'flex', 
            gap: '0.75rem', 
            overflowX: 'auto', 
            paddingBottom: '0.5rem',
            scrollbarWidth: 'thin' 
          }}
        >
          {photoList.map((imgUrl, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              style={{
                width: '72px',
                height: '72px',
                borderRadius: 'var(--radius-md)',
                overflow: 'hidden',
                border: selectedIndex === idx ? '2px solid var(--accent-gold)' : '1px solid var(--border-color)',
                opacity: selectedIndex === idx ? 1 : 0.65,
                transition: 'all 0.2s ease',
                cursor: 'pointer',
                background: '#050505',
                padding: 0,
                flexShrink: 0
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img 
                src={imgUrl} 
                alt={`Thumbnail ${idx + 1}`}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </button>
          ))}
        </div>
      )}

      {/* Full-Screen Lightbox Modal Overlay */}
      {isLightboxOpen && currentImage && (
        <div 
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgba(0, 0, 0, 0.92)',
            backdropFilter: 'blur(12px)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '2rem'
          }}
          onClick={() => setIsLightboxOpen(false)}
        >
          <button 
            type="button"
            onClick={() => setIsLightboxOpen(false)}
            style={{
              position: 'absolute',
              top: '1.5rem',
              right: '1.5rem',
              background: 'rgba(255, 255, 255, 0.1)',
              border: 'none',
              color: '#FFF',
              fontSize: '1.5rem',
              width: '44px',
              height: '44px',
              borderRadius: '50%',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            ✕
          </button>

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img 
            src={currentImage} 
            alt={`${title} Fullscreen`}
            style={{
              maxWidth: '90vw',
              maxHeight: '85vh',
              objectFit: 'contain',
              borderRadius: 'var(--radius-md)',
              boxShadow: '0 20px 50px rgba(0,0,0,0.8)'
            }}
            onClick={(e) => e.stopPropagation()}
          />

          <div style={{ color: 'var(--text-secondary)', marginTop: '1rem', fontSize: '0.9rem' }}>
            {title} ({selectedIndex + 1} of {photoList.length})
          </div>
        </div>
      )}
    </div>
  );
}
