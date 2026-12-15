import React from 'react';

interface HpLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

export const HpLogo: React.FC<HpLogoProps> = ({ size = 'md' }) => {
  const dim = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-12 h-12' : 'w-10 h-10';
  return (
    <div
      className={`${dim} rounded-xl bg-[#003B73] flex items-center justify-center shrink-0 relative overflow-hidden`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 40 40" className="w-full h-full" fill="none">
        <rect width="40" height="40" rx="10" fill="#003B73" />
        <path
          d="M20 7C16.2 12.1 12.5 16.5 12.5 22C12.5 26.4 15.9 29.8 20 29.8C24.1 29.8 27.5 26.4 27.5 22C27.5 16.5 23.8 12.1 20 7Z"
          fill="#D91E2A"
        />
        <path
          d="M20 14.5C18.2 17.2 16.5 19.6 16.5 22.3C16.5 24.4 18.1 26.1 20 26.1C21.9 26.1 23.5 24.4 23.5 22.3C23.5 19.6 21.8 17.2 20 14.5Z"
          fill="#FFFFFF"
        />
        <rect x="11" y="32" width="18" height="2.4" rx="1.2" fill="#FFFFFF" fillOpacity="0.9" />
      </svg>
    </div>
  );
};
