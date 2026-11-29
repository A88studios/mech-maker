// Starts a 3D generation job on Replicate and returns its id.
// The browser then polls /api/status until the model is ready.
//
// Netlify environment variables needed:
//   REPLICATE_API_TOKEN  - your Replicate API token
//   APP_PASSWORD         - a password so only you can spend your credits

const ENGINES = {
  hunyuan: {
    model: "ndreca/hunyuan3d-2.1",
    input: (image, quality) => ({
      image,
      remove_background: true,
      generate_texture: true,
      steps: 50,
      // Clean = light, low-poly mesh (better for rigging, games and the Quest)
      // Detailed = dense mesh for looks
      max_facenum: quality === "clean" ? 10000 : 80000,
    }),
  },
  trellis: {
    model: "firtoz/trellis",
    input: (image, quality) => ({
      image,
      generate_model: true,
      generate_color: false,
      generate_normal: false,
      randomize_seed: true,
      mesh_simplify: quality === "clean" ? 0.98 : 0.9,
      texture_size: quality === "clean" ? 1024 : 2048,
    }),
  },
};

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

  const engine = ENGINES[body.engine] || ENGINES.hunyuan;
  const quality = body.quality === "clean" ? "clean" : "detailed";
  const image = body.image;
  if (typeof image !== "string" || !image.startsWith("data:image/")) {
    return json(400, { error: "No image received" });
  }

  const headers = {
    authorization: `Bearer ${token}`,
    "content-type": "application/json",
  };

  // Community models need a version id, so look up the latest one.
  const modelRes = await fetch(`https://api.replicate.com/v1/models/${engine.model}`, { headers });
  if (!modelRes.ok) return json(502, { error: `Couldn't find model ${engine.model}` });
  const modelInfo = await modelRes.json();
  const version = modelInfo?.latest_version?.id;
  if (!version) return json(502, { error: "Model has no runnable version right now" });

  // Some model versions take a list called "images" instead of one "image".
  // Read the model's own input list and match it.
  const input = engine.input(image, quality);
  const props =
    modelInfo?.latest_version?.openapi_schema?.components?.schemas?.Input?.properties || {};
  if (!props.image && props.images) {
    delete input.image;
    input.images = [image];
  }
  // Drop any settings this version doesn't know about.
  if (Object.keys(props).length) {
    for (const key of Object.keys(input)) if (!props[key]) delete input[key];
  }

  const predRes = await fetch("https://api.replicate.com/v1/predictions", {
    method: "POST",
    headers,
    body: JSON.stringify({ version, input }),
  });
  const pred = await predRes.json();
  if (!predRes.ok) {
    return json(predRes.status, { error: pred?.detail || "Replicate refused the job" });
  }

  return json(200, { id: pred.id, status: pred.status });
};

export const config = { path: "/api/generate" };
