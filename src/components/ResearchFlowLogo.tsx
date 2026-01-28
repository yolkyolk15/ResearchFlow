import React from 'react';

interface ResearchFlowLogoProps {
  className?: string;
  size?: number;
}

export const ResearchFlowLogo: React.FC<ResearchFlowLogoProps> = ({ className = "", size = 24 }) => {
  const waveGradientId = "research-flow-wave-gradient-final";
  const bgGradientId = "research-flow-bg-gradient-final";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <defs>
        {/* Wave Gradient: Purple-Blue -> Cyan -> Light Green */}
        <linearGradient id={waveGradientId} x1="6" y1="18" x2="19" y2="6" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4f46e5" /> {/* Indigo/Purple Blue */}
          <stop offset="0.5" stopColor="#22d3ee" /> {/* Cyan */}
          <stop offset="1" stopColor="#86efac" /> {/* Light Green */}
        </linearGradient>
        
        {/* Background Gradient: White -> Very Subtle Light Blue/Teal */}
        <linearGradient id={bgGradientId} x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffffff" />
          <stop offset="1" stopColor="#e0f2fe" /> {/* Light Sky Blue */}
        </linearGradient>
      </defs>
      
      {/* Background Container - No Border Stroke, Just Fill */}
      <rect 
        width="24" 
        height="24" 
        rx="5" 
        fill={`url(#${bgGradientId})`} 
      />

      {/* Wave Curve Line - Matching the final image shape */}
      <path
        d="M7 17 C9 12 11 12 13 14.5 C 15 17 17 8 19 7"
        stroke={`url(#${waveGradientId})`}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
