import React from 'react';
import { ClubIdentity, ShieldIcon, ShieldShape } from '../types/game';

interface ClubCrestProps {
  identity: ClubIdentity;
  size?: number;
  className?: string;
}

function renderShapePath(shape: ShieldShape): string {
  switch (shape) {
    case 'classic':
      return 'M14 10 H86 V48 C86 74 50 92 50 92 C50 92 14 74 14 48 Z';
    case 'crest':
      return 'M18 12 Q50 4 82 12 L84 52 C84 74 50 92 50 92 C50 92 16 74 16 52 Z';
    case 'diamond':
      return 'M50 6 L92 48 L50 94 L8 48 Z';
    case 'round':
      return 'M50 8 A42 42 0 1 1 49.9 8 Z';
    case 'crown_shield':
      return 'M14 18 L32 8 L50 18 L68 8 L86 18 V52 C86 76 50 92 50 92 C50 92 14 76 14 52 Z';
  }
}

function renderIcon(icon: ShieldIcon, accent: string, secondary: string) {
  switch (icon) {
    case 'crown':
      return (
        <path
          d="M28 52 L34 31 L44 41 L50 27 L56 41 L66 31 L72 52 Z"
          fill={accent}
          stroke={secondary}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      );
    case 'star':
      return (
        <polygon
          points="50,23 56,37 71,38 59,47 63,62 50,53 37,62 41,47 29,38 44,37"
          fill={accent}
        />
      );
    case 'bolt':
      return (
        <polygon
          points="54,22 36,49 49,49 45,67 65,40 51,40"
          fill={accent}
        />
      );
    case 'trophy':
      return (
        <g fill={accent}>
          <path d="M36 26 H64 V40 C64 49 58 54 50 54 C42 54 36 49 36 40 Z" />
          <rect x="47" y="54" width="6" height="8" />
          <rect x="40" y="61" width="20" height="4" rx="1.5" />
        </g>
      );
    case 'ball':
      return (
        <g>
          <circle cx="50" cy="43" r="14" fill="#FFFFFF" stroke={secondary} strokeWidth="2.5" />
          <polygon points="50,35 56,40 54,48 46,48 44,40" fill={secondary} />
        </g>
      );
    case 'stripes':
      return (
        <g fill={accent} opacity="0.9">
          <rect x="33" y="20" width="7" height="42" rx="2" />
          <rect x="46.5" y="20" width="7" height="42" rx="2" />
          <rect x="60" y="20" width="7" height="42" rx="2" />
        </g>
      );
    case 'shield_cross':
      return (
        <g fill={accent}>
          <rect x="45" y="22" width="10" height="40" rx="2" />
          <rect x="30" y="36" width="40" height="10" rx="2" />
        </g>
      );
  }
}

export const ClubCrest: React.FC<ClubCrestProps> = ({
  identity,
  size = 40,
  className = '',
}) => {
  const { crest, sigla } = identity;
  const clipId = React.useId();
  const pathD = renderShapePath(crest.shape);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={`shrink-0 ${className}`}
      aria-label={`Escudo ${identity.shortName}`}
    >
      <defs>
        <clipPath id={clipId}>
          <path d={pathD} />
        </clipPath>
      </defs>

      <path d={pathD} fill={crest.primaryColor} />

      <g clipPath={`url(#${clipId})`}>
        <polygon points="0,100 100,20 100,100" fill={crest.secondaryColor} opacity="0.88" />
        <rect x="10" y="59" width="80" height="18" fill="#0F172A" opacity="0.9" />
      </g>

      <path
        d={pathD}
        fill="none"
        stroke={crest.accentColor}
        strokeWidth="4.5"
        strokeLinejoin="round"
      />

      {renderIcon(crest.icon, crest.accentColor, crest.secondaryColor)}

      <text
        x="50"
        y="71.5"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="12"
        fontWeight="800"
        fontFamily="Barlow Condensed, sans-serif"
        letterSpacing="1.4"
      >
        {sigla.slice(0, 3).toUpperCase()}
      </text>
    </svg>
  );
};

interface KitPreviewProps {
  kit: ClubIdentity['homeKit'];
  identity: ClubIdentity;
  label?: string;
  size?: number;
}

export const KitPreview: React.FC<KitPreviewProps> = ({
  kit,
  identity,
  label,
  size = 96,
}) => {
  const clipId = React.useId();
  return (
    <div className="flex flex-col items-center gap-2">
      <svg
        width={size}
        height={size * 1.08}
        viewBox="0 0 100 108"
        aria-label={label || 'Uniforme'}
      >
        <defs>
          <clipPath id={clipId}>
            <path d="M32 10 L12 22 L19 42 L29 37 L29 68 L71 68 L71 37 L81 42 L88 22 L68 10 Q50 18 32 10 Z" />
          </clipPath>
        </defs>

        {/* Shirt Base */}
        <path
          d="M32 10 L12 22 L19 42 L29 37 L29 68 L71 68 L71 37 L81 42 L88 22 L68 10 Q50 18 32 10 Z"
          fill={kit.shirtPrimary}
          stroke="#CBD5E1"
          strokeWidth="1.5"
        />

        <g clipPath={`url(#${clipId})`}>
          {kit.pattern === 'diagonal' && (
            <polygon points="20,72 82,12 96,26 34,86" fill={kit.shirtSecondary} />
          )}
          {kit.pattern === 'vertical_stripes' && (
            <g fill={kit.shirtSecondary}>
              <rect x="33" y="8" width="7" height="65" />
              <rect x="46.5" y="8" width="7" height="65" />
              <rect x="60" y="8" width="7" height="65" />
            </g>
          )}
          {kit.pattern === 'hoops' && (
            <g fill={kit.shirtSecondary}>
              <rect x="10" y="24" width="80" height="8" />
              <rect x="10" y="42" width="80" height="8" />
              <rect x="10" y="58" width="80" height="8" />
            </g>
          )}
          {kit.pattern === 'shoulders' && (
            <g fill={kit.shirtSecondary}>
              <polygon points="10,18 38,8 34,28 14,38" />
              <polygon points="90,18 62,8 66,28 86,38" />
            </g>
          )}
        </g>

        {/* Collar */}
        <path
          d="M35 10 Q50 20 65 10"
          fill="none"
          stroke={kit.shirtSecondary}
          strokeWidth="2.5"
        />

        {/* Mini Crest on Shirt */}
        <g transform="translate(54, 24) scale(0.14)">
          <path
            d="M14 10 H86 V48 C86 74 50 92 50 92 C50 92 14 74 14 48 Z"
            fill={identity.crest.primaryColor}
            stroke={identity.crest.accentColor}
            strokeWidth="8"
          />
        </g>

        {/* Shorts */}
        <path
          d="M30 72 H70 L74 98 H53 L50 84 L47 98 H26 Z"
          fill={kit.shortsColor}
          stroke="#CBD5E1"
          strokeWidth="1.5"
        />
      </svg>
      {label && <span className="text-xs font-medium text-slate-600">{label}</span>}
    </div>
  );
};
