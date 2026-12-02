# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Developers and power users who hit a small, repetitive chore (copy a file path, upscale a wallpaper) and would otherwise prompt an AI to build a throwaway tool for it. They arrive from GitHub, a shared link or search, skim, and want to grab the right download quickly and trust it.

## Product Purpose
A free, open-source shelf of small tools that each do one job well. "Already built. Spare your tokens." Success: a visitor finds a tool, understands what it does in seconds, downloads it with a verifiable checksum, or files a request for a tool that doesn't exist yet.

## Positioning
Tool-sized utilities, not software products: no accounts, no ads, no tracking, every binary from GitHub Releases with a published SHA-256. Each tool page states exactly what it touches and what data it collects (nothing).

## Operating Context
Static Astro site on GitHub Pages under /DoneForYou/. Pages: home (spotlight + tool shelf, scope, requests, support), per-tool pages (/tools/<slug>: install steps, platforms, checksums, permissions, changelog), About (author, privacy, security). Requests go through a GitHub issue form.

## Capabilities and Constraints
- Internal links must go through `href()` (base path).
- Pip, the robot mascot, runs skits that depend on `.card`, `.tool-icon`, `[data-tool]`, `[data-reveal]` hooks; it stays in every design.
- Light and dark follow the OS preference.
- Catalog is small today (two real tools); design must look intentional with 1–2 tools and scale to dozens.

## Brand Commitments
- Name DoneForYou, tagline "Spare your tokens.", mascot Pip.
- Palette kept: warm off-white / near-black neutrals with the orange accent (#e2572b light, #ff7148 dark). A third color may be added.
- Voice: plain, short, slightly wry, honest about scope.
- Feel requested by owner: minimalist, intuitive, fun, responsive, must not look AI-generated.
