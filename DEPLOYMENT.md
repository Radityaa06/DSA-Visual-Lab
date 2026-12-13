# TraceLab deployment source

The production `tracelab` Cloudflare Worker and its static frontend are deployed from the `migration/cloudflare-full-stack` branch by `.github/workflows/deploy-cloudflare.yml`.

Do not deploy `main` directly to the Worker: it is not the complete admin-portal build. Keep the production branch and Worker asset bundle aligned.
