# RECLAIM AI — Deployment Guide (Google Cloud Run)

## Deploy the Next.js App to Vercel
1. Import the GitHub repository into Vercel and set **Root Directory** to `project`.
2. Keep the Next.js framework preset and default install/build commands.
3. Add the variables from `project/.env.example` in the Vercel project settings. Replace all placeholder values with your service credentials. The app URL is `https://reclaim-ten-psi.vercel.app`.
4. Deploy the FastAPI AI service separately using the Cloud Run instructions below, then set `AI_SERVICE_URL` to its public URL and `AI_SERVICE_API_KEY` to the same shared secret configured on that service.
5. Run `npm run db:push` from `project/` against the production `DATABASE_URL` before using the app. Seed demo data only if it is wanted in production.

## 1. Neon PostgreSQL
1. Create a Neon project and copy the pooled `DATABASE_URL` (`?sslmode=require`).
2. Ensure `pgvector` is enabled (`CREATE EXTENSION IF NOT EXISTS vector;` — also executed automatically by `npm run db:seed`).
3. Push schema and seed demo data from `project/`:
   ```bash
   npm run db:push
   npm run db:seed
   ```

## 2. Deploy FastAPI AI Service to Google Cloud Run (`ai-service/`)
`ai-service/Dockerfile` uses `requirements-cloud.txt` (without CUDA/multi-GB local PyTorch wheels), defaults to `AI_INFERENCE_MODE=hf_api`, and binds `0.0.0.0:${PORT:-8080}`.

```bash
cd ai-service
gcloud run deploy reclaim-ai-service \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --memory 1Gi \
  --set-env-vars "ENVIRONMENT=production,AI_INFERENCE_MODE=hf_api,AI_SERVICE_API_KEY=<SHARED_SECRET>,HF_TOKEN=<HF_TOKEN>"
```
(Optionally add `GEMINI_API_KEY` or `OPENAI_API_KEY`, and increase memory to `2Gi-4Gi` with `requirements.txt` only if running local CLIP/MiniLM weights inside the container.)

## 3. Deploy Next.js Frontend & API to Google Cloud Run (`project/`)
`project/next.config.mjs` enables `output: 'standalone'`, and `project/Dockerfile` builds a multi-stage container running `node server.js` on `0.0.0.0:${PORT:-8080}`.

```bash
cd project
gcloud run deploy reclaim-ai-web \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --memory 1Gi \
  --set-env-vars "DATABASE_URL=<NEON_URL>,BETTER_AUTH_SECRET=<32+_CHAR_SECRET>,BETTER_AUTH_URL=<WEB_RUN_URL>,NEXT_PUBLIC_APP_URL=<WEB_RUN_URL>,CLOUDINARY_CLOUD_NAME=<NAME>,CLOUDINARY_API_KEY=<KEY>,CLOUDINARY_API_SECRET=<SECRET>,AI_SERVICE_URL=<AI_SERVICE_RUN_URL>,AI_SERVICE_API_KEY=<SHARED_SECRET>"
```
After deploying `reclaim-ai-web`, update `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` to the assigned `https://...run.app` URL and verify `/api/health` returns `aiServiceReachable: true`.
