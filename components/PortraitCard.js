"use client";

import { useRef } from "react";
import { profile } from "@/lib/data";

// Interactive 3D tilt portrait card. Hidden until profile.portrait is set
// in lib/data.js. Tilts toward the pointer with a moving glare and
// parallax layers; respects prefers-reduced-motion.

export default function PortraitCard() {
  const ref = useRef(null);
  if (!profile.portrait) return null;

  const onMove = (e) => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    el.style.setProperty("--ry", `${(px - 0.5) * 18}deg`);
    el.style.setProperty("--rx", `${(0.5 - py) * 18}deg`);
    el.style.setProperty("--gx", `${px * 100}%`);
    el.style.setProperty("--gy", `${py * 100}%`);
  };

  const onLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
  };

  return (
    <div className="portrait-scene">
      <div
        ref={ref}
        className="portrait-card"
        onPointerMove={onMove}
        onPointerLeave={onLeave}
      >
        <img src={profile.portrait} alt={`${profile.name} portrait`} />
        <span className="portrait-glare" aria-hidden="true" />
        <span className="portrait-name" aria-hidden="true">
          AKAZA
        </span>
      </div>
    </div>
  );
}
