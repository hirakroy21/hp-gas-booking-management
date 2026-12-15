import React, { useId } from 'react';

/**
 * Resolution-independent, razor-sharp glossy blue diamond & crystal wave backdrop.
 * Built with pure CSS gradients and crisp vector SVG facets (zero blur filters,
 * zero stretched raster artifacts, zero cloudy overlays).
 */
export const BlueDiamondBannerBackdrop: React.FC = () => {
  const uid = useId().replace(/:/g, '');
  const id = (name: string) => `${uid}-${name}`;

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden pointer-events-none select-none bg-[linear-gradient(118deg,#041A5E_0%,#0838A8_28%,#0C63E4_56%,#0EA5E9_80%,#062D8F_100%)]"
    >
      <svg
        viewBox="0 0 1600 320"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Deep Royal & Sapphire Wave Gradients */}
          <linearGradient id={id('waveDeep')} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#02134A" stopOpacity="0.92" />
            <stop offset="50%" stopColor="#0942BC" stopOpacity="0.78" />
            <stop offset="100%" stopColor="#0284C7" stopOpacity="0.65" />
          </linearGradient>

          <linearGradient id={id('waveSapphire')} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#05267D" stopOpacity="0.72" />
            <stop offset="42%" stopColor="#1266F1" stopOpacity="0.82" />
            <stop offset="78%" stopColor="#38BDF8" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.8" />
          </linearGradient>

          <linearGradient id={id('waveCyanRibbon')} x1="0%" y1="80%" x2="100%" y2="10%">
            <stop offset="0%" stopColor="#0C4A6E" stopOpacity="0.18" />
            <stop offset="30%" stopColor="#0284C7" stopOpacity="0.62" />
            <stop offset="62%" stopColor="#38BDF8" stopOpacity="0.78" />
            <stop offset="85%" stopColor="#67E8F9" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#0284C7" stopOpacity="0.35" />
          </linearGradient>

          <linearGradient id={id('ribbonGloss')} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.05" />
            <stop offset="35%" stopColor="#BAE6FD" stopOpacity="0.58" />
            <stop offset="60%" stopColor="#FFFFFF" stopOpacity="0.78" />
            <stop offset="82%" stopColor="#67E8F9" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.12" />
          </linearGradient>

          {/* Crisp Cut-Diamond Facet Gradients */}
          <linearGradient id={id('facetBright')} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.46" />
            <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#0369A1" stopOpacity="0.14" />
          </linearGradient>

          <linearGradient id={id('facetCyan')} x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#A5F3FC" stopOpacity="0.52" />
            <stop offset="50%" stopColor="#0EA5E9" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#0A3A9E" stopOpacity="0.22" />
          </linearGradient>

          <linearGradient id={id('facetRoyal')} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#041E6B" stopOpacity="0.58" />
            <stop offset="50%" stopColor="#1D4ED8" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.26" />
          </linearGradient>

          <linearGradient id={id('edgeSpec')} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.1" />
            <stop offset="30%" stopColor="#E0F2FE" stopOpacity="0.85" />
            <stop offset="65%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#67E8F9" stopOpacity="0.25" />
          </linearGradient>
        </defs>

        {/* Layer 1: Sweeping Deep Royal & Sapphire Base Waves */}
        <path
          d="M0,0 L1600,0 L1600,135 C1350,70 1120,210 820,165 C520,120 280,240 0,195 Z"
          fill={`url(#${id('waveDeep')})`}
        />
        <path
          d="M0,255 C260,185 520,285 840,180 C1140,80 1370,150 1600,72 L1600,320 L0,320 Z"
          fill={`url(#${id('waveSapphire')})`}
        />

        {/* Layer 2: Luminous Translucent Sky-Blue & Cyan Glass Ribbon */}
        <path
          d="M-20,310 C270,220 530,248 825,135 C1090,34 1340,95 1620,18 L1620,152 C1360,225 1120,140 845,235 C560,330 285,290 -20,340 Z"
          fill={`url(#${id('waveCyanRibbon')})`}
        />

        {/* Layer 3: Sharp Cut-Diamond Crystal Facets */}
        <g>
          {/* Left-Center Sapphire Prism Cluster */}
          <polygon points="360,0 530,0 445,115" fill={`url(#${id('facetRoyal')})`} />
          <polygon points="530,0 695,0 615,128 445,115" fill={`url(#${id('facetBright')})`} />
          <polygon points="445,115 615,128 515,240" fill={`url(#${id('facetCyan')})`} />
          <polygon points="615,128 775,88 710,210 515,240" fill={`url(#${id('facetBright')})`} />

          {/* Center-Right Radiant Diamond Facets */}
          <polygon points="775,88 965,24 895,165 710,210" fill={`url(#${id('facetCyan')})`} />
          <polygon points="965,24 1140,0 1075,132 895,165" fill={`url(#${id('facetBright')})`} />
          <polygon points="895,165 1075,132 1015,268 815,290" fill={`url(#${id('facetRoyal')})`} />
          <polygon points="1075,132 1265,62 1205,208 1015,268" fill={`url(#${id('facetCyan')})`} />

          {/* Far-Right Polished Crystal Cuts */}
          <polygon points="1140,0 1355,0 1265,62 1075,132" fill={`url(#${id('facetRoyal')})`} />
          <polygon points="1355,0 1600,0 1480,126 1265,62" fill={`url(#${id('facetBright')})`} />
          <polygon points="1265,62 1480,126 1390,262 1205,208" fill={`url(#${id('facetCyan')})`} />
          <polygon points="1480,126 1600,85 1600,320 1390,262" fill={`url(#${id('facetRoyal')})`} />

          {/* Crisp Hairline Facet Refraction Edges */}
          <polyline
            points="445,115 615,128 775,88 965,24 1075,132 1265,62 1480,126"
            fill="none"
            stroke="rgba(224,242,254,0.42)"
            strokeWidth="1.25"
          />
          <polyline
            points="515,240 710,210 895,165 1015,268 1205,208 1390,262"
            fill="none"
            stroke="rgba(165,243,252,0.38)"
            strokeWidth="1.1"
          />
          <line x1="615" y1="128" x2="710" y2="210" stroke="rgba(255,255,255,0.34)" strokeWidth="1" />
          <line x1="895" y1="165" x2="965" y2="24" stroke="rgba(255,255,255,0.42)" strokeWidth="1.2" />
          <line x1="1075" y1="132" x2="1205" y2="208" stroke="rgba(224,242,254,0.36)" strokeWidth="1" />
          <line x1="1265" y1="62" x2="1390" y2="262" stroke="rgba(255,255,255,0.32)" strokeWidth="1" />
        </g>

        {/* Layer 4: Razor-Sharp Glossy Specular Wave Crests */}
        <path
          d="M-20,268 C265,182 525,245 835,134 C1105,37 1350,94 1620,16"
          fill="none"
          stroke={`url(#${id('edgeSpec')})`}
          strokeWidth="2.4"
        />
        <path
          d="M-20,305 C285,222 555,280 860,174 C1135,78 1370,136 1620,66"
          fill="none"
          stroke={`url(#${id('ribbonGloss')})`}
          strokeWidth="1.8"
        />
        <path
          d="M180,0 C440,86 730,18 1030,96 C1275,160 1445,105 1620,145"
          fill="none"
          stroke="rgba(186,230,253,0.42)"
          strokeWidth="1.5"
        />

        {/* Layer 5: Sharp Diamond Star-Glint Accents (Crisp 4-Point Optical Sparkles, No Blur) */}
        <g fill="#FFFFFF" opacity="0.88">
          <path d="M965,14 L967.2,21.8 L975,24 L967.2,26.2 L965,34 L962.8,26.2 L955,24 L962.8,21.8 Z" />
          <path d="M1265,54 L1266.8,60.2 L1273,62 L1266.8,63.8 L1265,70 L1263.2,63.8 L1257,62 L1263.2,60.2 Z" />
          <path d="M615,121 L616.5,126.5 L622,128 L616.5,129.5 L615,135 L613.5,129.5 L608,128 L613.5,126.5 Z" />
        </g>
      </svg>

      {/* Crisp Directional Text-Readability Depth on Left (Transparent on Right to Preserve Full Brilliance) */}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(3,21,74,0.42)_0%,rgba(4,30,102,0.16)_44%,rgba(4,30,102,0)_75%)]" />

      {/* Crisp Polished Glass Top & Perimeter Specular Rim */}
      <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-cyan-200/40 via-white/80 to-cyan-200/40" />
      <div className="absolute inset-0 ring-1 ring-inset ring-cyan-100/35" />
    </div>
  );
};
