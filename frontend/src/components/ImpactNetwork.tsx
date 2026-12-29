import { useEffect, useRef } from "react";

const CX = 200;
const CY = 200;
const ORBIT_R = 128;
// Ellipse Y ratio — gives the tilted-orbital-plane 3D illusion
const TILT = 0.65;

const CONSUMERS = [
  { id: 0, color: "#3b82f6", alert: false },
  { id: 1, color: "#06b6d4", alert: false },
  { id: 2, color: "#f59e0b", alert: true  }, // payments — affected
  { id: 3, color: "#3b82f6", alert: false },
  { id: 4, color: "#06b6d4", alert: false },
  { id: 5, color: "#8b5cf6", alert: false },
];

const N = CONSUMERS.length;

// Staggered pulse offsets (0–1) so pulses don't all start at centre simultaneously
const PULSE_OFFSETS = [0, 0.33, 0.66, 0.16, 0.5, 0.83];
// Pulse travel speed: fraction of the line traversed per ms
const PULSE_SPEED = 0.00035;

function nodeAngle(i: number, offset: number): number {
  return (i / N) * Math.PI * 2 + offset;
}

function nodePos(i: number, offset: number) {
  const a = nodeAngle(i, offset);
  const sinA = Math.sin(a);
  return {
    x: CX + ORBIT_R * Math.cos(a),
    y: CY + ORBIT_R * sinA * TILT,
    // depth: -1 (back) → +1 (front), used for size/opacity scaling
    depth: sinA,
  };
}

// Map depth (-1..1) to a scale factor for node radius and opacity
function depthScale(depth: number) {
  return 0.72 + 0.28 * ((depth + 1) / 2); // 0.72 at back, 1.0 at front
}

export default function ImpactNetwork() {
  const orbitRef   = useRef<SVGGElement>(null);
  const rafRef     = useRef<number>(0);
  const angleRef   = useRef<number>(0);
  // Per-node pulse progress (0–1 along the line from centre to node)
  const pulseRef   = useRef<number[]>(PULSE_OFFSETS.slice());

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    let last = -1; // -1 sentinel to skip first-frame dt spike

    function tick(ts: number) {
      const dt = last < 0 ? 0 : ts - last;
      last = ts;

      angleRef.current += dt * 0.000075; // ~one full orbit every 84 s

      // Advance pulse positions
      const pulses = pulseRef.current;
      for (let i = 0; i < N; i++) {
        pulses[i] = (pulses[i] + dt * PULSE_SPEED) % 1;
      }

      const g = orbitRef.current;
      if (g) {
        const nodes      = g.querySelectorAll<SVGCircleElement>("[data-node]");
        const rings      = g.querySelectorAll<SVGCircleElement>("[data-ring]");
        const lines      = g.querySelectorAll<SVGLineElement>("[data-line]");
        const pulseDots  = g.querySelectorAll<SVGCircleElement>("[data-pulse]");
        const gradStarts = g.querySelectorAll<SVGStopElement>("[data-grad-start]");
        const gradEnds   = g.querySelectorAll<SVGStopElement>("[data-grad-end]");

        for (let i = 0; i < N; i++) {
          const { x, y, depth } = nodePos(i, angleRef.current);
          const s = depthScale(depth);
          const baseR = CONSUMERS[i].alert ? 10 : 8;

          nodes[i]?.setAttribute("cx", String(x));
          nodes[i]?.setAttribute("cy", String(y));
          nodes[i]?.setAttribute("r",  String(baseR * s));
          nodes[i]?.setAttribute("opacity", String(0.75 + 0.25 * ((depth + 1) / 2)));

          rings[i]?.setAttribute("cx", String(x));
          rings[i]?.setAttribute("cy", String(y));
          rings[i]?.setAttribute("r",  String((baseR + 7) * s));

          lines[i]?.setAttribute("x2", String(x));
          lines[i]?.setAttribute("y2", String(y));

          // Gradient stop positions: start at centre, end at node
          // SVG linearGradient with gradientUnits="userSpaceOnUse" uses x1/y1/x2/y2
          const lg = g.querySelector<SVGLinearGradientElement>(`[data-lg="${i}"]`);
          if (lg) {
            lg.setAttribute("x1", String(CX));
            lg.setAttribute("y1", String(CY));
            lg.setAttribute("x2", String(x));
            lg.setAttribute("y2", String(y));
          }
          // Unused querySelectorAll refs — suppress lint
          void gradStarts;
          void gradEnds;

          // Pulse dot: lerp between centre and node
          const t = pulses[i];
          const px = CX + (x - CX) * t;
          const py = CY + (y - CY) * t;
          // Fade in/out at ends
          const alpha = t < 0.12 ? t / 0.12 : t > 0.88 ? (1 - t) / 0.12 : 1;
          pulseDots[i]?.setAttribute("cx", String(px));
          pulseDots[i]?.setAttribute("cy", String(py));
          pulseDots[i]?.setAttribute("opacity", String(alpha * 0.9));
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    }

    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  const initial = CONSUMERS.map((_, i) => nodePos(i, 0));

  return (
    <div
      aria-hidden="true"
      style={{
        width: "100%",
        maxWidth: "400px",
        aspectRatio: "1",
        position: "relative",
        flexShrink: 0,
      }}
    >
      {/* Soft radial backdrop glow */}
      <div style={{
        position: "absolute",
        inset: "5%",
        borderRadius: "50%",
        background: "radial-gradient(ellipse at 45% 45%, rgba(6,182,212,0.09) 0%, rgba(37,99,235,0.06) 45%, transparent 72%)",
        pointerEvents: "none",
      }} />

      <svg viewBox="0 0 400 400" width="100%" height="100%" style={{ overflow: "visible" }}>
        <defs>
          {/* Central node glow */}
          <filter id="in-glow-central" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="7" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          {/* Consumer node glow */}
          <filter id="in-glow-node" x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="4" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          {/* Alert node glow — static, CSS animates opacity only */}
          <filter id="in-glow-alert" x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="6" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          {/* Pulse dot glow */}
          <filter id="in-glow-pulse" x="-300%" y="-300%" width="700%" height="700%">
            <feGaussianBlur stdDeviation="3" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          {/* Central sphere gradient */}
          <radialGradient id="in-grad-central" cx="32%" cy="32%" r="68%">
            <stop offset="0%"   stopColor="#22d3ee" stopOpacity="1"   />
            <stop offset="55%"  stopColor="#2563eb" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0.75"/>
          </radialGradient>
          {/* Alert node gradient */}
          <radialGradient id="in-grad-alert" cx="32%" cy="32%" r="68%">
            <stop offset="0%"   stopColor="#fde68a" stopOpacity="1"  />
            <stop offset="100%" stopColor="#ef4444" stopOpacity="0.85"/>
          </radialGradient>
          {/* Per-connection gradient strokes — RAF updates x1/y1/x2/y2 */}
          {CONSUMERS.map((c, i) => (
            <linearGradient
              key={i}
              data-lg={i}
              id={`in-lg-${i}`}
              gradientUnits="userSpaceOnUse"
              x1={CX} y1={CY}
              x2={initial[i].x} y2={initial[i].y}
            >
              <stop offset="0%"   stopColor={c.alert ? "#f59e0b" : c.color} stopOpacity="0.55" />
              <stop offset="100%" stopColor={c.alert ? "#f59e0b" : c.color} stopOpacity="0.08" />
            </linearGradient>
          ))}
        </defs>

        {/* Orbital plane ellipse */}
        <ellipse
          cx={CX} cy={CY}
          rx={ORBIT_R} ry={ORBIT_R * TILT}
          fill="none"
          stroke="rgba(37,99,235,0.08)"
          strokeWidth="1"
          strokeDasharray="3 9"
        />

        <g ref={orbitRef}>
          {/* Gradient connection lines */}
          {CONSUMERS.map((_, i) => (
            <line
              key={`line-${i}`}
              data-line={i}
              x1={CX} y1={CY}
              x2={initial[i].x} y2={initial[i].y}
              stroke={`url(#in-lg-${i})`}
              strokeWidth="1.2"
            />
          ))}

          {/* Pulse dots — RAF drives cx/cy/opacity directly */}
          {CONSUMERS.map((c, i) => (
            <circle
              key={`pulse-${i}`}
              data-pulse={i}
              cx={initial[i].x} cy={initial[i].y}
              r="2.8"
              fill={c.alert ? "#fbbf24" : c.color}
              filter="url(#in-glow-pulse)"
              opacity="0"
            />
          ))}

          {/* Consumer outer rings */}
          {CONSUMERS.map((c, i) => {
            const s = depthScale(initial[i].depth);
            const baseR = c.alert ? 10 : 8;
            return (
              <circle
                key={`ring-${i}`}
                data-ring={i}
                cx={initial[i].x} cy={initial[i].y}
                r={(baseR + 7) * s}
                fill="none"
                stroke={c.alert ? "rgba(245,158,11,0.2)" : `${c.color}28`}
                strokeWidth="1"
              />
            );
          })}

          {/* Consumer nodes */}
          {CONSUMERS.map((c, i) => {
            const s = depthScale(initial[i].depth);
            const baseR = c.alert ? 10 : 8;
            return (
              <circle
                key={`node-${i}`}
                data-node={i}
                cx={initial[i].x} cy={initial[i].y}
                r={baseR * s}
                fill={c.alert ? "url(#in-grad-alert)" : c.color}
                filter={c.alert ? "url(#in-glow-alert)" : "url(#in-glow-node)"}
                className={c.alert ? "network-alert" : "network-idle"}
                style={{ animationDelay: `${i * 0.55}s` }}
              />
            );
          })}
        </g>

        {/* Central API node — fixed at centre, above orbit group */}
        <circle cx={CX} cy={CY} r="38" fill="none" stroke="rgba(6,182,212,0.1)"  strokeWidth="1" />
        <circle cx={CX} cy={CY} r="30" fill="none" stroke="rgba(6,182,212,0.14)" strokeWidth="1" />
        <circle
          cx={CX} cy={CY} r="22"
          fill="url(#in-grad-central)"
          filter="url(#in-glow-central)"
          className="network-central"
        />
        {/* Primary specular highlight */}
        <circle cx={CX - 7} cy={CY - 7} r="6"   fill="rgba(255,255,255,0.22)" />
        {/* Secondary micro-highlight */}
        <circle cx={CX + 8} cy={CY + 6} r="2.5" fill="rgba(255,255,255,0.08)" />
      </svg>
    </div>
  );
}
