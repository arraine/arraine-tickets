# Rainbow's Starry Desk

A super cute personal ticketing system where people can send requests directly to Rainbow for help.

## What it does

- Public ticket form for people to send you requests
- Separate dashboard for reviewing and updating tickets
- Local JSON storage in `data/tickets.json`
- No external dependencies required

## Run it

```bash
npm install
npm start
```

Then open [http://localhost:3000](http://localhost:3000).

## Deploy to Vercel

This repo is set up for Vercel with:

- Static pages served from `public/`
- API routes in `api/`
- Clean URLs via `vercel.json`
- Ticket persistence in Vercel Blob when `BLOB_READ_WRITE_TOKEN` is available

Before deploying:

1. Create a **private** Vercel Blob store for the project.
2. Add its `BLOB_READ_WRITE_TOKEN` to the Vercel project environment.
3. Import the GitHub repo into Vercel and deploy.

Local development keeps using `data/tickets.json`, while Vercel deployments use Blob storage instead.

## Notes

- This is designed for personal use and lightweight hosting.
- There is no authentication yet, so the dashboard should stay on a trusted/private setup.
