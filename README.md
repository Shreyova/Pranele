<div align="center">

<img src="frontend/public/pranele-mark.svg" width="96" alt="Pranele logo" />

<h1>Pranele PMS</h1>

**Front desk, bookings, billing and housekeeping for small hotels, resorts and homestays.**

Prana (ಪ್ರಾಣ – life) + Nele (ನೆಲೆ – abode) = Pranele - The Abode Of Life.

Pranele is an open-source, AI-native operating system for small hotels, resorts, and vacation rentals, with an optional companion app for tour and taxi operators as well as Beckn/ONDC NDTS support (coming soon). It is built for small-hotels and vacation rentals: simple to set up, works in local languages, and has no per room/user subscription and no lock-in.

[![CI](https://github.com/Shreyova/pranele-pms/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Shreyova/pranele-pms/actions/workflows/ci.yml)
[![License: AGPL 3.0](https://img.shields.io/badge/license-AGPL--3.0-2563eb)](license.txt)
[![Frappe 16](https://img.shields.io/badge/Frappe-16-2563eb)](https://github.com/frappe/frappe)

[**Screens**](#screens) · [**Install**](#install) · [**Development**](#development) · [**Contributing**](CONTRIBUTING.md)

</div>

![The Today page of Pranele PMS: arrivals, departures, rooms ready, money collected, what needs attention and occupancy](docs/screenshots/pranele/today.png)

## What this repository is

Pranele PMS is a Frappe v16 app with a React, Vite and Tailwind frontend in `frontend/`, served at `/pranele`. The Python app is named `kamra` in code and commands, after the [open-source project it is based on](#built-on).

> **Status:** Early stage. Live with the first lodges in Karnataka since December 2026.

## Screens

The picture above is **Today**, the page the front desk starts from: who is arriving and leaving, which rooms are ready, what has been collected and what needs attention. All pictures show a sample hotel with made-up guests.

**Room plan:** every room and stay on one page. Drag across empty nights to book, or drag a stay to move it.

![The Room plan: two weeks of stays for each room, grouped by room type](docs/screenshots/pranele/room-plan.png)

**Room board:** each room's guest, cleaning status and next arrival, floor by floor.

![The Room board: a card for each room with its guest, cleaning status and next step](docs/screenshots/pranele/room-board.png)

## What it does

- **Front desk:** Today page, room plan, walk-ins, check-in and check-out, and online check-in by link.
- **Bookings:** individual and group bookings, a booking page for your own website, and channel managers.
- **Billing:** guest bills with GST, tills, invoices by email, and a daily close.
- **Housekeeping:** room board, cleaning tasks, laundry, and lost and found.
- **Restaurant and events:** restaurant billing, kitchen display, halls and banquets.
- **Revenue and reports:** rate calendar, vouchers, dashboards and reports.
- **AI assistant:** Ask Pranele answers questions and helps with desk work, within each person's own access.
- **Many hotels on one site:** guests, companies, travel agents and guest files stay with their own hotel, and support access is logged.

## Install

On a Frappe 16 bench:

```bash
bench get-app payments --branch version-16
bench get-app https://github.com/Shreyova/pranele-pms --branch main
bench --site your-site install-app kamra
```

Then open `/pranele`, sign in as Administrator with the password you set, and finish the setup. On a shared site with several hotels, set `kamra_strict_property_scope = 1` in the site config.

On Frappe Cloud, add this repository to the bench group on the `main` branch, deploy, then install `kamra` on the site.

## Development

```bash
bench init --frappe-branch v16.50.0 frappe-bench && cd frappe-bench
bench get-app payments --branch version-16
bench get-app https://github.com/Shreyova/pranele-pms --branch main
bench new-site pms.localhost --admin-password admin
bench --site pms.localhost install-app kamra
bench serve --port 8000
cd apps/kamra/frontend && npm install && npm run dev   # hot-reload UI on :5173
```

Pull requests target `main`. The `develop` and `upstream-main` branches are upstream's. More in [CONTRIBUTING.md](CONTRIBUTING.md), [AGENTS.md](AGENTS.md) and [docs-dev.md](docs-dev.md).

### Syncing with upstream

Upstream changes come in through a `sync/upstream-YYYY-MM-DD` branch, preferably from a release tag, rebuilt, checked and merged by pull request. Urgent security fixes can come in between releases.

```bash
git remote add upstream https://github.com/Kamra-PMS/kamra-pms.git
git fetch upstream --tags
```

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and follow the [code of conduct](CODE_OF_CONDUCT.md).

## Security

Please report security problems privately, not in a public issue. See [SECURITY.md](SECURITY.md).

## Built on

- [Kamra PMS](https://github.com/Kamra-PMS/kamra-pms)
- [Frappe Framework](https://github.com/frappe/frappe)

We are grateful to both communities for their open work. Pranele is an independent project, not affiliated with or endorsed by either. The Kamra name and mark belong to the Kamra project; see [TRADEMARK.md](TRADEMARK.md).

## License

[AGPL 3.0](license.txt). Code from Kamra PMS was released under [Apache-2.0](license-kamra-apache-2.0.txt); that licence and the original copyright notices are kept.

## About

Pranele is built by [Shreyova](https://shreyova.com), from Western Ghats, Karnataka. We build open, fair technology for small-town India.

*Atithi devo bhava: the guest is god.*
