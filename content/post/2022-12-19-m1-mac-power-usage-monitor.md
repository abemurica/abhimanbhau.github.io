---
categories:
- mac
date: '2022-12-19T22:00:00Z'
seo:
  date_modified: 2022-12-19 22:00:00 -0600
tags:
- macos
- m1 pro
- macbook pro
- influxdb
- powermetrics
title: Monitoring M1 Mac CPU and GPU power usage
toc: true
---

My 2021 16-inch MacBook Pro with the M1 Pro lasts 10-12 hours on battery under my daily development workload, compared to my older Intel MacBook Pro, and keeps the same performance whether plugged in or unplugged. I wanted to measure how much power the CPU, GPU, and SoC package draw under different workloads, so I wired macOS's built-in `powermetrics` utility into InfluxDB with a small Python script.

## Prerequisites and stack

You need an Apple Silicon Mac, Python 3 (included with macOS), and Homebrew ([brew.sh](https://brew.sh/)).

The setup uses these components:

1. `powermetrics`: built-in macOS CLI tool that samples CPU, GPU, and package power draw
2. InfluxDB: open-source time-series database for storing samples
3. Python 3 script: reads `powermetrics` output and writes points to InfluxDB
4. InfluxDB UI: displays live gauges for each metric

## Step 1: install and configure InfluxDB

Install InfluxDB with Homebrew and start it as a background service:

```bash
brew install influxdb
```

```bash
brew services start influxdb
```

InfluxDB listens on port `8086` by default. Open `http://localhost:8086` in your browser and complete the initial setup to create a user, password, organization, and bucket. I named my bucket `mac-metrics-tsd`.

Open the API Tokens tab in the InfluxDB UI and generate a token with write access to your bucket.

## Step 2: write the Python scraper

Install the InfluxDB Python client:

```bash
pip3 install influxdb-client
```

Create `python-metrics-daemon.py` with the following code, replacing `YOUR_API_TOKEN` and `YOUR_ORG_ID` with your values:

```python
from datetime import datetime
import subprocess
import sys

from influxdb_client import InfluxDBClient, Point, WritePrecision
from influxdb_client.client.write_api import SYNCHRONOUS

# --- InfluxDB Configuration ---
TOKEN = "YOUR_API_TOKEN"
ORG = "YOUR_ORG_ID"
BUCKET = "mac-metrics-tsd"
# ------------------------------

client = InfluxDBClient(url="http://localhost:8086", token=TOKEN, org=ORG)
write_api = client.write_api(write_options=SYNCHRONOUS)

# Command to run powermetrics
command = "/usr/bin/powermetrics -i 300 --samplers cpu_power -a --hide-cpu-duty-cycle"

process = subprocess.Popen(command, shell=True, stdout=subprocess.PIPE, bufsize=3, text=True)

while True:
    line = process.stdout.readline()
    if not line and process.poll() is not None:
        break
    if ' Power: ' in line:
        metric, value = line.strip().split(' Power: ')
        point = Point(metric) \
            .tag("host", "m1-macbook-pro") \
            .field("power", int(value.replace('mW', ''))) \
            .time(datetime.utcnow(), WritePrecision.NS)

        write_api.write(BUCKET, ORG, point)
        print(f"Writing: {metric} - {value}")
        sys.stdout.flush()
```

The script connects to InfluxDB, spawns `powermetrics` at a 300ms sampling interval, parses each line containing ` Power: ` (such as CPU, GPU, and Package power in milliwatts), and writes the integer value as a point to your bucket.

Run it with `sudo` since `powermetrics` requires root privileges:

```bash
sudo python3 python-metrics-daemon.py
```

The terminal will print each metric as it is written to InfluxDB.

## Step 3: build the InfluxDB dashboard

Open `http://localhost:8086`, go to Boards (Dashboards), and create a new dashboard. Add three Gauge cells for CPU, GPU, and Package power using these Flux queries. Each query pulls from `mac-metrics-tsd`, filters by measurement name, divides by `1000.00` to convert milliwatts to watts, and aggregates over the dashboard window.

CPU power (watts):

```flux
from(bucket: "mac-metrics-tsd")
  |> range(start: v.timeRangeStart, stop: v.timeRangeStop)
  |> filter(fn: (r) => r["_measurement"] == "CPU")
  |> map(fn: (r) => ({ r with _value: float(v:r._value)/1000.00}))
  |> aggregateWindow(every: v.windowPeriod, fn: mean, createEmpty: false)
  |> yield(name: "last")
```

GPU power (watts):

```flux
from(bucket: "mac-metrics-tsd")
  |> range(start: v.timeRangeStart, stop: v.timeRangeStop)
  |> filter(fn: (r) => r["_measurement"] == "GPU")
  |> map(fn: (r) => ({ r with _value: float(v:r._value)/1000.00}))
  |> aggregateWindow(every: v.windowPeriod, fn: mean, createEmpty: false)
  |> yield(name: "last")
```

Package power (watts):

```flux
from(bucket: "mac-metrics-tsd")
  |> range(start: v.timeRangeStart, stop: v.timeRangeStop)
  |> filter(fn: (r) => r["_measurement"] == "Package")
  |> map(fn: (r) => ({ r with _value: float(v:r._value)/1000.00}))
  |> aggregateWindow(every: v.windowPeriod, fn: mean, createEmpty: false)
  |> yield(name: "last")
```

Save the dashboard to view live power draw for the CPU, GPU, and full SoC package.

## Measured power draw

Here are the readings from the M1 Pro under different workloads:

| Workload          | CPU Power (W) | GPU Power (W) | Package Power (W) |
| ----------------- | ------------- | ------------- | ----------------- |
| Idle              | ~0.1          | ~0.02         | ~2.1              |
| Code Compilation  | ~10-15        | ~0.5          | ~15-20            |
| Video Transcoding | ~5-8          | ~10-12        | ~20-25            |

Even during compilation and video transcoding, total package draw stayed at or below 25W while the laptop remained cool and quiet.
