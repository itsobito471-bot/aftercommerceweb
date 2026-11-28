import React from 'react';

// ── SVG Isometric 3D Cube Component (Pixel-perfect vector geometry) ──
export function IsometricCube({
  topColor = '#10B981',
  leftColor = '#1E3A8A',
  rightColor = '#FF6B35',
  hasFlag = false,
  size = 110,
  glow = false
}: {
  topColor?: string;
  leftColor?: string;
  rightColor?: string;
  hasFlag?: boolean;
  size?: number;
  glow?: boolean;
}) {
  return (
    <div className="relative flex items-center justify-center select-none" style={{ width: size, height: size }}>
      {glow && (
        <div 
          className="absolute inset-0 rounded-full blur-xl pointer-events-none opacity-40"
          style={{ background: `radial-gradient(circle, ${topColor} 0%, transparent 70%)` }}
        />
      )}
      <svg
        viewBox="0 0 200 200"
        className="w-full h-full drop-shadow-md overflow-visible"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Top Face */}
        <path
          d="M 100,52 L 142,76 L 100,100 L 58,76 Z"
          fill={topColor}
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {/* Left Face */}
        <path
          d="M 58,76 L 100,100 L 100,148 L 58,124 Z"
          fill={leftColor}
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {/* Right Face */}
        <path
          d="M 100,100 L 142,76 L 142,124 L 100,148 Z"
          fill={rightColor}
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {/* Vertex Circular Nodes */}
        <circle cx="100" cy="52" r="4.5" fill="#FFFFFF" stroke={topColor} strokeWidth="1.5" />
        <circle cx="142" cy="76" r="4.5" fill="#FFFFFF" stroke={topColor} strokeWidth="1.5" />
        <circle cx="142" cy="124" r="4.5" fill="#FFFFFF" stroke={rightColor} strokeWidth="1.5" />
        <circle cx="100" cy="148" r="4.5" fill="#FFFFFF" stroke={leftColor} strokeWidth="1.5" />
        <circle cx="58" cy="124" r="4.5" fill="#FFFFFF" stroke={leftColor} strokeWidth="1.5" />
        <circle cx="58" cy="76" r="4.5" fill="#FFFFFF" stroke={leftColor} strokeWidth="1.5" />
        <circle cx="100" cy="100" r="4.5" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1.5" />

        {/* Optional Expedition Flag on Top Vertex */}
        {hasFlag && (
          <g>
            <line x1="100" y1="52" x2="100" y2="24" stroke="#FBBF24" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M 100,24 L 124,32 L 100,40 Z" fill="#FBBF24" />
            <circle cx="100" cy="24" r="2.5" fill="#FFFFFF" />
          </g>
        )}
      </svg>
    </div>
  );
}

// ── SVG Isometric Faceted Polyhedron ──
export function IsometricPolyhedron({ size = 110 }: { size?: number }) {
  return (
    <div className="relative flex items-center justify-center select-none" style={{ width: size, height: size }}>
      <svg
        viewBox="0 0 200 200"
        className="w-full h-full drop-shadow-md overflow-visible"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <polygon
          points="100,162 144,142 152,108 100,126 48,108 56,142"
          fill="#0F1C4D"
          stroke="#38BDF8"
          strokeWidth="1.5"
          opacity="0.8"
        />
        <polygon
          points="100,38 148,82 100,126 52,82"
          fill="#1E3A8A"
          stroke="#38BDF8"
          strokeWidth="1.5"
          opacity="0.9"
        />
        <polygon
          points="100,38 100,126 148,82"
          fill="#2563EB"
          stroke="#FFFFFF"
          strokeWidth="2"
        />
        <polygon
          points="100,38 52,82 100,126"
          fill="#1D4ED8"
          stroke="#FFFFFF"
          strokeWidth="2"
        />
        <polygon
          points="100,52 128,78 100,104 72,78"
          fill="#FF6B35"
          stroke="#FED7AA"
          strokeWidth="1.5"
        />
        <circle cx="100" cy="38" r="3.5" fill="#FFFFFF" />
        <circle cx="148" cy="82" r="3.5" fill="#FFFFFF" />
        <circle cx="100" cy="126" r="3.5" fill="#FFFFFF" />
        <circle cx="52" cy="82" r="3.5" fill="#FFFFFF" />
      </svg>
    </div>
  );
}

// ── Dynamic Multi-Dimensional Geometric Progress Shape (Matches Image 3) ──
// Generates an N-dimension isometric geometry where each node corresponds to a unit.
// Completed units light up their respective vertices and faces; uncompleted remain dark wireframe.
export function DimensionalProgressShape({
  totalUnits = 10,
  completedUnits = 0,
  size = 125,
  isEnrolled = true
}: {
  totalUnits?: number;
  completedUnits?: number;
  size?: number;
  isEnrolled?: boolean;
}) {
  const safeTotal = Math.max(1, totalUnits);
  const safeCompleted = isEnrolled ? Math.min(safeTotal, Math.max(0, completedUnits)) : 0;
  const progressRatio = safeCompleted / safeTotal;

  // Face coloring based on completion progress
  // Top Face (Emerald) activates first, Left Face (Blue) second, Right Face (Orange) third
  const topActive = isEnrolled && progressRatio > 0;
  const leftActive = isEnrolled && progressRatio >= 0.33;
  const rightActive = isEnrolled && progressRatio >= 0.66;

  const topOpacity = isEnrolled ? Math.min(1, Math.max(0.2, progressRatio * 1.5)) : 0.15;
  const leftOpacity = isEnrolled ? Math.min(1, Math.max(0.15, (progressRatio - 0.25) * 1.5)) : 0.12;
  const rightOpacity = isEnrolled ? Math.min(1, Math.max(0.15, (progressRatio - 0.55) * 2)) : 0.12;

  // Key 3D Isometric Coordinates
  // Top Face: (100, 52) -> (142, 76) -> (100, 100) -> (58, 76)
  // Left Face: (58, 76) -> (100, 100) -> (100, 148) -> (58, 124)
  // Right Face: (100, 100) -> (142, 76) -> (142, 124) -> (100, 148)
  const baseVertices = [
    { x: 100, y: 52, color: '#10B981' },   // 0: Top Peak (Green)
    { x: 142, y: 76, color: '#10B981' },   // 1: Top Right (Green)
    { x: 142, y: 124, color: '#FF6B35' },  // 2: Bottom Right (Orange)
    { x: 100, y: 148, color: '#2563EB' },  // 3: Bottom Center (Blue)
    { x: 58, y: 124, color: '#2563EB' },   // 4: Bottom Left (Blue)
    { x: 58, y: 76, color: '#10B981' },    // 5: Top Left (Green)
    { x: 100, y: 100, color: '#FFFFFF' }   // 6: Center Nexus
  ];

  // Generate N dimensional nodes evenly distributed around the geometric perimeter and edges
  const dimensionNodes = Array.from({ length: safeTotal }).map((_, idx) => {
    if (idx < baseVertices.length) {
      return { ...baseVertices[idx], id: idx };
    }
    // Interpolate additional dimensional points along edges for larger N (e.g. 10 or 12 units)
    const extraIdx = idx - baseVertices.length;
    const edgePairs = [
      [baseVertices[0], baseVertices[1]],
      [baseVertices[1], baseVertices[2]],
      [baseVertices[2], baseVertices[3]],
      [baseVertices[3], baseVertices[4]],
      [baseVertices[4], baseVertices[5]],
      [baseVertices[5], baseVertices[0]],
      [baseVertices[6], baseVertices[0]],
      [baseVertices[6], baseVertices[3]],
    ];
    const pair = edgePairs[extraIdx % edgePairs.length];
    const t = 0.5;
    return {
      x: Math.round(pair[0].x * (1 - t) + pair[1].x * t),
      y: Math.round(pair[0].y * (1 - t) + pair[1].y * t),
      color: pair[0].color,
      id: idx
    };
  });

  return (
    <div className="relative flex items-center justify-center select-none" style={{ width: size, height: size }}>
      {/* Dynamic Ambient Core Glow */}
      {isEnrolled && safeCompleted > 0 && (
        <div
          className="absolute inset-0 rounded-full blur-2xl pointer-events-none opacity-40 transition-all duration-700"
          style={{
            background: progressRatio >= 0.8
              ? 'radial-gradient(circle, #FF6B35 0%, #10B981 50%, transparent 75%)'
              : progressRatio >= 0.4
              ? 'radial-gradient(circle, #2563EB 0%, #10B981 50%, transparent 75%)'
              : 'radial-gradient(circle, #10B981 0%, transparent 70%)'
          }}
        />
      )}

      <svg
        viewBox="0 0 200 200"
        className="w-full h-full drop-shadow-lg overflow-visible"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="topFaceGrad" x1="58" y1="52" x2="142" y2="100" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>

          <linearGradient id="leftFaceGrad" x1="58" y1="76" x2="100" y2="148" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#1E3A8A" />
          </linearGradient>

          <linearGradient id="rightFaceGrad" x1="100" y1="76" x2="142" y2="148" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FF7D47" />
            <stop offset="100%" stopColor="#EA580C" />
          </linearGradient>
        </defs>

        {/* ── Top Face ── */}
        <path
          d="M 100,52 L 142,76 L 100,100 L 58,76 Z"
          fill={topActive ? 'url(#topFaceGrad)' : '#0F1A3A'}
          fillOpacity={topActive ? topOpacity : 0.3}
          stroke={topActive ? '#FFFFFF' : '#38BDF8'}
          strokeOpacity={topActive ? 0.95 : 0.3}
          strokeWidth="2.5"
          strokeLinejoin="round"
          className="transition-all duration-700"
        />

        {/* ── Left Face ── */}
        <path
          d="M 58,76 L 100,100 L 100,148 L 58,124 Z"
          fill={leftActive ? 'url(#leftFaceGrad)' : '#0C1530'}
          fillOpacity={leftActive ? leftOpacity : 0.25}
          stroke={leftActive ? '#FFFFFF' : '#38BDF8'}
          strokeOpacity={leftActive ? 0.95 : 0.25}
          strokeWidth="2.5"
          strokeLinejoin="round"
          className="transition-all duration-700"
        />

        {/* ── Right Face ── */}
        <path
          d="M 100,100 L 142,76 L 142,124 L 100,148 Z"
          fill={rightActive ? 'url(#rightFaceGrad)' : '#0A122A'}
          fillOpacity={rightActive ? rightOpacity : 0.25}
          stroke={rightActive ? '#FFFFFF' : '#38BDF8'}
          strokeOpacity={rightActive ? 0.95 : 0.25}
          strokeWidth="2.5"
          strokeLinejoin="round"
          className="transition-all duration-700"
        />

        {/* ── Dimensional Node Vertices (Represents Each Unit) ── */}
        {dimensionNodes.map((node, i) => {
          const isDone = isEnrolled && i < safeCompleted;
          const isCurrent = isEnrolled && i === safeCompleted;

          return (
            <g key={node.id} className="transition-all duration-500">
              {/* Outer Glow Halo for Active Completed Nodes */}
              {isDone && (
                <circle
                  cx={node.x}
                  cy={node.y}
                  r="7"
                  fill={node.color}
                  fillOpacity="0.3"
                  className="animate-pulse"
                />
              )}

              {/* Pulsing indicator for currently active learning node */}
              {isCurrent && (
                <circle
                  cx={node.x}
                  cy={node.y}
                  r="8"
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="1.5"
                  strokeDasharray="2 2"
                  className="animate-spin"
                  style={{ transformOrigin: `${node.x}px ${node.y}px`, animationDuration: '4s' }}
                />
              )}

              {/* Core Vertex Circle */}
              <circle
                cx={node.x}
                cy={node.y}
                r={isDone ? 4.5 : 3.5}
                fill={isDone ? '#FFFFFF' : isCurrent ? '#38BDF8' : '#1E293B'}
                stroke={isDone ? node.color : isCurrent ? '#FFFFFF' : 'rgba(148, 163, 184, 0.4)'}
                strokeWidth={isDone ? '2' : '1.5'}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
