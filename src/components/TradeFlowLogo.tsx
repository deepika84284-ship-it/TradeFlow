import React from 'react';

interface TradeFlowLogoProps {
  className?: string;
  size?: 'sm' | 'md';
}

export const TradeFlowMark: React.FC<TradeFlowLogoProps> = ({ className = '', size = 'md' }) => {
  const dim = size === 'sm' ? 'w-7 h-7' : 'w-8 h-8';
  return (
    <div
      className={`${dim} rounded-lg bg-secondary text-on-secondary flex items-center justify-center shrink-0 shadow-xs ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="w-4 h-4"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3 17l5.5-5.5 4 4L21 7" />
        <path d="M15 7h6v6" />
        <path d="M3 20h18" strokeOpacity="0.45" />
      </svg>
    </div>
  );
};
