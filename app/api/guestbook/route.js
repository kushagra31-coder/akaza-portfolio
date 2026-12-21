// Guestbook API: approved doodles out, pending doodles in.
// Storage is Supabase (free tier) via its REST API with the anon key;
// row-level security only allows inserting pending rows and reading
// approved rows, so the public key cannot approve or delete anything.

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const ALLOWED_COLORS = new Set(["#ffd426", "#e62429", "#4a78ff", "#fbf4e6"]);
const hits = new Map();

function headers() {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    "Content-Type": "application/json",
  };
}

export async function GET() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return Response.json({ doodles: [] });
  }
  try {
    const r = await fetch(
      `${SUPABASE_URL}/rest/v1/guestbook?select=name,strokes,created_at&approved=eq.true&order=created_at.desc&limit=60`,
      { headers: headers(), cache: "no-store" }
    );
    if (!r.ok) return Response.json({ doodles: [] });
    const doodles = await r.json();
    return Response.json({ doodles: Array.isArray(doodles) ? doodles : [] });
  } catch {
    return Response.json({ doodles: [] });
  }
}

export async function POST(req) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return Response.json({ error: "Guestbook not configured" }, { status: 503 });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60 * 60 * 1000);
  if (recent.length >= 5) {
    return Response.json({ error: "Too many doodles, slow down" }, { status: 429 });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Bad request" }, { status: 400 });
  }

  const name = String(body.name || "").replace(/[<>]/g, "").trim().slice(0, 40);
  const strokes = body.strokes;
  if (!Array.isArray(strokes) || strokes.length < 1 || strokes.length > 200) {
    return Response.json({ error: "Bad doodle" }, { status: 400 });
  }
  let totalPoints = 0;
  for (const s of strokes) {
    if (!ALLOWED_COLORS.has(s.color) || !Array.isArray(s.points)) {
      return Response.json({ error: "Bad doodle" }, { status: 400 });
    }
    if (typeof s.width !== "number" || s.width < 1 || s.width > 20) {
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
      if (typeof x !== "number" || typeof y !== "number" || x < 0 || x > 600 || y < 0 || y > 400) {
        return Response.json({ error: "Bad doodle" }, { status: 400 });
      }
    }
  }

  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/guestbook`, {
      method: "POST",
      headers: { ...headers(), Prefer: "return=minimal" },
      body: JSON.stringify({ name, strokes, approved: false }),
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
