# TraceLab deployment source

The production `tracelab` Cloudflare Worker and its static frontend (`frontend/`) are live at https://tracelab.jyothiradithya6675.workers.dev and deployed from `main` (`backend/workers/tracelab/wrangler.toml`).

`.github/workflows/deploy-cloudflare.yml` deploys the isolated staging Worker (`tracelab-staging`) from `migration/cloudflare-full-stack`. Keep `main` and the production Worker asset bundle aligned.
