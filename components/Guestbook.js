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
  ["Yellow", "#ffd426"],
  ["Red", "#e62429"],
  ["Blue", "#4a78ff"],
  ["Paper", "#fbf4e6"],
];

function drawStroke(ctx, s) {
  if (!s || !s.points || !s.points.length) return;
  ctx.strokeStyle = s.color;
  ctx.lineWidth = s.width;
  ctx.beginPath();
  s.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  if (s.points.length === 1) ctx.lineTo(s.points[0][0] + 0.1, s.points[0][1] + 0.1);
  ctx.stroke();
}

export default function Guestbook() {
  const configured = Boolean(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID);
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const currentRef = useRef(null);
  const [strokes, setStrokes] = useState([]);
  const [color, setColor] = useState("#ffd426");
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
    try {
      canvasRef.current.setPointerCapture(e.pointerId);
    } catch {}
    drawingRef.current = true;
    currentRef.current = { color, width: 5, points: [pos(e)] };
    setTick((t) => t + 1);
  };

  const move = (e) => {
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
        body: JSON.stringify({ name: name.trim().slice(0, 40), strokes }),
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
            aria-label="Draw your doodle here"
          />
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
