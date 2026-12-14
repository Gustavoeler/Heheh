import React from 'react';
import {
  ClubIdentity,
  ShieldBannerStyle,
  ShieldBorderStyle,
  ShieldIcon,
  ShieldPattern,
  ShieldShape,
  ShieldTopOrnament,
} from '../types/game';

interface ClubCrestProps {
  identity: ClubIdentity;
  size?: number;
  className?: string;
}

export function renderShapePath(shape: ShieldShape): string {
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
    case 'hexagon':
      return 'M50 7 L87 26 V64 L50 93 L13 64 V26 Z';
    case 'banner':
      return 'M16 10 H84 V78 L50 94 L16 78 Z';
    case 'modern_v':
      return 'M12 12 H88 L76 62 L50 93 L24 62 Z';
  }
}

function renderPattern(pattern: ShieldPattern, secondary: string) {
  switch (pattern) {
    case 'solid':
      return null;
    case 'diagonal':
      return <polygon points="0,100 100,20 100,100" fill={secondary} opacity="0.9" />;
    case 'half_vertical':
      return <rect x="50" y="0" width="50" height="100" fill={secondary} opacity="0.92" />;
    case 'half_horizontal':
      return <rect x="0" y="50" width="100" height="50" fill={secondary} opacity="0.92" />;
    case 'stripes_vertical':
      return (
        <g fill={secondary} opacity="0.92">
          <rect x="20" y="0" width="11" height="100" />
          <rect x="44.5" y="0" width="11" height="100" />
          <rect x="69" y="0" width="11" height="100" />
        </g>
      );
    case 'stripes_horizontal':
      return (
        <g fill={secondary} opacity="0.92">
          <rect x="0" y="18" width="100" height="11" />
          <rect x="0" y="42" width="100" height="11" />
          <rect x="0" y="66" width="100" height="11" />
        </g>
      );
    case 'sash':
      return <polygon points="-8,78 78,-8 106,20 20,106" fill={secondary} opacity="0.92" />;
    case 'chevron':
      return (
        <g fill={secondary} opacity="0.92">
          <polygon points="0,34 50,58 100,34 100,49 50,73 0,49" />
          <polygon points="0,58 50,82 100,58 100,72 50,96 0,72" />
        </g>
      );
    case 'quartered':
      return (
        <g fill={secondary} opacity="0.92">
          <rect x="50" y="0" width="50" height="50" />
          <rect x="0" y="50" width="50" height="50" />
        </g>
      );
  }
}

function renderIcon(icon: ShieldIcon, accent: string, secondary: string, yOffset = 0) {
  if (icon === 'none') return null;

  return (
    <g transform={`translate(0, ${yOffset})`}>
      {icon === 'crown' && (
        <path
          d="M28 52 L34 31 L44 41 L50 27 L56 41 L66 31 L72 52 Z"
          fill={accent}
          stroke={secondary}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}
      {icon === 'star' && (
        <polygon
          points="50,23 56,37 71,38 59,47 63,62 50,53 37,62 41,47 29,38 44,37"
          fill={accent}
          stroke={secondary}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}
      {icon === 'bolt' && (
        <polygon
          points="54,22 36,48 49,48 45,66 65,39 51,39"
          fill={accent}
          stroke={secondary}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}
      {icon === 'trophy' && (
        <g fill={accent} stroke={secondary} strokeWidth="1.4" strokeLinejoin="round">
          <path d="M36 25 H64 V39 C64 48 58 53 50 53 C42 53 36 48 36 39 Z" />
          <path d="M36 28 H30 C30 37 33 41 37 41" fill="none" stroke={accent} strokeWidth="2.4" />
          <path d="M64 28 H70 C70 37 67 41 63 41" fill="none" stroke={accent} strokeWidth="2.4" />
          <rect x="47" y="53" width="6" height="7" />
          <rect x="39" y="59" width="22" height="4.5" rx="1.5" />
        </g>
      )}
      {icon === 'ball' && (
        <g>
          <circle cx="50" cy="42" r="14" fill="#FFFFFF" stroke={secondary} strokeWidth="2.5" />
          <polygon points="50,34 56,39 54,47 46,47 44,39" fill={secondary} />
          <line x1="50" y1="28" x2="50" y2="34" stroke={secondary} strokeWidth="1.8" />
          <line x1="37" y1="38" x2="44" y2="39" stroke={secondary} strokeWidth="1.8" />
          <line x1="63" y1="38" x2="56" y2="39" stroke={secondary} strokeWidth="1.8" />
        </g>
      )}
      {icon === 'stripes' && (
        <g fill={accent} opacity="0.95">
          <rect x="33" y="21" width="7" height="36" rx="2" />
          <rect x="46.5" y="21" width="7" height="36" rx="2" />
          <rect x="60" y="21" width="7" height="36" rx="2" />
        </g>
      )}
      {icon === 'shield_cross' && (
        <g fill={accent} stroke={secondary} strokeWidth="1.2">
          <rect x="45" y="22" width="10" height="38" rx="2" />
          <rect x="31" y="36" width="38" height="10" rx="2" />
        </g>
      )}
      {icon === 'eagle' && (
        <g fill={accent} stroke={secondary} strokeWidth="1.4" strokeLinejoin="round">
          <path d="M50 25 L55 31 L74 28 L66 40 L72 44 L56 46 L53 58 L50 53 L47 58 L44 46 L28 44 L34 40 L26 28 L45 31 Z" />
          <circle cx="50" cy="31" r="2.2" fill={secondary} />
        </g>
      )}
      {icon === 'lion' && (
        <g fill={accent} stroke={secondary} strokeWidth="1.4" strokeLinejoin="round">
          <path d="M50 22 L57 27 L64 25 L63 34 L68 41 L61 48 L59 56 L50 53 L41 56 L39 48 L32 41 L37 34 L36 25 L43 27 Z" />
          <circle cx="45" cy="37" r="2" fill={secondary} />
          <circle cx="55" cy="37" r="2" fill={secondary} />
          <polygon points="50,41 47,45 53,45" fill={secondary} />
        </g>
      )}
      {icon === 'flame' && (
        <path
          d="M52 21 C59 30 66 36 65 46 C64 55 57 60 50 60 C42 60 35 54 36 44 C37 37 42 33 44 28 C46 33 49 33 50 28 Z"
          fill={accent}
          stroke={secondary}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      )}
      {icon === 'anchor' && (
        <g fill="none" stroke={accent} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="50" cy="26" r="4.5" />
          <line x1="50" y1="30.5" x2="50" y2="57" />
          <line x1="39" y1="36" x2="61" y2="36" />
          <path d="M34 46 C34 56 43 59 50 59 C57 59 66 56 66 46" />
        </g>
      )}
      {icon === 'sword' && (
        <g stroke={accent} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="34" y1="55" x2="65" y2="24" />
          <line x1="66" y1="55" x2="35" y2="24" />
          <line x1="33" y1="45" x2="43" y2="55" strokeWidth="3.6" />
          <line x1="67" y1="45" x2="57" y2="55" strokeWidth="3.6" />
        </g>
      )}
      {icon === 'wings' && (
        <g fill={accent} stroke={secondary} strokeWidth="1.2" strokeLinejoin="round">
          <path d="M47 44 L23 28 L29 37 L22 39 L31 45 L26 48 L45 50 Z" />
          <path d="M53 44 L77 28 L71 37 L78 39 L69 45 L74 48 L55 50 Z" />
          <circle cx="50" cy="43" r="6" />
        </g>
      )}
    </g>
  );
}

function renderStarsRow(count: number, accent: string) {
  if (count <= 0) return null;
  const clamped = Math.min(5, Math.max(1, count));
  const spacing = 12;
  const startX = 50 - ((clamped - 1) * spacing) / 2;

  return (
    <g>
      {Array.from({ length: clamped }, (_, i) => {
        const cx = startX + i * spacing;
        const cy = -4;
        return (
          <polygon
            key={i}
            transform={`translate(${cx}, ${cy}) scale(0.45)`}
            points="0,-11 3,-3 11,-3 5,2 7,10 0,5 -7,10 -5,2 -11,-3 -3,-3"
            fill={accent}
            stroke="#0F172A"
            strokeWidth="1.4"
          />
        );
      })}
    </g>
  );
}

function renderTopOrnament(ornament: ShieldTopOrnament, accent: string) {
  if (ornament === 'crown') {
    return (
      <path
        d="M35 3 L39 -9 L45 -3 L50 -11 L55 -3 L61 -9 L65 3 Z"
        fill={accent}
        stroke="#0F172A"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    );
  }
  if (ornament === 'laurel') {
    return (
      <g fill="none" stroke={accent} strokeWidth="2.6" strokeLinecap="round">
        <path d="M12 72 C3 52 3 28 15 12" />
        <path d="M88 72 C97 52 97 28 85 12" />
      </g>
    );
  }
  return null;
}

export const ClubCrest: React.FC<ClubCrestProps> = ({
  identity,
  size = 40,
  className = '',
}) => {
  const { crest, sigla } = identity;
  const clipId = React.useId();
  const pathD = renderShapePath(crest.shape);

  const pattern: ShieldPattern = crest.pattern ?? 'diagonal';
  const borderStyle: ShieldBorderStyle = crest.borderStyle ?? 'single';
  const bannerStyle: ShieldBannerStyle = crest.bannerStyle ?? 'ribbon';
  const bannerColor = crest.bannerColor ?? '#0F172A';
  const siglaColor = crest.siglaColor ?? '#FFFFFF';
  const starsCount = crest.starsCount ?? 0;
  const topOrnament: ShieldTopOrnament = crest.topOrnament ?? 'none';

  const hasTopExtra = starsCount > 0 || topOrnament === 'crown';
  const hasSideExtra = topOrnament === 'laurel';
  const viewBox = hasTopExtra
    ? hasSideExtra
      ? '-4 -14 108 116'
      : '0 -14 100 116'
    : hasSideExtra
    ? '-4 0 108 102'
    : '0 0 100 100';

  const iconYOffset = bannerStyle === 'top_arch' ? 10 : bannerStyle === 'none' ? 2 : 0;
  const cleanSigla = (sigla || 'CLB').slice(0, 3).toUpperCase();

  return (
    <svg
      width={size}
      height={size}
      viewBox={viewBox}
      className={`shrink-0 ${className}`}
      aria-label={`Escudo ${identity.shortName}`}
    >
      <defs>
        <clipPath id={clipId}>
          <path d={pathD} />
        </clipPath>
      </defs>

      {renderTopOrnament(topOrnament, crest.accentColor)}
      {starsCount > 0 && topOrnament !== 'crown' && renderStarsRow(starsCount, crest.accentColor)}
      {starsCount > 0 && topOrnament === 'crown' && (
        <g transform="translate(0, -10)">{renderStarsRow(starsCount, crest.accentColor)}</g>
      )}

      {/* Base */}
      <path d={pathD} fill={crest.primaryColor} />

      {/* Internal Pattern & Banner */}
      <g clipPath={`url(#${clipId})`}>
        {renderPattern(pattern, crest.secondaryColor)}

        {bannerStyle === 'ribbon' && (
          <rect x="8" y="59" width="84" height="18" fill={bannerColor} opacity="0.93" />
        )}
        {bannerStyle === 'top_arch' && (
          <rect x="8" y="13" width="84" height="17" fill={bannerColor} opacity="0.93" />
        )}
      </g>

      {/* Border Styles */}
      {borderStyle === 'single' && (
        <path
          d={pathD}
          fill="none"
          stroke={crest.accentColor}
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
      )}
      {borderStyle === 'thick' && (
        <path
          d={pathD}
          fill="none"
          stroke={crest.accentColor}
          strokeWidth="7"
          strokeLinejoin="round"
        />
      )}
      {borderStyle === 'double' && (
        <>
          <path
            d={pathD}
            fill="none"
            stroke={crest.accentColor}
            strokeWidth="5"
            strokeLinejoin="round"
          />
          <path
            d={pathD}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.5"
            strokeLinejoin="round"
            opacity="0.7"
            transform="translate(50,50) scale(0.89) translate(-50,-50)"
          />
        </>
      )}

      {/* Center Emblem */}
      {renderIcon(crest.icon, crest.accentColor, crest.secondaryColor, iconYOffset)}

      {/* Pill Banner Outside/Overlay */}
      {bannerStyle === 'pill' && (
        <rect
          x="19"
          y="59"
          width="62"
          height="17"
          rx="5"
          fill={bannerColor}
          stroke={crest.accentColor}
          strokeWidth="1.8"
        />
      )}

      {/* Sigla Typography */}
      {bannerStyle !== 'none' ? (
        <text
          x="50"
          y={bannerStyle === 'top_arch' ? '25.5' : '71.5'}
          textAnchor="middle"
          fill={siglaColor}
          fontSize="12"
          fontWeight="800"
          fontFamily="Barlow Condensed, sans-serif"
          letterSpacing="1.4"
        >
          {cleanSigla}
        </text>
      ) : (
        <text
          x="50"
          y={crest.icon === 'none' ? '54' : '74'}
          textAnchor="middle"
          fill={siglaColor}
          stroke="#0F172A"
          strokeWidth="0.8"
          paintOrder="stroke"
          fontSize={crest.icon === 'none' ? '22' : '13'}
          fontWeight="900"
          fontFamily="Barlow Condensed, sans-serif"
          letterSpacing="1.5"
        >
          {cleanSigla}
        </text>
      )}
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
  const crestPath = renderShapePath(identity.crest.shape);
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
            d={crestPath}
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
