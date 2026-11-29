# Action 88 Mesh Maker

Your own image-to-3D site. Upload a photo or drawing, get back a coloured GLB model
you can spin around, download, rig on Mixamo, or load in your Quest viewer.

You pay Replicate per model (a few cents each), with no monthly fee.

## Set up (about 10 minutes)

1. **Get a Replicate token**
   - Sign up at https://replicate.com and add a payment card (Billing).
   - Go to https://replicate.com/account/api-tokens and copy your token.

2. **Put the code on GitHub**
   - Create a repo called `mesh-maker` under A88studios.
   - Upload everything in this folder (keep the `public` and `netlify` folders as they are).

3. **Deploy on Netlify**
   - In the Action 88 Netlify account: Add new site → Import from GitHub → pick `mesh-maker`.
   - Build settings are read from `netlify.toml`, so just click Deploy.

4. **Add your secrets** (Site configuration → Environment variables)
   - `REPLICATE_API_TOKEN` = the token from step 1
   - `APP_PASSWORD` = any password you like (stops strangers spending your credits)
   - Then Deploys → Trigger deploy, so it picks them up.

5. Open the site, type your password, drop in a photo, hit **Generate**.

## The options

- **One photo or Multi-angle**: Multi-angle takes front, back and side photos for a more
  accurate shape, but comes out grey (no colour) for now.
- **Remove background first**: cuts the person or object out cleanly before modelling (under 1¢).
- **High quality**: more detail and sharper colours; slower and a bit more per model.

- **Detailed**: dense mesh, best for looks.
- **Clean**: lighter mesh (about 25k faces, 40k on High quality), better for rigging, games and the Quest.
  It lowers the polygon count; it isn't full quad retopology like Tripo's paid mode.
- **Hunyuan3D**: Tencent's open model, usually the better pick for people.
- **TRELLIS**: Microsoft's open model, quick and about 6 cents a run. Best for props and objects.

## Good to know

- Replicate deletes its copy after about an hour. Download the GLB and it's yours alone.
- The first run after a quiet spell can take a couple of minutes while the GPU warms up.
- Want to cap spending? Set a monthly limit in Replicate's billing settings.
