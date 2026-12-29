---
title: "StrataRank Top 1M: building a stable domain ranking from seven sources"
date: 2025-10-25
author: "Abhiman"
draft: false
description: "Combining seven global domain rankings with weighted Dowdall scoring and weekly GitHub Actions releases for DNS cache warming and benchmarking."
categories:
  - "Systems Engineering"
  - "Data Engineering"
tags:
  - "dns"
  - "python"
  - "github-actions"
  - "tranco"
  - "stratarank"
toc: true
---

Single-source top-domain lists churn heavily from day to day. One source can swing by roughly 50% in daily rank order because of how it samples traffic (DNS queries, browser telemetry, backlinks, or crawlers). When I needed a repeatable domain list for [CacheBrew](/post/2025-11-02-unbound-dns-research/) DNS benchmarking and cache warming, that churn made week-to-week comparisons noisy.

[stratarank-top1m](https://github.com/abemurica/stratarank-top1m) is a Python generator based on the [Tranco paper](https://tranco-list.eu) (Le Pochat et al., IMC 2019). It pulls seven public domain lists, applies weighted Dowdall scoring with a multi-source stability bonus, and publishes updated CSVs every week via GitHub Actions.

![Weighted Dowdall aggregation across seven domain rankings](/images/diagrams/stratarank-dowdall-pipeline.png)

## Seven sources and weights

Each source captures a different slice of internet traffic, so combining them dampens single-provider bias and makes manipulation harder:

| Source | Signal | List size | Update cadence | Weight |
| :--- | :--- | :--- | :--- | :--- |
| Tranco | Composite (5 lists) | 1M | Daily | 1.5 |
| CrUX | Chrome pageload data | 1M+ | Monthly | 1.4 |
| Cisco Umbrella | DNS queries (100B+/day) | 1M | Daily | 1.3 |
| Majestic Million | Backlink analysis | 1M | Daily | 1.2 |
| Cloudflare Radar | DNS resolver data | 1M | Weekly | 1.2 |
| DomCop | Open PageRank | 10M | Regular | 1.1 |
| BuiltWith | Technology investment | 1M | Regular | 1.0 |

## How Dowdall scoring works

Simple rank averaging breaks down when a domain appears in three lists and is missing from four. Dowdall scoring uses reciprocal rank (`1 / rank`) instead, which weights top positions heavily and handles missing entries cleanly.

The pipeline runs six steps:

1. Download all seven lists in parallel and normalize hostnames to lowercase.
2. Compute the reciprocal-rank Dowdall score for each domain in each list (`score = 1 / rank`).
3. Multiply each source's score by its assigned weight.
4. Compute the weighted average across the lists where the domain appeared.
5. Apply a consensus stability bonus: `final_score = avg_score * (1 + (appearances - 1) * 0.1)`.
6. Sort descending by `final_score` and assign final ranks `1` through `1,000,000`.

Domains that appear across five or six independent sources stay anchored near the top, while single-source spikes get pushed down.

## Output formats

Each weekly run produces two CSV files:

`composite_top1m.csv` keeps the minimal two-column format expected by `CacheBrew`, DNS allowlists, and older Alexa/Umbrella scripts:

```csv
1,google.com
2,youtube.com
3,facebook.com
4,twitter.com
5,instagram.com
```

`composite_top1m_full.csv` adds the composite score, source appearance count, and unweighted average for analysis:

```csv
rank,domain,composite_score,appearances,avg_score
1,google.com,0.9876,6,0.9876
2,youtube.com,0.9654,6,0.9654
3,facebook.com,0.9432,6,0.9432
```

## Running locally or consuming weekly releases

If you do not want to download and process the raw lists locally (5 to 15 minutes, about 4 GB RAM, 500 MB disk), pull the latest weekly release artifact generated every Monday at 00:00 UTC:

```bash
curl -L -o composite_top1m.csv \
  https://github.com/abemurica/stratarank-top1m/releases/download/latest/composite_top1m.csv
```

To run the generator yourself:

```bash
git clone https://github.com/abemurica/stratarank-top1m.git
cd stratarank-top1m
pip install -r requirements.txt
python3 generate_composite_top1m.py
```

The generated `composite_top1m.csv` plugs directly into [CacheBrew](/post/2025-11-02-unbound-dns-research/) for cold and warm DNS resolver benchmarks.
