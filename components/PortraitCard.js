"use client";

import { profile } from "@/lib/data";
import { portraitVideo } from "@/lib/portraitVideo";

// Static ghost figure beside the doodle wall, Pinterest-style organic
// shapes around it. No tilt; hover makes it blurrier and whitish.
export default function PortraitCard() {
  if (!profile.portrait) return null;
  return (
    <aside className="ghost-side" aria-label="Akaza ghost portrait">
      <svg className="ghost-shapes" viewBox="0 0 320 320" aria-hidden="true">
        <path d="M160 18c52-8 104 22 128 66 22 41 12 92-14 132-27 42-72 84-122 86-48 2-96-34-116-80C17 178 26 112 58 72 84 40 118 23 160 18z" fill="none" stroke="#e62429" strokeWidth="3" strokeDasharray="2 10" strokeLinecap="round" opacity="0.8" />
        <path d="M272 44l7 20 20 7-20 7-7 20-7-20-20-7 20-7z" fill="#ffd426" />
        <path d="M42 238l5 14 14 5-14 5-5 14-5-14-14-5 14-5z" fill="#4a78ff" />
        <circle cx="282" cy="252" r="5" fill="#ffd426" />
        <circle cx="34" cy="66" r="4" fill="#e62429" />
        <path d="M250 286c14-12 30-12 44 0" fill="none" stroke="#4a78ff" strokeWidth="3" strokeLinecap="round" />
        <path d="M24 150c10 8 10 22 0 30" fill="none" stroke="#ffd426" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <video src={portraitVideo} poster={profile.portrait} autoPlay muted loop playsInline aria-label={`${profile.name} rotating portrait`} />
      <span className="ghost-caption">AKAZA, ROTATING</span>
    </aside>
  );
}
