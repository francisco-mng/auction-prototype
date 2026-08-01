'use client';

import React, { useState, useEffect } from 'react';

export default function TwoStageInlineBidButton({
  onConfirm,
  initialText = 'Submit Direct Bid',
  confirmText = 'Click to Confirm Bid',
  submittingText = 'Submitting Bid...',
  variant = 'primary',
  disabled = false
}) {
  const [stage, setStage] = useState('initial'); // 'initial' | 'confirming' | 'submitting'

  useEffect(() => {
    let timer;
    if (stage === 'confirming') {
      timer = setTimeout(() => {
        setStage('initial');
      }, 4000);
    }
    return () => clearTimeout(timer);
  }, [stage]);

  const handleClick = (e) => {
    e.preventDefault();
    if (disabled || stage === 'submitting') return;

    if (stage === 'initial') {
      setStage('confirming');
    } else if (stage === 'confirming') {
      setStage('submitting');
      onConfirm().finally(() => {
        setStage('initial');
      });
    }
  };

  const btnClass = variant === 'purple' ? 'btn btn-purple' : 'btn btn-primary';

  let text = initialText;
  if (stage === 'confirming') {
    text = `✓ ${confirmText}`;
  } else if (stage === 'submitting') {
    text = submittingText;
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled || stage === 'submitting'}
      className={btnClass}
      style={{
        width: '100%',
        backgroundColor: stage === 'confirming' ? 'var(--accent-amber, #f59e0b)' : undefined,
        color: stage === 'confirming' ? '#0f172a' : undefined,
        fontWeight: 'bold',
        transition: 'all 0.2s ease'
      }}
    >
      {text}
    </button>
  );
}
