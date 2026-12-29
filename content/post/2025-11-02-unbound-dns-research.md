---
title: "CacheBrew: tuning Unbound DNS on a GL.iNet Flint 2 router"
date: 2025-11-02
author: "Abhiman"
draft: false
description: "Benchmarking and tuning Unbound DNS on a GL.iNet Flint 2 (GL-MT6000) router, raising throughput from 618 to 1,433 QPS and cutting median latency from 101 ms to 5.31 ms."
categories:
  - "Systems Engineering"
  - "Networking"
  - "Performance"
tags:
  - "unbound"
  - "dns"
  - "openwrt"
  - "benchmarking"
  - "networking"
  - "gl-mt6000"
toc: true
---

I spent a few weeks benchmarking and tuning the Unbound DNS resolver on a GL.iNet Flint 2 (`GL-MT6000`) router running OpenWrt. The hardware is a MediaTek MT7986A quad-core ARMv8 chip with 1 GB of LPDDR4 RAM. With no hardware changes, tuning buffers, threads, timeouts, and cache warming moved throughput from 618 to 1,433 queries per second (2.32x), dropped median latency from 101 ms to 5.31 ms (94.7% lower), and raised cache hit rate from 0.92% to 36.9%.

The benchmark scripts and configs live in [CacheBrew](https://github.com/abhimanbhau/CacheBrew) (MIT license).

![Performance improvements across optimization phases](/images/unbound/performance_improvements.png)

## Summary of results

| Metric | Cold baseline (Phase 0) | Phase 1 (network) | Phase 2 (cold) | Phase 2 (warm) |
| :--- | :--- | :--- | :--- | :--- |
| Throughput (QPS) | 618 | 878 | 1,200 | 1,433 |
| Median latency | 101 ms | - | - | 5.31 ms |
| P99 latency | 7,001 ms | 4,204 ms | 1,457 ms | 1,254 ms |
| Success rate | 97.04% | 98.62% | 99.43% | 99.26% - 99.43% |
| Discard rate | 7.02% | 2.65% | 1.57% | - |

Under warm cache testing, 74% of queries finished under 5 ms (up from 21% at baseline), 89% finished under 10 ms, and 28.8% finished under 1 ms.

Under a 5x stress test (500,000 domains), the router held a 97.1% success rate. Free RAM dropped from 400 MB to 60 MB with zero OOM kills.

## What CacheBrew includes

CacheBrew consumes domain ranking CSVs from [stratarank-top1m](https://github.com/abhimanbhau/stratarank-top1m) and runs high-concurrency lookups against a target resolver.

- `warm_dns_cache.sh` (Linux/macOS via GNU parallel and `dig`) and `WarmDNSCache.ps1` (Windows via `.NET` `Resolve-DnsName`) resolve 100,000 domains at 400 concurrent workers by default. Both report mean, median, standard deviation, P1 through P99.99 percentiles, latency buckets from 1 ms to 5 s, and IQR-based outliers.
- `dns_ping_benchmark.sh` measures ICMP latency across 35 public DNS endpoints (Cloudflare, Quad9, NextDNS, OpenDNS, ControlD, Google DNS, Verisign) on IPv4 and IPv6 so you can separate network latency from resolver behavior before running DNS tests.

## Quick start

### Get the domain list

Download the two-column `rank,domain` CSV from the `stratarank-top1m` releases page (about 24 MB). Do not use `composite_top1m_full_*.csv`, which has extra metadata columns that break parsing.

```bash
curl -L -o composite_top1m.csv \
  https://github.com/abhimanbhau/stratarank-top1m/releases/download/latest/composite_top1m.csv
```

To generate it locally instead (5 to 15 minutes, ~4 GB RAM, ~500 MB disk):

```bash
git clone https://github.com/abhimanbhau/stratarank-top1m.git
cd stratarank-top1m
pip install -r requirements.txt
python3 generate_composite_top1m.py
cp output/composite_top1m_*.csv ../CacheBrew/composite_top1m.csv
```

Expected CSV format (Unix LF line endings, header optional):

```text
rank,domain
1,google.com
2,facebook.com
3,amazon.com
4,reddit.com
5,wikipedia.org
```

### Install dependencies

Linux and macOS need Bash 4+, `dig`, GNU `parallel`, and `bc`:

```bash
# Ubuntu / Debian
sudo apt-get update
sudo apt-get install dnsutils parallel bc

# RHEL / CentOS / Fedora
sudo dnf install bind-utils parallel bc

# Alpine
apk add bind-tools parallel bc

# macOS
brew install bind parallel bc
```

Clone CacheBrew and mark the scripts executable:

```bash
git clone https://github.com/abhimanbhau/CacheBrew.git
cd CacheBrew
chmod +x warm_dns_cache.sh dns_ping_benchmark.sh
```

Windows needs PowerShell 5.1+ and `Resolve-DnsName` (no external tools):

```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
.\WarmDNSCache.ps1
```

### Run cold and warm benchmarks

```bash
./dns_ping_benchmark.sh

sudo systemctl restart unbound
sleep 5

./warm_dns_cache.sh | tee results/cold_cache.txt
./warm_dns_cache.sh | tee results/warm_cache.txt

grep "Throughput\|Median\|Success" results/cold_cache.txt results/warm_cache.txt
```

Script defaults (`PARALLEL=400`, `CSV_PATH="composite_top1m.csv"`, `MAX_DOMAINS=100000`) can be edited directly in the script. Drop `MAX_DOMAINS` to `10000` while iterating on config changes.

## Tuned Unbound configuration

This `unbound.conf` produced the Phase 2 numbers on the GL-MT6000:

```conf
server:
    interface: 0.0.0.0@53
    interface: [::]:53

    num-threads: 8
    num-queries-per-thread: 4096
    outgoing-range: 8192
    outgoing-num-tcp: 100

    msg-cache-size: 200m
    rrset-cache-size: 400m
    cache-min-ttl: 300

    discard-timeout: 3000
    tcp-auth-query-timeout: 1500
    jostle-timeout: 100

    tcp-upstream: yes

    forward-zone:
        name: "."
        forward-addr: 1.1.1.2@853#dns.cloudflare.com
        forward-addr: 9.9.9.11@853#dns11.quad9.net
        forward-ssl-upstream: yes
```

Why each group is set this way:

- Concurrency (`num-threads: 8`, `num-queries-per-thread: 4096`, `outgoing-range: 8192`, `outgoing-num-tcp: 100`): expands per-thread queues and outbound sockets so concurrent lookups stop hitting queue limits.
- Cache (`msg-cache-size: 200m`, `rrset-cache-size: 400m`, `cache-min-ttl: 300`): allocates up to 600 MB of cache budget and enforces a five-minute minimum TTL floor.
- Timeouts (`discard-timeout: 3000`, `tcp-auth-query-timeout: 1500`, `jostle-timeout: 100`): gives slow upstream lookups enough time to complete without dropping them early, while evicting stalled queue entries aggressively.
- Transport (`tcp-upstream: yes`, DNS over TLS on port 853 to Cloudflare and Quad9): trades minor connection overhead for tighter tail-latency variance.

Deploy to an OpenWrt router:

```bash
ssh root@192.168.8.1 "opkg update && opkg install unbound unbound-daemon"
scp unbound.conf root@192.168.8.1:/etc/unbound/
ssh root@192.168.8.1 "/etc/init.d/unbound start && /etc/init.d/unbound enable"
ssh root@192.168.8.1 "unbound-control status"
```

## Optimization phases

### Phase 0: OpenWrt defaults

The default config used `num-threads: 4`, `num-queries-per-thread: 1024`, `outgoing-range: 1024`, and `discard-timeout: 1900`. Under 400-worker load, throughput stalled at 618 QPS, P99 latency hit 7,001 ms, success rate was 97.04%, and 7.02% of queries were silently discarded.

### Phase 1: buffers and timeouts

Raising `discard-timeout` to 3000 ms, `num-queries-per-thread` to 4096, and `outgoing-range` to 8192 pushed throughput to 878 QPS (+42%), cut P99 latency to 4,204 ms (-40%), raised success rate to 98.62%, and dropped the discard rate from 7.02% to 2.65%.

### Phase 2: threads, TCP upstream, and cache floor

Moving to 8 threads, enabling `tcp-upstream`, raising `outgoing-num-tcp` from 30 to 100, extending `cache-min-ttl` from 60 to 300 seconds, and lowering `jostle-timeout` from 200 to 100 ms produced 1,200 QPS cold (99.43% success, 1,457 ms P99, 1.57% discard rate, average queue depth down from 91 to 42).

With a warm cache, throughput reached 1,433 QPS, median latency fell to 5.31 ms, P99 settled at 1,254 ms, and cache hit rate reached 48.4% on the Phase 2 warm pass (36.9% on the full cold-to-warm comparison run).

## Charts and hardware behavior

![Latency heatmap](/images/unbound/latency_heatmap.png)

Baseline queries finished under 100 ms 99% of the time, while the slowest 1% took over a second. After tuning and warming, 74% completed within 5 ms and 89% within 10 ms.

![Cache performance across phases](/images/unbound/cache_performance.png)

![Hardware utilization chart](/images/unbound/performance_chart.png)

During benchmark runs, CPU sat at 90% to 100% across all eight threads. Unbound used about 130 MB of the 600 MB cache cap, leaving more than 400 MB free under normal load.

![Stress test comparison at 5x load](/images/unbound/stress_test_comparison.png)

At 500,000 domains (5x load), success rate dipped from 99.4% to 97.1% and free RAM fell to 60 MB without triggering the OOM killer.

## Reading benchmark output

Example `warm_dns_cache.sh` output:

```text
Throughput:      1,433 lookups/second
Success Rate:    99.26%
Median Latency:  5.31 ms
P95 Latency:     45.67 ms
P99 Latency:     1,254 ms
Cache Hit Rate:  36.9%
Queries <1ms:    28,766 (28.8%)
Outliers:        1.23% (IQR method)
```

Example `dns_ping_benchmark.sh` output:

```text
Server                        Min    Max    Median  P99    Loss%
1.1.1.2 (Cloudflare)        2.1ms  12.5ms 3.2ms   8.9ms  0.0%
9.9.9.11 (Quad9)            5.1ms  45.7ms 7.2ms   34.6ms 0.0%
dns.google (8.8.8.8)        8.3ms  78.9ms 12.1ms  56.7ms 0.0%
```

Rough targets for local resolver runs:

- Success rate above 99%; below 98% points to timeout or queue drops.
- Median latency under 10 ms for warm cache runs; over 50 ms means too many misses.
- P99 under 500 ms is ideal; over 2,000 ms warrants checking upstream transport or queue contention.

## Troubleshooting

- Discard rate over 5%: raise `discard-timeout` to 3000 ms, `num-queries-per-thread` to 4096, and `outgoing-range` to 8192.
- P99 over 1,000 ms: enable `tcp-upstream`, raise `outgoing-num-tcp` to 100, and raise `num-threads` to 8.
- Cache hit rate under 20%: raise `cache-min-ttl` to 300 s and bump `msg-cache-size` / `rrset-cache-size` if RAM allows.
- Memory over 600 MB: lower `msg-cache-size` to `100m` and `rrset-cache-size` to `200m` (lower hit rate in exchange for RAM headroom).
- Inconsistent numbers between runs: flush the OS DNS cache (`systemd-resolve` on Linux, `dscacheutil` on macOS) and run 3 to 5 replications per config.

## Notes on methodology and limits

Each configuration was tested across 3 to 5 runs of 100,000 domains directly on the GL-MT6000 router. The scripts measure lookup latency only and do not verify record correctness. Rapid-fire parallel queries stress resolver capacity and do not mimic typical household traffic, and public resolvers will rate-limit high concurrency (keep `PARALLEL` between 100 and 200 if testing a public endpoint, and only load-test infrastructure you own or have permission to test).

`stratarank-top1m` refreshes its composite ranking every Monday at 00:00 UTC using Dowdall scoring across seven public sources.

```bibtex
@software{cachebrew_2025,
  title = {CacheBrew: DNS Cache Warming Performance Research},
  author = {Abhimanbhau},
  year = {2025},
  url = {https://github.com/abhimanbhau/CacheBrew}
}
```
