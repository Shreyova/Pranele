# Self-hosting Kamra

Own your PMS end to end with a classic bench install.

## Prerequisites

**Server**

- Ubuntu 22.04/24.04 LTS (or another Linux that Frappe supports)
- 2 vCPU / 4 GB RAM minimum, 4 vCPU / 8 GB recommended
- 40 GB disk (the database grows with folios and audit history)
- A domain or subdomain (e.g. `pms.yourhotel.com`) pointed at the server
- Ports 80/443 open; SSL via Let's Encrypt (certbot)

**Software**

- Python **3.14** (Frappe v16 requirement) · Node **≥ 20** + yarn
- MariaDB **10.6+ / 11.x** (utf8mb4) · Redis or Valkey (RESP-compatible)
- wkhtmltopdf (invoice PDFs) · nginx + supervisor (production)

**Accounts / keys (optional but typical)**

- SMTP credentials for email ([email setup](email-setup.md))
- Razorpay/Stripe keys for payment links (configure in the payments app)
- An LLM API key on your side if you connect an AI agent (BYOK — Kamra
  never proxies or marks up model calls)

## Install

```bash
pip install frappe-bench
bench init --frappe-branch v16.55.0 frappe-bench && cd frappe-bench
bench get-app payments --branch version-16
bench get-app kamra https://github.com/Shreyova/Pranele --branch main
bench new-site pms.yourhotel.com --admin-password <strong-password>
bench --site pms.yourhotel.com install-app kamra
sudo bench setup production $(whoami)   # nginx + supervisor + SSL
```

## After install — production checklist

1. **Create your property** — log in at `/kamra` as `Administrator` (or
   `admin@example.com`) with the `--admin-password` you chose — there is
   no default — then Admin → *New Property*, or connect an AI agent and
   say "onboard my hotel".
2. **Roles & users** — create staff users; see `kamra/scripts/seed_users.py`
   for the role model (Hotel Admin / Front Desk / Revenue / Finance /
   Housekeeping).
3. **Agent access** — run `kamra.scripts.seed_rbac_v2` to create the agent
   user + API keys; connect via [MCP](../mcp/kamra_mcp.py). Regenerate keys
   per deployment; never reuse dev keys.
4. **Email** — [set up outgoing email](email-setup.md) for confirmations,
   invoices and briefings.
5. **Payments** — add gateway keys in the payments app's settings (e.g.
   *Razorpay Settings*), then enable per-property *Payment Gateway
   Settings* (turn **off** test mode).
6. **Scheduler** — ensure `bench --site <site> enable-scheduler`; the night
   audit runs at 03:00 site time.
7. **Backups** — `bench --site <site> set-config backup_limit 10` and wire
   `bench backup --with-files` to cron/off-site storage. It's your data —
   that's the point.
8. **Security** — `developer_mode 0`, `ignore_csrf 0` (production default),
   strong admin password, and HTTPS only.

## Updating

**Rule: no backup, no update.** Every update takes a full backup first
(`bench backup --with-files`). If the backup fails, stop — do not
migrate.

```bash
bench --site pms.yourhotel.com backup --with-files   # required; stop if it fails
cd frappe-bench/apps/kamra && git pull
bench --site pms.yourhotel.com migrate
bench build && bench restart
```

**Frappe v16.55.0 or later is required** (the CVE-2026-137550 security fix
and the sign-in hook single sign-on uses). On an existing bench, check `bench version` and move
Frappe to v16.55.0 or later **before** you update Kamra, because Kamra
now requires it. The wrapper below stops if Frappe is older.

Or use the wrapper that refuses to continue without a successful backup:

```bash
# from the frappe-bench folder
./apps/kamra/deploy/update-bench.sh pms.yourhotel.com
```

The eval harness (`kamra/scripts/eval_harness.py`) can be run via
`bench console` after any update — 12 checks on money, tax and
availability logic.

<!-- Modified by Shreyova and contributors for Pranele PMS. See NOTICE. -->
