# DoneForYou

Small, free, open-source tools that each do one job well. I already built them, so you don't spend your time, money or tokens on them.

Live site: https://7oolguy.github.io/DoneForYou/

## Develop

```bash
npm install
npm run dev        # http://localhost:4321/DoneForYou/
npm run build      # static site in dist/
npm run preview    # serve dist/ locally
```

The dev panel for the mascot (Pip) only appears in `npm run dev`.

## Deploy

Every push to `main` builds the site and publishes it to GitHub Pages (`.github/workflows/deploy.yml`).
The site is served under `/DoneForYou/`, so internal links must go through `href()` from `src/config/site.ts`.

## Requests

`/request` lets people without a GitHub account ask for a tool. A small Cloudflare Worker (`worker/`) turns the form into a GitHub issue; setup and the "your tool is ready" email are in [worker/README.md](worker/README.md).

## Add a tool

1. Publish a GitHub Release in the tool's own repo, with the binary and a `.sha256` file.
2. Add an entry to `src/data/tools.ts`: `platforms[].url` is the release asset URL, `sha256` its checksum.
3. Push. The tool gets a card on the home page and its own page at `/tools/<slug>/`.

## Tools

- [Copy Full Path](https://github.com/7oolguy/CopyFullPath): Copy Full Path in Finder's main right-click menu.
- [WallUp](https://github.com/7oolguy/WallUp): AI upscaling and framing for sharp desktop wallpapers.
