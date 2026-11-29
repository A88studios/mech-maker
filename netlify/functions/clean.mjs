// Removes the background from a photo before it's turned into 3D.
// Starts a job on Replicate; the browser polls /api/status for the result.

const REMOVERS = ["851-labs/background-remover", "lucataco/remove-bg"];

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

export default async (req) => {
  if (req.method !== "POST") return json(405, { error: "Use POST" });

  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) return json(500, { error: "REPLICATE_API_TOKEN is not set in Netlify." });

  let body;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "Bad request" });
  }
  if (process.env.APP_PASSWORD && body.password !== process.env.APP_PASSWORD) {
    return json(401, { error: "Wrong password" });
  }
  const image = body.image;
  if (typeof image !== "string" || !image.startsWith("data:image/")) {
    return json(400, { error: "No image received" });
  }

  const headers = { authorization: `Bearer ${token}`, "content-type": "application/json" };

  // Try the main remover, fall back to the second if it's unavailable.
  let lastError = "Background remover unavailable";
  for (const model of REMOVERS) {
    const modelRes = await fetch(`https://api.replicate.com/v1/models/${model}`, { headers });
    if (!modelRes.ok) continue;
    const info = await modelRes.json();
    const version = info?.latest_version?.id;
    if (!version) continue;

    const props = info.latest_version?.openapi_schema?.components?.schemas?.Input?.properties || {};
    const input = { image };
    if (props.format) input.format = "png";
    if (props.background_type) input.background_type = "rgba";

    const predRes = await fetch("https://api.replicate.com/v1/predictions", {
      method: "POST",
      headers,
      body: JSON.stringify({ version, input }),
    });
    const pred = await predRes.json();
    if (predRes.ok) return json(200, { id: pred.id, status: pred.status });
    lastError = pred?.detail || lastError;
  }
  return json(502, { error: lastError });
};

export const config = { path: "/api/clean" };
