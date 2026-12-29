# Self-hosting Kamra

Own your PMS end to end. Ways to install:

| Method | Effort | Best for |
| --- | --- | --- |
| [Bench install](/self-hosting/bench) | Classic Frappe bench | Your own server, or teams already running Frappe / ERPNext |
| [Frappe Cloud Marketplace](/self-hosting/frappe-cloud) | Point and click | Managed Frappe hosting, no server |

Every feature is included - there is no paid edition to upgrade to.

Want company books or HR on the same Frappe site? That is optional -
see [ERPNext and Frappe HR](/self-hosting/erpnext-hr) (Marketplace and
own-server steps).

## Server requirements

| | Minimum | Recommended (20+ rooms, POS) |
| --- | --- | --- |
| CPU | 2 vCPU | 4 vCPU |
| RAM | 4 GB | 8 GB |
| Disk | 40 GB SSD | 80 GB SSD |
| OS | Ubuntu 22.04/24.04 LTS | - |

Measured on our own servers: a full single-property stack (database,
cache, workers, web) idles around 600 MB of RAM - 4 GB leaves comfortable
headroom for busy days.

**Also needed:** a domain or subdomain (`pms.yourhotel.com`) pointed at
the server; ports 80/443 open; SSL via Let's Encrypt.

::: tip Rather not run a server?
Install from the [Frappe Cloud Marketplace](/self-hosting/frappe-cloud) -
Frappe hosts, backs up and updates it - and add our
[implementation](https://kamrapms.com/implementation/) if you want
migration and training done for you. You can export everything and move
to self-hosting any time; that's the point of open source.
:::

## After install - production checklist

1. **Create your property** - sign in at `/kamra` as `Administrator` with
   the admin password you chose at install - there is **no default** -
   then open **`/kamra/setup`** (rooms, room types, rates).
2. **Staff users & roles** - Hotel Admin / Front Desk / Revenue / Finance /
   Housekeeping; roles decide what each person sees.
3. **Email** - [set up SMTP](/self-hosting/email) for confirmations,
   invoices and briefings.
4. **Payments** - add gateway keys in the payments app (e.g. Razorpay
   Settings); turn off test mode.
5. **Scheduler** - turn it on with `bench --site <site> enable-scheduler`;
   night audit runs at 03:00 site time and housekeeping SLAs escalate every 15 min.
6. **Backups** - `bench backup --with-files` on cron to off-site storage.
7. **Security** - `developer_mode 0`, strong admin password, HTTPS only.
8. **AI (optional)** - [bring your own model](/ai-and-mcp) or Connect Claude
   over MCP; then optionally Connect HeyKoala WhatsApp from Marketplace.
9. **MariaDB 11.6.2 or later** - turn `innodb_snapshot_isolation` off
   (`--innodb-snapshot-isolation=OFF`, or `innodb_snapshot_isolation = OFF`
   under `[mysqld]`). It is on by default from 11.6.2, and two bookings at
   the same moment then fail with error 1020.

## Updating

**Back up first, or stop:**

```bash
bench --site pms.yourhotel.com backup --with-files   # required
cd frappe-bench/apps/kamra && git pull
bench --site pms.yourhotel.com migrate
bench build && bench restart
```

Wrapper that aborts if the backup fails:
`./apps/kamra/deploy/update-bench.sh pms.yourhotel.com`, from the bench
folder.

Run the eval harness after any update - deterministic checks over money,
tax and availability logic:

```bash
bench --site pms.yourhotel.com console
>>> from kamra.scripts.eval_harness import execute; execute()
```

### Going back (downgrade)

No in-app downgrade control - System Health never rolls the site back.
From the bench folder, back up, then check out the version you left:

```bash
bench --site <site> backup --with-files
git -C apps/kamra fetch --tags && git -C apps/kamra checkout <version>
bench --site <site> migrate && bench build --app kamra && bench restart
```

Migrations are forward-biased: if the older code disagrees with a newer
database, restore the backup taken at the start of the upgrade.

<!-- Modified by Shreyova and contributors for Pranele PMS. See NOTICE. -->
