---
title: "How this site is built for humans and LLMs"
date: 2026-12-28
author: "Abhiman"
draft: false
description: "Replacing a dated static theme with custom zero-framework Hugo layouts, auto-generated /llms.txt, halation-safe dark contrast, and 4K headless-browser diagrams."
categories:
  - "Web Engineering"
  - "Systems Engineering"
tags:
  - "hugo"
  - "llms-txt"
  - "accessibility"
  - "css"
  - "github-pages"
toc: true
---

Personal engineering blogs tend to land in one of two traps: an untouched default theme from ten years ago, or a JavaScript bundle shipping megabytes of hydration code to render text. When I rebuilt this site on Hugo (`0.152.2`) and GitHub Pages, the goal was plain static HTML that reads well on phones and desktops, respects dark-mode eyes, and exposes clean structure to search engines and LLM crawlers.

![Building a static engineering blog for humans and LLMs](/images/diagrams/static-blog-2026-arch.png)

## Zero-framework templates and minimal JavaScript

The homepage, blog index, article pages, and taxonomy views all render through small Hugo templates backed by one stylesheet ([blog-2026.css](https://github.com/abemurica/abhimanbhau.github.io/blob/main/static/css/blog-2026.css)) and one ~115-line vanilla script (`blog-2026.js`). Every page ships its full text in static HTML5 (`<main>`, `<article>`, `<time>`, single `<h1>`), so nothing breaks when JavaScript is disabled or when a crawler fetches raw HTML.

The small script handles progressive enhancements only:

- Instant client-side title/tag/category filtering on `/post/`
- Copy buttons on `<pre><code>` blocks and scroll wrappers around wide tables
- Active-heading tracking in the sticky desktop table of contents via `IntersectionObserver`
- Click-to-zoom lightbox for full-resolution diagrams

## Auto-generated `/llms.txt` and JSON-LD

To avoid maintaining a manual index for AI agents, `hugo.toml` defines a custom `LLMS` output format:

```toml
[outputFormats.LLMS]
mediaType = "text/plain"
baseName = "llms"
isPlainText = true
notAlternative = true

[outputs]
home = ["HTML", "RSS", "LLMS"]
```

On every GitHub Actions build, `layouts/index.llms.txt` generates `/llms.txt` with every post's title, permalink, date, and description. Each page also emits Schema.org JSON-LD (`Person` on `/`, `BlogPosting` on articles, `Blog` on index views), canonical URLs, OpenGraph tags, and a permissive `robots.txt` pointing to `sitemap.xml` and `llms.txt`.

## Softer dark contrast to avoid astigmatism halation

Pure white text on `#000000` or `#0b0d12` pushes contrast past 16:1. For readers with astigmatism, bright letters bloom on black backgrounds, and lower-end IPS or VA monitors crush dark card borders into a flat slab.

Dark mode here uses a lifted slate canvas (`#141821`), distinct card surfaces (`#1b212d`), recessed code blocks (`#10141c`), `#d0d7e2` body text (~11.4:1 contrast, well above WCAG AAA's 7:1 floor), `#e2e8f0` headings, and a muted steel-blue accent (`#7ab3fb`). A flash-free inline script in `<head>` reads `localStorage` before first paint so switching to light mode never flickers.

## Rendering 4K diagrams without JavaScript chart libraries

Interactive JS charting libraries add bundle weight, break in RSS readers, and render poorly on narrow viewports. Instead, every architecture diagram and benchmark graphic on this site is written in plain HTML/CSS and rendered to a `3840x2160` PNG using headless Microsoft Edge at 2x device scale:

```powershell
msedge.exe --headless=new --disable-gpu --hide-scrollbars `
  --window-size=1920,1080 --force-device-scale-factor=2 `
  --screenshot="output.png" "file:///diagram.html"
```

That gives exact typography, hex-code alignment, and consistent dark surfaces across every post while shipping plain cached images to visitors.
