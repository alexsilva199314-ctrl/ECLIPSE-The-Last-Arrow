import { forwardRef } from 'react';

/**
 * Custom dark-fantasy pixel-art arrowhead cursor for active gameplay.
 * Geometry is anchored with the sharp aiming tip EXACTLY at (0, 0), pointing along +X
 * so CursorManager's `translate3d(clientX, clientY, 0) rotate(aimAngle)` guarantees
 * 1:1 aiming precision with zero offset, lag, or jitter.
 */
export const ArrowCursor = forwardRef<HTMLDivElement>(function ArrowCursor(_props, ref) {
  return (
    <div
      ref={ref}
      id="eclipse-arrow-cursor"
      data-testid="custom-arrow-cursor"
      data-arrow-visual="ready"
      aria-hidden="true"
      className="eclipse-cursor pointer-events-none fixed top-0 left-0 z-50"
      style={{
        opacity: 0,
        transformOrigin: '0px 0px',
        willChange: 'transform, opacity',
      }}
    >
      {/* Offset SVG box so logical tip pixel (0,0) aligns directly with pointer hotspot at any screen scale */}
      <svg
        viewBox="-24 -9 26 18"
        shapeRendering="crispEdges"
        className="eclipse-cursor-svg block overflow-visible"
        style={{
          position: 'absolute',
          width: '1.625rem',
          height: '1.125rem',
          left: '-1.5rem',
          top: '-0.5625rem',
          imageRendering: 'pixelated',
        }}
      >
        {/* Dark crisp outline around pixel-art arrowhead */}
        <rect x="-2" y="-1" width="3" height="2" fill="#090b10" />
        <rect x="-5" y="-2" width="4" height="4" fill="#090b10" />
        <rect x="-8" y="-3" width="4" height="6" fill="#090b10" />
        <rect x="-11" y="-5" width="4" height="10" fill="#090b10" />
        <rect x="-14" y="-6" width="4" height="12" fill="#090b10" />
        <rect x="-16" y="-5" width="3" height="10" fill="#090b10" />
        <rect x="-18" y="-2" width="3" height="4" fill="#090b10" />
        {/* Thin shaft tang */}
        <rect x="-22" y="-1" width="5" height="2" fill="#090b10" />

        {/* Aged gold main blade body */}
        <path
          className="cursor-blade"
          d="M-1,-1 H0 V1 H-1 V2 H-4 V3 H-7 V4 H-10 V5 H-13 V4 H-15 V2 H-13 V-2 H-15 V-4 H-13 V-5 H-10 V-4 H-7 V-3 H-4 V-2 H-1 Z"
        />

        {/* Upper bevel ivory/beige highlight edge */}
        <path
          className="cursor-highlight"
          d="M-1,-1 H0 V0 H-4 V-1 H-7 V-2 H-10 V-3 H-13 V-2 H-11 V-1 H-1 Z"
        />

        {/* Inner dark fuller groove & carved eclipse notch */}
        <rect x="-11" y="-1" width="4" height="2" fill="#231c12" />
        <rect x="-15" y="-1" width="2" height="2" className="cursor-gem" />

        {/* Delicate tail tang & ivory tip spark */}
        <rect x="-21" y="0" width="5" height="1" className="cursor-shaft" />
        <rect x="-1" y="0" width="2" height="1" className="cursor-tip" />
      </svg>
    </div>
  );
});
