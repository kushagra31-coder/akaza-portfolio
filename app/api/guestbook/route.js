// Guestbook API: approved doodles out, pending doodles in.
// Storage is Firebase Firestore (Spark free plan) via its REST API, so no
// SDK dependency is needed. Firestore security rules only allow creating
// pending documents and reading approved ones, so the public API key
// cannot approve, edit, or delete anything.

const PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
const API_KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
const COLOR_OK = /^#[0-9a-f]{6}$/i; const HSL_OK = /^hsl\(\d{1,3} 90% 68%\)$/;
const hits = new Map();

function baseUrl() {
  return `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;
}

export async function GET() {
  if (!PROJECT_ID || !API_KEY) {
    return Response.json({ doodles: [] });
  }
  try {
    const r = await fetch(`${baseUrl()}:runQuery?key=${API_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: "guestbook" }],
          where: {
            fieldFilter: {
              field: { fieldPath: "approved" },
              op: "EQUAL",
              value: { booleanValue: true },
            },
          },
          limit: 60,
        },
      }),
    });
    if (!r.ok) return Response.json({ doodles: [] });
    const rows = await r.json();
    const doodles = (Array.isArray(rows) ? rows : [])
      .filter((row) => row.document)
      .map((row) => {
        const f = row.document.fields || {};
        let strokes = [];
        try {
          strokes = JSON.parse(f.strokes?.stringValue || "[]");
        } catch {}
        return {
          name: f.name?.stringValue || "",
          strokes,
          created_at: f.createdAt?.timestampValue || "",
        };
      })
      .filter((d) => Date.now() - Date.parse(d.created_at || 0) < 3 * 60 * 60 * 1000)
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
    return Response.json({ doodles });
  } catch {
    return Response.json({ doodles: [] });
  }
}

export async function POST(req) {
  if (!PROJECT_ID || !API_KEY) {
    return Response.json({ error: "Guestbook not configured" }, { status: 503 });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60 * 60 * 1000);
  if (recent.length >= 5) {
    return Response.json({ error: "Too many doodles, slow down" }, { status: 429 });
  }

  const raw = await req.text().catch(() => "");
  if (raw.length > 150000) {
    return Response.json({ error: "Doodle too big" }, { status: 413 });
  }
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Bad request" }, { status: 400 });
  }

  const name = String(body.name || "").replace(/[<>]/g, "").trim().slice(0, 40);
  const strokes = body.strokes;
  if (!Array.isArray(strokes) || strokes.length < 1 || strokes.length > 900) {
    return Response.json({ error: "Bad doodle" }, { status: 400 });
  }
  let totalPoints = 0;
  for (const s of strokes) {
    if (!(COLOR_OK.test(s.color || "") || HSL_OK.test(s.color || "")) || !Array.isArray(s.points)) {
      return Response.json({ error: "Bad doodle" }, { status: 400 });
    }
    if (typeof s.width !== "number" || !Number.isFinite(s.width) || s.width < 1 || s.width > 20) {
      return Response.json({ error: "Bad doodle" }, { status: 400 });
    }
    totalPoints += s.points.length;
    if (totalPoints > 5000) {
      return Response.json({ error: "Doodle too big" }, { status: 400 });
    }
    for (const p of s.points) {
      if (!Array.isArray(p) || p.length !== 2) {
        return Response.json({ error: "Bad doodle" }, { status: 400 });
      }
      const [x, y] = p;
      if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 600 || y < 0 || y > 400) {
        return Response.json({ error: "Bad doodle" }, { status: 400 });
      }
    }
  }

  try {
    const r = await fetch(`${baseUrl()}/guestbook?key=${API_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fields: {
          name: { stringValue: name },
          strokes: { stringValue: JSON.stringify(strokes) },
          approved: { booleanValue: false },
          createdAt: { timestampValue: new Date().toISOString() },
        },
      }),
    });
    if (!r.ok) {
      return Response.json({ error: "Could not save" }, { status: 502 });
    }
  } catch {
    return Response.json({ error: "Could not save" }, { status: 502 });
  }

  recent.push(now);
  hits.set(ip, recent);
  return Response.json({ ok: true });
}
