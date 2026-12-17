<div align="center">

<h1>runway</h1>

<p>
  Personal and venture financial ledger for burn-rate analysis, capital runway modeling, and 50/30/20 allocation audits in USD, EUR, and IDR.
</p>

<p>
  <a href="package.json"><img src="https://img.shields.io/badge/Version-2.0.0-09090B?style=flat-square" alt="Version 2.0.0" /></a>
  <a href="src/core/currency.js"><img src="https://img.shields.io/badge/Currencies-USD_%7C_EUR_%7C_IDR-10B981?style=flat-square" alt="USD EUR IDR" /></a>
  <a href="https://vite.dev/"><img src="https://img.shields.io/badge/Vite-6.0-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 6.0" /></a>
  <a href="#testing"><img src="https://img.shields.io/badge/node%3Atest-6_passed-16A34A?style=flat-square&logo=node.js&logoColor=white" alt="node:test 6 passed" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-15803D?style=flat-square" alt="License MIT" /></a>
</p>

<p>
  <a href="#features">Features</a> &middot;
  <a href="#financial-model">Financial Model</a> &middot;
  <a href="#tech-stack">Tech Stack</a> &middot;
  <a href="#quickstart">Quickstart</a> &middot;
  <a href="#testing">Testing</a> &middot;
  <a href="#project-structure">Project Structure</a> &middot;
  <a href="#license">License</a>
</p>

</div>

`runway` separates its financial engine (`src/core/`) from its presentation layer so the same zero-dependency ES modules power both an interactive browser ledger (`index.html`, `src/ui/ledgerView.js`) and a headless CLI simulation suite (`src/cli.js`).

## Features

- High-density dark grid interface built in `#09090B` / `#0D0D10` with `1px` structural borders (`#27272A`), `#FAFAFA` readouts, `#10B981` surplus indicators, `#F43F5E` deficit alerts, and `JetBrains Mono` (`tabular-nums`) for aligned numeric columns.
- Multi-currency engine (`src/core/currency.js`) supporting `USD`, `EUR`, and `IDR` formatting and live FX conversion across line items and totals.
- Four built-in presets in `src/core/scenarios.js` (`SURPLUS_USD`, `DEFICIT_USD`, `ACADEMIC_IDR`, and `CONTINENTAL_EUR`) for quick stress testing.
- Real-time calculation of monthly gross burn, daily burn velocity, net cashflow, operating margin, zero-income gross runway, deficit depletion net runway, and 50/30/20 allocation compliance (`src/core/runwayEngine.js`).
- Plaintext audit report generator (`src/core/exporter.js`) exporting structured `.TXT` summaries, plus a headless CLI runner (`npm run simulate`).

## Financial Model

Given monthly income inflow $I$, liquid cash reserve $R_0$, and $n$ categorized monthly expense items $E_1, E_2, \dots, E_n$:

### Gross Burn, Daily Velocity, and Net Cashflow

$$B_{\text{gross}} = \sum_{i=1}^{n} E_i, \qquad B_{\text{daily}} = \frac{B_{\text{gross}}}{30}$$

$$CF_{\text{net}} = I - B_{\text{gross}}, \qquad B_{\text{net}} = \max(0,\, B_{\text{gross}} - I)$$

### Runway Horizons (Months and Days)

1. **Zero-Income Gross Runway** measures how long post-cycle liquid capital $R_{\text{eff}} = R_0 + \max(0, CF_{\text{net}})$ sustains operating outflow if income drops to zero:

$$\text{Runway}_{\text{gross (months)}} = \frac{R_{\text{eff}}}{B_{\text{gross}}}, \qquad \text{Runway}_{\text{gross (days)}} = \text{round}\!\left(\frac{R_{\text{eff}}}{B_{\text{gross}}} \times 30\right)$$

2. **Deficit Depletion Net Runway** measures time until reserve $R_0$ is exhausted during a monthly deficit ($B_{\text{net}} > 0$):

$$\text{Runway}_{\text{net (months)}} = \begin{cases} \dfrac{R_0}{B_{\text{net}}} & \text{if } B_{\text{net}} > 0 \\[8pt] \infty \text{ (Self-Sustaining)} & \text{if } CF_{\text{net}} \ge 0 \end{cases}$$

### 50 / 30 / 20 Allocation Audit

Each expense maps to $\mathcal{B} \in \{\text{NEEDS}, \text{WANTS}, \text{SAVINGS}\}$, and positive net surplus is credited toward savings capacity:

$$\text{Share}_{\text{NEEDS}} = \frac{\sum_{E_i \in \text{NEEDS}} E_i}{I} \le 50\%, \qquad \text{Share}_{\text{WANTS}} = \frac{\sum_{E_i \in \text{WANTS}} E_i}{I} \le 30\%$$

$$\text{Share}_{\text{SAVINGS}} = \frac{\sum_{E_i \in \text{SAVINGS}} E_i + \max(0, CF_{\text{net}})}{I} \ge 20\%$$

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| Core Engine & CLI | Zero-dependency ES Modules (`src/core/`, `src/cli.js`) on Node.js |
| Web UI & Styling | Vanilla JavaScript DOM controller (`src/ui/ledgerView.js`), CSS3 (`src/styles/ledger.css`) |
| Build Tooling | Vite `6.0.0` |
| Testing & CI | Built-in Node test runner (`node --test`), GitHub Actions Pages workflow (`.github/workflows/deploy.yml`) |

## Quickstart

```bash
# 1. Clone and install dependencies
git clone https://github.com/4jeeh/runway.git
cd runway
npm install

# 2. Run automated verification tests
npm test

# 3. Run the headless CLI simulation suite
npm run simulate

# 4. Launch the interactive web ledger (http://localhost:5173)
npm run dev

# 5. Build and preview the production bundle
npm run build
npm run preview
```

## Testing

All six unit tests in `tests/runwayEngine.test.js` pass under Node's native test runner (`node --test tests/*.test.js`):

- Deterministic tabular currency formatting for `USD`, `EUR`, and `IDR`.
- Cross-currency FX conversion accuracy across `USD`, `EUR`, and `IDR`.
- Surplus scenario burn rate, gross runway, and 50/30/20 compliance.
- Deficit scenario net burn and reserve depletion runway.
- Duplicate category detection and bucket inference.
- Plaintext `.TXT` audit report structure and completeness.

## Project Structure

```text
runway/
├── .github/
│   └── workflows/
│       └── deploy.yml              # GitHub Actions test, build, and Pages workflow
├── src/
│   ├── core/
│   │   ├── currency.js             # Multi-currency formatter and FX converter (USD, EUR, IDR)
│   │   ├── runwayEngine.js         # Burn rate, runway (months/days), and 50/30/20 solver
│   │   ├── scenarios.js            # Surplus, deficit, IDR, and EUR presets
│   │   └── exporter.js             # Plaintext .TXT audit report generator
│   ├── ui/
│   │   └── ledgerView.js           # Interactive DOM controller and FX state binding
│   ├── styles/
│   │   └── ledger.css              # Dark grid theme and tabular-nums rules
│   ├── cli.js                      # Headless CLI simulation runner
│   └── main.js                     # Browser entry point
├── tests/
│   └── runwayEngine.test.js        # Automated node:test suite (6 test cases)
├── index.html                      # Web ledger layout
├── package.json                    # Scripts and Vite configuration
├── vite.config.js
├── LICENSE                         # MIT License
└── README.md
```

## License

Released under the [MIT License](LICENSE).
