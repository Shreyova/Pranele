<div align="center">

<img src="frontend/public/pranele-mark.svg" width="96" alt="Pranele logo" />

<h1>Pranele PMS</h1>

**Front desk, bookings, billing and housekeeping for small hotels, resorts and vacation rentals.**

Prana (ಪ್ರಾಣ – life) + Nele (ನೆಲೆ – abode) = Pranele - The Abode Of Life.

Pranele is an open-source, AI-native operating system for small hotels, resorts, and vacation rentals, with an optional companion app for tour and taxi operators as well as Beckn/ONDC NDTS support (coming soon). It is built for small hotels and vacation rentals across the world: simple to set up, works in local languages, and has no per-room/user subscription and no lock-in.

[![CI](https://github.com/Shreyova/Pranele/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Shreyova/Pranele/actions/workflows/ci.yml)
[![License: AGPL 3.0](https://img.shields.io/badge/license-AGPL--3.0-2563eb)](license.txt)
[![Frappe 16](https://img.shields.io/badge/Frappe-16-2563eb)](https://github.com/frappe/frappe)

[**Screens**](#screens) · [**Install**](#install) · [**Development**](#development) · [**Contributing**](CONTRIBUTING.md)

</div>

![The Today page of Pranele PMS: arrivals, departures, rooms ready, money collected, what needs attention and occupancy](docs/screenshots/pranele/today.png)

## What this repository is

Pranele PMS is a Frappe v16 app with a React, Vite and Tailwind frontend in `frontend/`, served at `/pranele`. In code and commands the app is called `kamra`.

> **Status:** Early stage. Live with the hotels and vacation rentals in India since December 2026.

## Screens

The picture above is **Today**, the page the front desk starts from: who is arriving and leaving, which rooms are ready, what has been collected and what needs attention. All pictures show a sample hotel with made-up guests.

**Room plan:** every room and stay on one page. Drag across empty nights to book, or drag a stay to move it.

![The Room plan: two weeks of stays for each room, grouped by room type](docs/screenshots/pranele/room-plan.png)

**Room board:** each room's guest, cleaning status and next arrival, floor by floor.

![The Room board: a card for each room with its guest, cleaning status and next step](docs/screenshots/pranele/room-board.png)

### Dark mode

Every person can switch to dark mode for their own screen.

![The Today page in dark mode](docs/screenshots/pranele/today-dark.png)

| Room plan | Room board |
| --- | --- |
| ![The Room plan in dark mode](docs/screenshots/pranele/room-plan-dark.png) | ![The Room board in dark mode](docs/screenshots/pranele/room-board-dark.png) |

### On a phone

The same pages work in a phone's browser.

| Today | Arrivals | Room plan | Room board |
| --- | --- | --- | --- |
| ![Today on a phone](docs/screenshots/pranele/today-phone.png) | ![Arrivals on a phone](docs/screenshots/pranele/arrivals-phone.png) | ![The Room plan on a phone](docs/screenshots/pranele/room-plan-phone.png) | ![The Room board on a phone](docs/screenshots/pranele/room-board-phone.png) |

## What it does

- **Front desk:** Today page, room plan, walk-ins, check-in and check-out, and online check-in by link.
- **Bookings:** individual and group bookings, a booking page for your own website, and channel managers.
- **Billing:** guest bills with GST, tills, invoices by email, and a daily close.
- **Housekeeping:** room board, cleaning tasks, laundry, and lost and found.
- **Restaurant and events:** restaurant billing, kitchen display, halls and banquets.
- **Revenue and reports:** rate calendar, vouchers, dashboards and reports.
- **AI assistant:** Ask Pranele AI agent answers questions and helps with desk work, within each person's own access.
- **Many hotels on one site:** Manage multiple hotels and vacation rentals from single site. Data of guests, companies, travel agents, and guest files stay isolated at the hotel/vacation rental level.

See the [roadmap](docs/roadmap.md) for what is planned.

## Install

On a Frappe 16 bench:

```bash
bench get-app payments --branch version-16
bench get-app https://github.com/Shreyova/Pranele --branch main
bench --site your-site install-app kamra
```

Then open `/pranele`, sign in as Administrator with the password you set, and finish the setup. On a shared site with several hotels, set `kamra_strict_property_scope = 1` in the site config.

On Frappe Cloud, add this repository to the bench group on the `main` branch, deploy, then install `kamra` on the site.

## Development

```bash
bench init --frappe-branch v16.55.0 frappe-bench && cd frappe-bench
bench get-app payments --branch version-16
bench get-app https://github.com/Shreyova/Pranele --branch main
bench new-site pms.localhost --admin-password admin
bench --site pms.localhost install-app kamra
bench serve --port 8000
cd apps/kamra/frontend && npm install && npm run dev   # hot-reload UI on :5173
```

Pull requests target `main`. The `develop` and `upstream-main` branches are upstream's. More in [CONTRIBUTING.md](CONTRIBUTING.md), [AGENTS.md](AGENTS.md) and [docs-dev.md](docs-dev.md).

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and follow the [code of conduct](CODE_OF_CONDUCT.md).
We welcome developers and industry leaders to take part in our community discussions at https://shreyova.discourse.group to improve Pranele.

## Security

Please report security problems privately, not in a public issue. See [SECURITY.md](SECURITY.md).

## Built on

- [Kamra PMS](https://github.com/Kamra-PMS/kamra-pms)
- [Frappe Framework](https://github.com/frappe/frappe)

We are grateful to the Frappe, Kamra PMS, Beckn and ONDC communities, whose open work gives Pranele its foundation. Pranele is an independent project with its own name and brand, and is not affiliated with or endorsed by Frappe, Kamra PMS, Beckn/ONDC.

## License

[AGPL 3.0](license.txt). Code from the Kamra project it is built on stays under [Apache-2.0](license-apache-2.0.txt), and the original copyright notices are kept. See [NOTICE](NOTICE).

## About

Pranele is built by [Shreyova](https://shreyova.com). A gift of Bharat Ganarajya to humanity, built with love, care, and an unwavering commitment to the common good.

*Atithi devo bhava: the guest is god.*

<!-- Modified by Shreyova and contributors for Pranele PMS. See NOTICE. -->
