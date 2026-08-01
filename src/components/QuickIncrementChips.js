'use client';

import React from 'react';

export default function QuickIncrementChips({ currentPrice, minIncrement, onSelectAmount, disabled }) {
  const presets = [
    { label: `+R${minIncrement}`, offset: minIncrement },
    { label: `+R${minIncrement * 2}`, offset: minIncrement * 2 },
    { label: `+R${minIncrement * 5}`, offset: minIncrement * 5 },
    { label: `+R${minIncrement * 10}`, offset: minIncrement * 10 }
  ];

  const basePrice = currentPrice > 0 ? currentPrice : 0;

  return (
    <div className="flex flex-col gap-1.5 my-2">
      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
        Quick Increment Presets:
      </span>
      <div className="flex flex-wrap gap-2">
        {presets.map((preset, idx) => {
          const targetAmount = basePrice + preset.offset;
          return (
            <button
              key={idx}
              type="button"
              disabled={disabled}
              onClick={() => onSelectAmount(targetAmount)}
              className="px-3 py-1.5 text-xs font-bold rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 active:scale-95 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {preset.label} <span className="text-[10px] opacity-75">(R{targetAmount.toLocaleString()})</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
