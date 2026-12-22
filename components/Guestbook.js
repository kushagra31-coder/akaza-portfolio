"use client";

import { useEffect, useRef, useState } from "react";
import Reveal from "./Reveal";
import SectionHead from "./SectionHead";
import PortraitCard from "./PortraitCard";

// Doodle-wall guestbook. Stays hidden until NEXT_PUBLIC_FIREBASE_PROJECT_ID
// is set in Vercel, so the site never shows a dead section. Doodles are
// stored as stroke paths (small JSON), submitted as pending, and only
// appear on the wall after approval in Firebase.

const W = 600;
const H = 400;
const COLORS = [
  ["Yellow", "#ffd426"], ["Red", "#e62429"], ["Blue", "#4a78ff"],
  ["Paper", "#fbf4e6"], ["Pink", "#ff7ac6"], ["Mint", "#5ee8b5"],
  ["Purple", "#a78bfa"], ["Peach", "#ffb37a"], ["Sky", "#6fd3ff"],
  ["Lime", "#c6f16d"],
];
const hueColor = (x, y) => `hsl(${(x + y) % 360} 90% 68%)`;

function drawStroke(ctx, s) {
  if (!s || !s.points || !s.points.length) return;
  ctx.lineWidth = s.width;
  if (s.gradient && s.points.length > 1) {
    for (let i = 1; i < s.points.length; i++) {
      ctx.strokeStyle = hueColor(s.points[i][0], s.points[i][1]);
      ctx.beginPath();
      ctx.moveTo(s.points[i - 1][0], s.points[i - 1][1]);
      ctx.lineTo(s.points[i][0], s.points[i][1]);
      ctx.stroke();
    }
    return;
  }
  ctx.strokeStyle = s.color;
  ctx.beginPath();
  s.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  if (s.points.length === 1) ctx.lineTo(s.points[0][0] + 0.1, s.points[0][1] + 0.1);
  ctx.stroke();
}


// Aesthetic stamp shapes: click icon, click board. Free mode = draw.
const SHAPES = [
  ["POW burst", "M24 4l4 9 9-5-5 9 10 2-9 5 7 8-11-1 2 11-8-7-6 9-2-11-11 3 6-9-10-4 10-4-6-9 10 4z", (cx, cy, s) => {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const r = i % 2 ? s * 0.55 : s;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8]);
    }
    return [pts];
  }],
  ["Lightning", "M27 3L12 27h9l-4 18L34 19h-10z", (cx, cy, s) => [[
    [cx + s * 0.25, cy - s], [cx - s * 0.45, cy + s * 0.15],
    [cx - s * 0.02, cy + s * 0.15], [cx - s * 0.25, cy + s],
    [cx + s * 0.5, cy - s * 0.2], [cx + s * 0.05, cy - s * 0.2],
    [cx + s * 0.25, cy - s],
  ]]],
  ["Flower", "M24 24m-5 0a5 5 0 1010 0a5 5 0 10-10 0M24 8a6 8 0 016 8a6 8 0 01-12 0a6 8 0 016-8M40 24a8 6 0 01-8 6a8 6 0 010-12a8 6 0 018 6M24 40a6 8 0 01-6-8a6 8 0 0112 0a6 8 0 01-6 8M8 24a8 6 0 018-6a8 6 0 010 12a8 6 0 01-8-6", (cx, cy, s) => {
    const lines = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const px = cx + Math.cos(a) * s * 0.55, py = cy + Math.sin(a) * s * 0.55;
      const petal = [];
      for (let i = 0; i <= 20; i++) {
        const t = (i / 20) * Math.PI * 2;
        petal.push([px + Math.cos(t) * s * 0.42, py + Math.sin(t) * s * 0.42]);
      }
      lines.push(petal);
    }
    const c = [];
    for (let i = 0; i <= 20; i++) {
      const t = (i / 20) * Math.PI * 2;
      c.push([cx + Math.cos(t) * s * 0.22, cy + Math.sin(t) * s * 0.22]);
    }
    lines.push(c);
    return lines;
  }],
  ["Butterfly", "M24 14v20M24 20C14 8 4 12 7 20c2 6 10 6 17 2M24 20c10-12 20-8 17 0c-2 6-10 6-17 2M24 28c-8 2-14 10-8 13c5 2 8-6 8-13M24 28c8 2 14 10 8 13c-5 2-8-6-8-13", (cx, cy, s) => {
    const wing = (dir, up) => {
      const pts = [];
      for (let i = 0; i <= 24; i++) {
        const t = (i / 24) * Math.PI * 2;
        pts.push([cx + dir * (s * 0.5 + Math.cos(t) * s * 0.48), cy + (up ? -s * 0.35 : s * 0.4) + Math.sin(t) * s * (up ? 0.42 : 0.34)]);
      }
      return pts;
    };
    return [wing(-1, true), wing(1, true), wing(-1, false), wing(1, false),
      [[cx, cy - s * 0.7], [cx, cy + s * 0.8]],
      [[cx, cy - s * 0.7], [cx - s * 0.4, cy - s]], [[cx, cy - s * 0.7], [cx + s * 0.4, cy - s]]];
  }],
  ["Bow", "M24 24L8 14a6 6 0 000 20zM24 24l16-10a6 6 0 010 20zM24 24m-4 0a4 4 0 108 0a4 4 0 10-8 0", (cx, cy, s) => {
    const loop = (dir) => {
      const pts = [];
      for (let i = 0; i <= 24; i++) {
        const t = (i / 24) * Math.PI * 2;
        pts.push([cx + dir * (s * 0.52 + Math.cos(t) * s * 0.48), cy + Math.sin(t) * s * 0.45]);
      }
      return pts;
    };
    const knot = [];
    for (let i = 0; i <= 16; i++) {
      const t = (i / 16) * Math.PI * 2;
      knot.push([cx + Math.cos(t) * s * 0.2, cy + Math.sin(t) * s * 0.24]);
    }
    return [loop(-1), loop(1), knot,
      [[cx - s * 0.15, cy + s * 0.2], [cx - s * 0.45, cy + s]],
      [[cx + s * 0.15, cy + s * 0.2], [cx + s * 0.45, cy + s]]];
  }],
  ["Spider web", "M24 24L24 6M24 24l13-13M24 24h18M24 24l13 13M24 24v18M24 24L11 37M24 24H6M24 24L11 11M15 15a13 13 0 1018 18", (cx, cy, s) => {
    const lines = [];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      lines.push([[cx, cy], [cx + Math.cos(a) * s, cy + Math.sin(a) * s]]);
    }
    for (const f of [0.45, 0.8]) {
      const ring = [];
      for (let k = 0; k <= 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        ring.push([cx + Math.cos(a) * s * f, cy + Math.sin(a) * s * f]);
      }
      lines.push(ring);
    }
    return lines;
  }],
  ["Moon", "M34 32A16 16 0 1116 10a12.5 12.5 0 0018 22z", (cx, cy, s) => {
    const bez = (p0, p1, p2, n) => {
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        pts.push([
          (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
          (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1],
        ]);
      }
      return pts;
    };
    const top = [cx + s * 0.42, cy - s * 0.92];
    const bottom = [cx + s * 0.42, cy + s * 0.92];
    return [[
      ...bez(top, [cx - s * 1.25, cy], bottom, 28),
      ...bez(bottom, [cx - s * 0.28, cy], top, 28),
    ]];
  }],
  ["Cloud", "M13 37a7 7 0 01-1-14a11 11 0 0121-4a8 8 0 011 18z", (cx, cy, s) => {
    const arc = (x, y, r, a0, a1) => {
      const p = [];
      for (let i = 0; i <= 16; i++) {
        const a = a0 + (i / 16) * (a1 - a0);
        p.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
      }
      return p;
    };
    return [[
      ...arc(cx - s * 0.62, cy + s * 0.28, s * 0.38, Math.PI * 0.5, Math.PI * 1.45),
      ...arc(cx - s * 0.18, cy - s * 0.12, s * 0.52, Math.PI * 1.05, Math.PI * 1.95),
      ...arc(cx + s * 0.48, cy + s * 0.05, s * 0.44, Math.PI * 1.35, Math.PI * 2.45),
      [cx + s * 0.75, cy + s * 0.62], [cx - s * 0.62, cy + s * 0.62],
    ]];
  }],
  ["Mushroom", "M6 26a18 14 0 0136 0zM17 26l2 14a5 4 0 0010 0l2-14M16 17h.01M28 13h.01M34 20h.01", (cx, cy, s) => {
    const cap = [];
    for (let i = 0; i <= 28; i++) {
      const a = Math.PI + (i / 28) * Math.PI;
      cap.push([cx + Math.cos(a) * s, cy + s * 0.1 + Math.sin(a) * s * 0.78]);
    }
    cap.push([cx - s, cy + s * 0.1]);
    const stem = [[cx - s * 0.34, cy + s * 0.1], [cx - s * 0.26, cy + s * 0.85],
      [cx + s * 0.26, cy + s * 0.85], [cx + s * 0.34, cy + s * 0.1]];
    const dot = (x, y, r) => {
      const p = [];
      for (let i = 0; i <= 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        p.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
      }
      return p;
    };
    return [cap, stem, dot(cx - s * 0.45, cy - s * 0.3, s * 0.14),
      dot(cx + s * 0.15, cy - s * 0.48, s * 0.17), dot(cx + s * 0.58, cy - s * 0.18, s * 0.12)];
  }],
  ["Cat", "M12 18L9 7l11 6a16 14 0 018 0l11-6-3 11a15 13 0 11-24 0zM18 27h.01M30 27h.01M21 33c1 1.4 5 1.4 6 0", (cx, cy, s) => {
    const face = [];
    for (let i = 0; i <= 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      face.push([cx + Math.cos(a) * s * 0.85, cy + s * 0.12 + Math.sin(a) * s * 0.72]);
    }
    return [face,
      [[cx - s * 0.72, cy - s * 0.42], [cx - s * 0.85, cy - s], [cx - s * 0.25, cy - s * 0.62]],
      [[cx + s * 0.72, cy - s * 0.42], [cx + s * 0.85, cy - s], [cx + s * 0.25, cy - s * 0.62]],
      [[cx - s * 0.38, cy + s * 0.05], [cx - s * 0.3, cy + s * 0.05]],
      [[cx + s * 0.3, cy + s * 0.05], [cx + s * 0.38, cy + s * 0.05]],
      [[cx - s * 0.14, cy + s * 0.38], [cx, cy + s * 0.48], [cx + s * 0.14, cy + s * 0.38]],
      [[cx - s * 0.95, cy + s * 0.3], [cx - s * 0.55, cy + s * 0.36]],
      [[cx + s * 0.55, cy + s * 0.36], [cx + s * 0.95, cy + s * 0.3]]];
  }],
];

export default function Guestbook() {
  const configured = Boolean(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID);
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const currentRef = useRef(null);
  const [strokes, setStrokes] = useState([]);
  const [color, setColor] = useState("#ffd426");
  const [stamp, setStamp] = useState(null);
  const [stampSize, setStampSize] = useState(46);
  const hoverRef = useRef(null);
  const [name, setName] = useState("");
  const [status, setStatus] = useState("");
  const [wall, setWall] = useState([]);
  const [sending, setSending] = useState(false);
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!configured) return;
    fetch("/api/guestbook")
      .then((r) => r.json())
      .then((d) => setWall(d.doodles || []))
      .catch(() => {});
  }, [configured]);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const s of strokes) drawStroke(ctx, s);
    if (currentRef.current) drawStroke(ctx, currentRef.current);
    if (stamp !== null && hoverRef.current) {
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = "rgba(251,244,230,0.85)";
      ctx.lineWidth = 2;
      for (const pts of SHAPES[stamp][2](hoverRef.current[0], hoverRef.current[1], stampSize)) {
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
      }
      ctx.restore();
    }
  });

  if (!configured) return null;

  const pos = (e) => {
    const r = canvasRef.current.getBoundingClientRect();
    return [
      Math.max(0, Math.min(W, Math.round(((e.clientX - r.left) / r.width) * W))),
      Math.max(0, Math.min(H, Math.round(((e.clientY - r.top) / r.height) * H))),
    ];
  };

  const start = (e) => {
    e.preventDefault();
    if (stamp !== null) {
      const [cx, cy] = pos(e);
      const lines = SHAPES[stamp][2](cx, cy, stampSize).map((pts, li) => ({
        color: color === "gradient" ? hueColor(cx + li * 40, cy) : color,
        width: 5,
        points: pts.map(([x, y]) => [
          Math.max(0, Math.min(W, Math.round(x))),
          Math.max(0, Math.min(H, Math.round(y))),
        ]),
      }));
      setStrokes((s) => [...s, ...lines]);
      return;
    }
    try {
      canvasRef.current.setPointerCapture(e.pointerId);
    } catch {}
    drawingRef.current = true;
    currentRef.current = { color: color === "gradient" ? "#ffd426" : color, gradient: color === "gradient", width: 5, points: [pos(e)] };
    setTick((t) => t + 1);
  };

  const move = (e) => {
    if (stamp !== null) {
      hoverRef.current = pos(e);
      setTick((t) => t + 1);
      return;
    }
    if (!drawingRef.current || !currentRef.current) return;
    const p = pos(e);
    const pts = currentRef.current.points;
    const last = pts[pts.length - 1];
    if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 3) return;
    pts.push(p);
    setTick((t) => t + 1);
  };

  const end = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const finished = currentRef.current;
    currentRef.current = null;
    if (finished) setStrokes((s) => [...s, finished]);
  };

  const submit = async () => {
    if (!strokes.length) {
      setStatus("Draw something first.");
      return;
    }
    setSending(true);
    setStatus("");
    try {
      const r = await fetch("/api/guestbook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim().slice(0, 40),
          strokes: strokes.flatMap((s) =>
            s.gradient && s.points.length > 1
              ? s.points.slice(1).map((p, i) => ({
                  color: hueColor(p[0], p[1]),
                  width: s.width,
                  points: [s.points[i], p],
                }))
              : [{ color: s.color, width: s.width, points: s.points }]
          ),
        }),
      });
      if (r.status === 429) {
        setStatus("Slow down — max 5 doodles an hour from one visitor.");
      } else if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        setStatus(
          d.error === "Doodle too big"
            ? "That doodle is too dense — clear a bit and pin again."
            : d.error === "Bad doodle"
              ? "That doodle went outside the board — clear and redraw inside."
              : "Could not send — try again in a bit."
        );
      } else {
        setStrokes([]);
        setStatus("Sent! It joins the wall after Akaza approves it.");
      }
    } catch {
      setStatus("Could not send — try again in a bit.");
    }
    setSending(false);
  };

  return (
    <section id="guestbook" className="sec">
      <div className="wrap">
        <SectionHead
          kicker="LEAVE YOUR MARK"
          title="DOODLE WALL"
          sub="Draw something. Approved doodles join the wall."
        />
        <div className="guestbook-row">
        <Reveal className="panel guestbook">
          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            className="guestbook-canvas"
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
            onPointerLeave={() => { hoverRef.current = null; setTick((t) => t + 1); }}
            aria-label="Draw your doodle here"
          />
          <div className="guestbook-shapes" role="group" aria-label="Stamp shapes">
            <button type="button" className={`shape-icon ${stamp === null ? "on" : ""}`}
              onClick={() => setStamp(null)} aria-pressed={stamp === null} title="Free draw" aria-label="Free draw">
              <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 40c8-2 20-16 26-28l6 6C28 30 16 40 8 40zM32 8l8 8" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" /></svg>
            </button>
            {SHAPES.map(([label, icon], i) => (
              <button key={label} type="button" className={`shape-icon ${stamp === i ? "on" : ""}`}
                onClick={() => setStamp(stamp === i ? null : i)} aria-pressed={stamp === i} title={label} aria-label={`Stamp ${label}`}>
                <svg viewBox="0 0 48 48" aria-hidden="true"><path d={icon} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" /></svg>
              </button>
            ))}
            {stamp !== null ? (
              <label className="stamp-size">
                Size
                <input type="range" min="22" max="95" value={stampSize}
                  onChange={(e) => setStampSize(Number(e.target.value))} aria-label="Stamp size" />
              </label>
            ) : null}
          </div>
          <div className="guestbook-tools">
            {COLORS.map(([label, value]) => (
              <button
                key={value}
                type="button"
                className={`guestbook-swatch ${color === value ? "on" : ""}`}
                style={{ background: value }}
                onClick={() => setColor(value)}
                aria-label={`Draw in ${label}`}
              />
            ))}
            <button type="button" className={`guestbook-swatch gradient-swatch ${color === "gradient" ? "on" : ""}`}
              onClick={() => setColor("gradient")} aria-label="Draw in rainbow gradient" title="Rainbow gradient" />
            <button type="button" className="btn sm" onClick={() => setStrokes((s) => s.slice(0, -1))}>
              Undo
            </button>
            <button type="button" className="btn sm" onClick={() => setStrokes([])}>
              Clear
            </button>
            <input
              className="guestbook-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name (optional)"
              maxLength={40}
            />
            <button type="button" className="btn yellow sm" onClick={submit} disabled={sending}>
              {sending ? "Sending..." : "Pin it to the wall"}
            </button>
          </div>
          {status ? <p className="guestbook-status">{status}</p> : null}
        </Reveal>
        <PortraitCard />
        </div>

        <div className="guestbook-wall" aria-label="Approved doodles wall">
            {!wall.length ? (
              <>
                <figure className="panel guestbook-cell guestbook-empty"><span>Your doodle could hang here</span></figure>
                <figure className="panel guestbook-cell guestbook-empty"><span>Draw, pin, get approved</span></figure>
                <figure className="panel guestbook-cell guestbook-empty"><span>Doodles stay up for 3 hours</span></figure>
              </>
            ) : null}
            {wall.map((d, i) => (
              <figure key={i} className="panel guestbook-cell">
                <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Doodle by ${d.name || "a visitor"}`}>
                  {(d.strokes || []).map((s, j) => (
                    <polyline
                      key={j}
                      points={(s.points || []).map((p) => p.join(",")).join(" ")}
                      fill="none"
                      stroke={s.color}
                      strokeWidth={s.width}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ))}
                </svg>
                <figcaption>{d.name || "anonymous"}</figcaption>
              </figure>
            ))}
        </div>
      </div>
    </section>
  );
}
