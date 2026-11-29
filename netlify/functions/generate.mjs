// Starts a 3D generation job on Replicate and returns its id.
// The browser then polls /api/status until the model is ready.
//
// Netlify environment variables needed:
//   REPLICATE_API_TOKEN  - your Replicate API token
//   APP_PASSWORD         - a password so only you can spend your credits

// quality: "detailed" (dense mesh, best looks) or "clean" (light mesh for rigging & Quest)
// hq: true = High quality switch (slower, costs a bit more)
const ENGINES = {
  hunyuan: {
    model: "ndreca/hunyuan3d-2.1",
    input: (image, quality, hq) => ({
      image,
      remove_background: true,
      generate_texture: true,
      steps: hq ? 50 : 30,
      guidance_scale: 7.5,
      max_facenum:
        quality === "clean" ? (hq ? 40000 : 25000)
        : hq ? 200000 : 80000,
    }),
  },
  // Front/back/left/right photos -> more accurate shape (grey, no colour)
  multiview: {
    model: "tencent/hunyuan3d-2mv",
    input: (images, quality, hq) => ({
      front_image: images.front,
      back_image: images.back,
      left_image: images.left,
      right_image: images.right,
      remove_background: true,
      randomize_seed: false,
      steps: hq ? 50 : 30,
      octree_resolution: hq ? 512 : 384,
      target_face_num:
        quality === "clean" ? (hq ? 40000 : 25000)
        : hq ? 200000 : 80000,
      file_type: "glb",
    }),
  },
  trellis: {
    model: "firtoz/trellis",
    input: (image, quality, hq) => ({
      image,
      generate_model: true,
      generate_color: false,
      generate_normal: false,
      randomize_seed: true,
      ss_sampling_steps: hq ? 25 : 12,
      slat_sampling_steps: hq ? 25 : 12,
      mesh_simplify: quality === "clean" ? 0.97 : hq ? 0.9 : 0.95,
      texture_size: hq ? 2048 : 1024,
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
  const isImage = (v) => typeof v === "string" && v.startsWith("data:image/");
  let image;
  if (engine === ENGINES.multiview) {
    const given = body.images || {};
    image = {};
    for (const side of ["front", "back", "left", "right"]) {
      if (isImage(given[side])) image[side] = given[side];
    }
    if (!image.front) return json(400, { error: "A front photo is needed" });
  } else {
    image = body.image;
    if (!isImage(image)) return json(400, { error: "No image received" });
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
  const input = engine.input(image, quality, body.hq === true);
  const props =
    modelInfo?.latest_version?.openapi_schema?.components?.schemas?.Input?.properties || {};
  for (const key of Object.keys(input)) if (input[key] === undefined) delete input[key];
  if (typeof image === "string" && !props.image && props.images) {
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
