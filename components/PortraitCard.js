"use client";

import { profile } from "@/lib/data";
import { portraitVideo } from "@/lib/portraitVideo";

// Frameless ghost beside the doodle wall. Static; hover brightens him.
export default function PortraitCard() {
  if (!profile.portrait) return null;
  return (
    <aside className="ghost-side" aria-label="Akaza ghost portrait">
      <video src={portraitVideo} poster={profile.portrait} autoPlay muted loop playsInline aria-label={`${profile.name} rotating portrait`} />
      <span className="ghost-caption">AKAZA, ROTATING</span>
    </aside>
  );
}
