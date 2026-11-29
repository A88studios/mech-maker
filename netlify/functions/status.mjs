// Checks a Replicate job and returns the finished GLB link when it's ready.

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

// Different models name their output differently; find the .glb link.
function findGlb(output) {
  if (!output) return null;
  if (typeof output === "string") return output.includes(".glb") ? output : null;
  if (Array.isArray(output)) {
    for (const o of output) {
      const hit = findGlb(o);
      if (hit) return hit;
    }
    return null;
  }
  if (typeof output === "object") {
    for (const key of ["mesh", "model_file", "glb", "model"]) {
      if (typeof output[key] === "string") return output[key];
    }
    for (const v of Object.values(output)) {
      const hit = findGlb(v);
      if (hit) return hit;
    }
  }
  return null;
}

export default async (req) => {
  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) return json(500, { error: "REPLICATE_API_TOKEN is not set in Netlify." });

  const id = new URL(req.url).searchParams.get("id");
  if (!id || !/^[a-z0-9]+$/i.test(id)) return json(400, { error: "Missing job id" });

  const res = await fetch(`https://api.replicate.com/v1/predictions/${id}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const pred = await res.json();
  if (!res.ok) return json(res.status, { error: pred?.detail || "Couldn't check the job" });

  // First link in the output, whatever it is (used for the cleaned-up photo).
  const firstUrl = (o) =>
    typeof o === "string" ? o
    : Array.isArray(o) ? o.map(firstUrl).find(Boolean) || null
    : o && typeof o === "object" ? Object.values(o).map(firstUrl).find(Boolean) || null
    : null;

  return json(200, {
    status: pred.status, // starting | processing | succeeded | failed | canceled
    glb: pred.status === "succeeded" ? findGlb(pred.output) : null,
    file: pred.status === "succeeded" ? firstUrl(pred.output) : null,
    error: pred.error || null,
    seconds: pred.metrics?.predict_time ?? null,
  });
};

export const config = { path: "/api/status" };
