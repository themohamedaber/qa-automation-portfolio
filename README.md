# QA Automation Portfolio

[![CI](https://github.com/themohamedaber/qa-automation-portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/themohamedaber/qa-automation-portfolio/actions/workflows/ci.yml)
[![k6 performance test](https://github.com/themohamedaber/qa-automation-portfolio/actions/workflows/k6.yml/badge.svg)](https://github.com/themohamedaber/qa-automation-portfolio/actions/workflows/k6.yml)
[![Playwright report](https://img.shields.io/badge/Playwright_report-live-2EAD33?logo=playwright)](https://themohamedaber.github.io/qa-automation-portfolio/)

A test automation project that covers four layers of testing against public demo applications:
**UI**, **API**, **accessibility** and **performance**. It runs in CI on every push and also includes an
**AI-assisted test design tool** that turns a GitHub issue into structured test cases.

| Layer         | Target                                                            | Tool                  | Tests           |
| ------------- | ----------------------------------------------------------------- | --------------------- | --------------- |
| UI            | [SauceDemo](https://www.saucedemo.com) (Swag Labs web shop)       | Playwright            | 25 × 2 browsers |
| API           | [restful-booker](https://restful-booker.herokuapp.com) (REST API) | Playwright + zod      | 15              |
| Accessibility | SauceDemo, 6 page states                                          | axe-core + Playwright | 6               |
| Performance   | restful-booker booking API                                        | k6                    | 1 load profile  |

**Live test report:** https://themohamedaber.github.io/qa-automation-portfolio/

## Contents

- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Folder structure](#folder-structure)
- [Running the tests locally](#running-the-tests-locally)
- [CI/CD](#cicd)
- [Test strategy](#test-strategy)
- [Findings](#findings)
- [Performance testing with k6](#performance-testing-with-k6)
- [AI test case generator](#ai-test-case-generator)
- [What I would add next](#what-i-would-add-next)

## Architecture

```mermaid
flowchart LR
    subgraph Tests
        UI[tests/ui]
        API[tests/api]
        A11Y[tests/a11y]
    end

    subgraph Support
        FX[fixtures/<br/>inject page objects,<br/>API client, axe scan]
        PO[pages/<br/>Page Objects]
        CL[utils/BookingClient<br/>+ zod schemas]
        DATA[test-data/<br/>JSON + builders]
    end

    UI --> FX
    A11Y --> FX
    API --> FX
    FX --> PO
    FX --> CL
    UI --> DATA
    API --> DATA

    PO -->|browser| SD[(SauceDemo)]
    CL -->|HTTP| RB[(restful-booker)]
    K6[perf/booking-load.ts<br/>k6] -->|HTTP load| RB

    subgraph CI[GitHub Actions]
        L[Lint + typecheck] --> M[4 parallel test jobs]
        M --> R[Merge HTML report]
        R --> P[GitHub Pages]
        K[Manual k6 workflow]
    end

    GEN[tools/test-case-generator] -->|issue| GH[(GitHub API)]
    GEN -->|title + body| LLM[(Claude API)]
    GEN --> OUT[JSON + Markdown<br/>test cases]
```

Tests never create page objects or API clients themselves. They ask for them as **fixtures**, so
each test reads as a specification and the setup lives in one place.

## Tech stack

| Purpose           | Choice                                                    |
| ----------------- | --------------------------------------------------------- |
| Test runner       | Playwright Test                                           |
| Language          | TypeScript (strict mode, plus `noUncheckedIndexedAccess`) |
| Schema validation | zod                                                       |
| Accessibility     | @axe-core/playwright                                      |
| Performance       | k6 (scripts written in TypeScript)                        |
| CI/CD             | GitHub Actions, report published to GitHub Pages          |
| Code quality      | ESLint (type-aware + Playwright plugin), Prettier         |
| AI tool           | Anthropic TypeScript SDK (Claude), structured outputs     |

## Folder structure

```text
.
├── .github/workflows/
│   ├── ci.yml                 # lint → tests in parallel → merged report → GitHub Pages
│   └── k6.yml                 # manual load test
├── fixtures/
│   ├── pages.ts               # page objects + a logged-in starting state
│   ├── api.ts                 # API client, auth token, a self-cleaning booking
│   └── a11y.ts                # axe scan that attaches results to the report
├── pages/                     # LoginPage, InventoryPage, CartPage, CheckoutPage
├── tests/
│   ├── ui/                    # login, inventory, cart, checkout
│   ├── api/                   # auth, booking CRUD, negative cases
│   └── a11y/                  # axe scans of 6 page states
├── test-data/                 # users, products, customer (JSON) + booking builder
├── utils/
│   ├── BookingClient.ts       # thin client for restful-booker
│   ├── schemas.ts             # zod response schemas + expectToMatchSchema()
│   ├── money.ts               # expected order totals, calculated in cents
│   └── env.ts                 # loads .env and fails fast on missing values
├── perf/booking-load.ts       # k6 load test
├── tools/test-case-generator/ # AI test case generator CLI + sample issues
├── playwright.config.ts
└── .env.example
```

## Running the tests locally

**Requirements:** Node.js 22 or later (the repo pins 24 in `.nvmrc`). k6 is needed only for the
performance test.

```bash
npm ci
```

```bash
npx playwright install chromium firefox
```

```bash
cp .env.example .env
```

The `.env` values are the public demo credentials that both sites publish themselves.

| Command                   | Runs                                          |
| ------------------------- | --------------------------------------------- |
| `npm test`                | Everything (71 tests)                         |
| `npm run test:ui`         | UI tests in Chromium and Firefox              |
| `npm run test:api`        | API tests                                     |
| `npm run test:a11y`       | Accessibility scans                           |
| `npm run test:smoke`      | Fast smoke subset, tagged `@smoke` (12 tests) |
| `npm run test:regression` | Full regression, tagged `@regression`         |
| `npm run test:perf`       | k6 load test (about 2 minutes)                |
| `npm run report`          | Opens the last HTML report                    |
| `npm run lint`            | ESLint                                        |
| `npm run typecheck`       | TypeScript, including the k6 script           |

To check that tests are stable, run them several times in a row:

```bash
npx playwright test --repeat-each=3
```

## CI/CD

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every push to `main` and every pull
request:

1. **Lint, format check and typecheck.** If this fails, no browser starts.
2. **Four test jobs in parallel**, one per Playwright project: `ui-chromium`, `ui-firefox`, `api`
   and `a11y`. A failure in one does not cancel the others, and the job name says which area broke.
3. **Merge.** Each job writes a blob report; one job merges them into a single HTML report with
   traces, screenshots and videos of failures. It runs even when tests fail, because that is when
   the report matters most.
4. **Publish.** On `main`, the merged report is deployed to
   [GitHub Pages](https://themohamedaber.github.io/qa-automation-portfolio/).

In CI, Playwright retries a failed test up to twice and records a trace on the first retry. Locally
there are no retries, so a flaky test shows up instead of being hidden.

[`.github/workflows/k6.yml`](.github/workflows/k6.yml) runs the load test only when started by
hand (Actions → k6 performance test → Run workflow), because it puts load on a shared public API.
Its HTML dashboard and JSON summary are uploaded as artifacts.

## Test strategy

### What is covered and why

**UI (SauceDemo).** The checkout journey is where a shop makes money, so it gets the deepest
coverage.

- **Login:** every user type from [`users.json`](test-data/users.json) (data-driven), the locked-out
  user, a wrong password and empty fields.
- **Inventory:** all four sort orders, adding and removing items, and the cart badge count.
- **Cart:** contents, removing items and continuing to shop.
- **Checkout:** the full happy path, each missing required field, and a **price check**. The expected
  item total, 8% tax and grand total are calculated independently in
  [`money.ts`](utils/money.ts) (in whole cents, to avoid floating-point errors) and compared with
  what the page shows.

**API (restful-booker).**

- Full CRUD (create, read, list, `PUT`, `PATCH`, delete), plus getting an auth token.
- Negative cases: an invalid token on each write method, a non-existent ID, and missing required
  fields.
- Every response is checked for its **status code**, its **schema** (strict zod schemas, so an
  unexpected extra field fails too) and its **response time**.
- Write tests also read the booking back afterwards, to prove that a rejected request really
  changed nothing.

**Accessibility.** Six page states are scanned against WCAG 2.1 A and AA plus axe best practices,
including two states that only exist after an action (a login error and the order overview). Only
serious and critical violations fail a test. Lower-impact ones appear as annotations in the
report, and the full axe JSON is attached to every test.

**Performance.** A small, realistic load profile with thresholds on p95 response time, error rate
and functional checks. See [Performance testing with k6](#performance-testing-with-k6).

### Design principles

- **Page Object Model with fixtures.** Locators live in page objects, and tests receive them as
  fixtures. A test never calls `new LoginPage()`.
- **Resilient locators.** Locators use roles (`getByRole('button', { name: 'Checkout' })`) and the
  site's `data-test` attributes, never long CSS chains.
- **No fixed waits.** Every assertion waits and retries on its own. ESLint treats
  `waitForTimeout` as an error, so a fixed wait can't be added by accident.
- **An independent source of truth.** Expected values come from test data or a calculation in the
  test, not from the page itself. Otherwise a bug could make the test agree with itself.
- **Tests own their data.** Each API test creates a uniquely named booking and deletes it
  afterwards, so tests never depend on each other or on other users of the public API.
- **Tests read like specifications**, for example _"removing the only product in the cart hides the
  badge"_.
- **Stability over speed.** Each suite was run 3 times in a row with no failures before being
  committed.

### What is deliberately not covered

- **Visual regression.** SauceDemo offers a `visual_user` built for this, but screenshot baselines
  need a fixed OS and fonts to stay stable. That's in [What I would add next](#what-i-would-add-next).
- **Stress and soak testing.** Pushing a shared public demo API to its breaking point would harm
  other people who use it.
- **Manual accessibility testing.** Automated scans find roughly a third to half of accessibility
  problems. Keyboard flow and screen reader announcements still need a person.

## Findings

Testing a system means reporting what it does, not hiding what it gets wrong. These are real
results from this project.

### API defects and quirks (restful-booker)

| Behaviour                                       | Expected           | Actual                                    | How the suite handles it                        |
| ----------------------------------------------- | ------------------ | ----------------------------------------- | ----------------------------------------------- |
| Creating a booking with missing required fields | `400 Bad Request`  | `500 Internal Server Error`               | **Defect.** Recorded with `test.fail()` (below) |
| Successful `DELETE`                             | `200` or `204`     | `201 Created`                             | Asserted as documented; comment in the test     |
| `PATCH` or `DELETE` on a non-existent ID        | `404 Not Found`    | `405 Method Not Allowed`                  | Asserted as observed; the test name says so     |
| `POST /auth` with wrong credentials             | `401 Unauthorized` | `200` with `{"reason":"Bad credentials"}` | Asserted as documented; comment in the test     |

`test.fail()` marks a test that is expected to fail because of a known bug. The suite stays green
while the bug exists, and that test turns red as soon as someone fixes it. That is the signal to
remove the marker.

### Accessibility (SauceDemo)

The latest scans found **no serious or critical violations** on any of the six page states, so no
accessibility test needed `test.fail()`. Older write-ups mention a critical problem with the label
of SauceDemo's sort dropdown. The current site passes that check, so the scans reflect the site as
it is today.

Lower-impact findings, reported but not enforced:

| Rule                   | Impact   | Where                                                | Why it matters                                                      |
| ---------------------- | -------- | ---------------------------------------------------- | ------------------------------------------------------------------- |
| `page-has-heading-one` | moderate | Every page                                           | Screen reader users often jump to the `<h1>` to find the main topic |
| `region`               | moderate | Login page (the logo is outside any landmark)        | Content outside landmarks is easy to miss when navigating by region |
| `aria-allowed-role`    | minor    | Login error message (`<h3>` with an unsuitable role) | A wrong role can make assistive technology announce it confusingly  |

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

## AI test case generator

[`tools/test-case-generator`](tools/test-case-generator) is a small CLI. You give it a GitHub
issue, and it sends the issue's title and body to Claude and writes structured test cases as both
JSON and Markdown.

```bash
npm run testgen -- https://github.com/owner/repo/issues/12
```

```bash
npm run testgen -- 12 --repo owner/repo
```

```bash
npm run testgen -- --file tools/test-case-generator/samples/issue-1-promo-code.json
```

It needs `ANTHROPIC_API_KEY` in `.env`. `GITHUB_TOKEN` is optional and only raises GitHub's rate
limit. Output goes to `tools/test-case-generator/output/`.

### How it works

1. **Fetch** the issue from the GitHub REST API, or read it from a local JSON file. Pull requests
   are rejected, because the issues endpoint returns those too.
2. **Generate** with Claude using **structured outputs**: a zod schema is sent with the request, so
   the response is guaranteed to be valid JSON with exactly the expected fields. There is no
   free-text parsing.
3. **Number and write.** The CLI assigns IDs itself (`TC-12-01`, `TC-12-02`, ...), so they are always
   unique and in order, then writes `<name>.json` and `<name>.md`.

Each test case has an **ID, title, preconditions, steps, expected result, priority**
(High/Medium/Low) and **type** (positive/negative/edge). The output also lists the
**assumptions** the model made where the issue was vague, so they can be reviewed instead of
being hidden inside the test cases.

### Safety and error handling

- **Never runs in CI.** No workflow calls it, and the CLI refuses to start when `CI` is set,
  because every run calls a paid API.
- **No secrets in the repo.** Keys are read from the environment or the gitignored `.env`.
- **The issue text is treated as untrusted data.** Anyone can write an issue, so the body is
  wrapped in tags and the model is told to ignore any instructions inside it (a defence against
  prompt injection).
- **Clear errors with distinct exit codes:** a missing or rejected API key, a bad issue reference,
  an issue that doesn't exist, GitHub rate limits, and an unusable model response (a refusal, a
  response that was cut off, or no test cases).

### Samples

[`samples/`](tools/test-case-generator/samples) contains two example issues for reviewers:

- [`issue-1-promo-code.json`](tools/test-case-generator/samples/issue-1-promo-code.json): a
  feature request for promo codes at checkout, with acceptance criteria.
- [`issue-2-booking-dates-bug.json`](tools/test-case-generator/samples/issue-2-booking-dates-bug.json):
  a bug report about the booking API accepting impossible dates.

> **Note:** their generated outputs are not committed yet. The example below shows the **output
> format**, written by hand. It is not real model output.

```json
{
  "source": {
    "title": "Feature: apply a promo code during checkout",
    "url": "https://github.com/..."
  },
  "model": "claude-opus-5-5",
  "generatedAt": "2026-12-13T12:00:00.000Z",
  "assumptions": ["<where the issue was vague, and what was assumed>"],
  "testCases": [
    {
      "id": "TC-1-01",
      "title": "<reads like a specification>",
      "preconditions": ["<state before the test>"],
      "steps": ["<one action per step>"],
      "expectedResult": "<observable outcome>",
      "priority": "High",
      "type": "positive"
    }
  ]
}
```

## What I would add next

- **Commit the generated sample outputs** for the two sample issues, so reviewers can read real
  results without running the tool.
- **Unit tests for the generator**, with a mocked Anthropic client, to cover the refusal,
  cut-off and empty-response paths without spending API credit.
- **Visual regression** with `toHaveScreenshot()`, run in the official Playwright Docker image so
  screenshots are identical on every machine, using SauceDemo's `visual_user` as the target.
- **Faster UI setup** by saving the logged-in browser state once (`storageState`) instead of logging
  in through the UI in every test.
- **Contract testing** (for example Pact) for the booking API, to catch breaking changes between
  a client and the API before deployment.
- **A scheduled nightly run** of the full suite, plus a weekly k6 run that keeps results over time,
  so performance trends become visible.
- **Generated test cases → Playwright test skeletons**, closing the loop from issue to automated
  test.
- **Mobile viewports** (Playwright device emulation) for the checkout flow.
