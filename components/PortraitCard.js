"use client";

import { useRef } from "react";
import { profile } from "@/lib/data";
import { portraitVideo } from "@/lib/portraitVideo";

// Ghost figure inside an organic blob shape beside the doodle wall.
// Static. Only the cursor hitbox area turns blurrier/whiter on hover.
export default function PortraitCard() {
  const ref = useRef(null);
  if (!profile.portrait) return null;
  const onMove = (e) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--hx", `${e.clientX - r.left}px`);
    el.style.setProperty("--hy", `${e.clientY - r.top}px`);
  };
  return (
    <aside className="ghost-side" aria-label="Akaza ghost portrait" ref={ref} onPointerMove={onMove}>
      <div className="ghost-blob">
        <video src={portraitVideo} poster={profile.portrait} autoPlay muted loop playsInline aria-label={`${profile.name} rotating portrait`} />
        <span className="ghost-hitbox" aria-hidden="true" />
      </div>
      <span className="ghost-caption">AKAZA, ROTATING</span>
    </aside>
  );
}
