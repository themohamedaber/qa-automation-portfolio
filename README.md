# QA Automation Portfolio

[![CI](https://github.com/themohamedaber/qa-automation-portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/themohamedaber/qa-automation-portfolio/actions/workflows/ci.yml)
[![k6 performance test](https://github.com/themohamedaber/qa-automation-portfolio/actions/workflows/k6.yml/badge.svg)](https://github.com/themohamedaber/qa-automation-portfolio/actions/workflows/k6.yml)
[![Playwright report](https://img.shields.io/badge/Playwright_report-live-2EAD33?logo=playwright)](https://themohamedaber.github.io/qa-automation-portfolio/)

> The full README (overview, architecture, how to run everything) is written in a later phase.

## Performance testing with k6

[`perf/booking-load.ts`](perf/booking-load.ts) load-tests the restful-booker booking API.
Every virtual user (VU) repeats one realistic journey: **create → read → update → delete** a
booking, then pauses for one second.

### Load profile

| Stage     | Duration | Virtual users |
| --------- | -------- | ------------- |
| Ramp-up   | 30 s     | 0 → 5         |
| Steady    | 1 min    | 5             |
| Ramp-down | 30 s     | 5 → 0         |

The load is deliberately small (about 12 requests per second at peak) because restful-booker is a
free public service that other people use too. Each journey deletes the booking it created.

### Thresholds (pass/fail criteria)

| Metric                                | Threshold    | Meaning                                            |
| ------------------------------------- | ------------ | -------------------------------------------------- |
| `http_req_duration`                   | p95 < 1 s    | 95% of all requests finish within one second       |
| `http_req_duration{GET /booking/:id}` | p95 < 800 ms | Reads get a stricter budget than writes            |
| `http_req_failed`                     | < 1%         | Almost no request may fail; aborts early if broken |
| `checks`                              | > 99%        | Functional checks inside the journey pass          |

If any threshold fails, k6 exits with a non-zero code, so a CI job fails too.

### Run it

Install k6 (`brew install k6` on macOS, see the [k6 docs](https://grafana.com/docs/k6/latest/set-up/install-k6/) for others), then:

```bash
npm run test:perf
```

The run takes about 2 minutes. It writes two files to `perf/results/` (gitignored):

- `report.html`: an interactive dashboard with response-time graphs over the run
- `summary.json`: the end-of-test numbers in machine-readable form

### How to read the results

The terminal prints a summary at the end. The parts that matter most:

- **THRESHOLDS**: a ✓ or ✗ per threshold. This is the verdict of the run.
- **`http_req_duration`**: response times. Look at **p(95)** rather than the average: the average
  hides slow outliers, while p95 says "95% of users waited at most this long".
- **`http_req_failed`**: the share of requests that got an error status or no response.
- **`checks`**: the functional assertions (status codes, returned data). A fast response that
  returns the wrong data is still a failure.
- **`http_reqs`** and **`iterations`**: total requests and completed journeys, which confirm
  how much load was really generated.
- **`{ name:... }` rows**: the same numbers for one endpoint. k6 prints these only for endpoints
  that have their own threshold, here `GET /booking/:id`. `report.html` breaks down every endpoint.

### Latest local results

Run on 13 Dec 2026 from a home connection in Europe. All thresholds passed.

| Metric                  | Result                | Threshold |
| ----------------------- | --------------------- | --------- |
| p95 response time (all) | 190 ms                | < 1 s     |
| p95 `GET /booking/:id`  | 190 ms                | < 800 ms  |
| Median / max response   | 149 ms / 578 ms       | n/a       |
| Failed requests         | 0 of 1,149 (0%)       | < 1%      |
| Checks passed           | 2,009 of 2,009 (100%) | > 99%     |
| Completed journeys      | 287 in 2 minutes      | n/a       |

**Reading these numbers:** the p95 (190 ms) is close to the median (149 ms), so response
times were consistent and the API handled this small load comfortably. The single slowest
request (578 ms) is an outlier that the p95 correctly ignores. This run says nothing about how
the API behaves under heavy load: finding its breaking point would need a stress test, which
is not appropriate against a shared public demo service.
