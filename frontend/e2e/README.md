# Click-through tests

A real Chrome signs in as front desk staff and works the screens: check-in, check-out and payments. After the clicks, each test reads the booking and the bill back from the server.

| File | What it clicks through |
| --- | --- |
| `check-in.spec.ts` | An arrival with ID, room and signed card; opening the till and paying at check-in; closing the popup halfway; a walk-in |
| `check-out.spec.ts` | Paying and leaving in one press; a minibar charge and a split payment; a closed till |
| `payments.spec.ts` | A card payment on the bill; a UPI payment and its reference; the bill on a phone; giving back what was overpaid; an advance before arrival |

GitHub runs them on every pull request (**Click-through tests** in `ci.yml`). If one fails there, the report with screenshots is attached to the run.

## Run them yourself

You need a bench with a test site, and Google Chrome.

```bash
# in the bench folder: the site must allow tests, and answer on localhost:8000
bench --site test.localhost set-config allow_tests true
bench use test.localhost
bench --site test.localhost execute kamra.scripts.seed_click_tests.execute
bench serve --port 8000

# in apps/kamra/frontend
npm run e2e                         # all of them
npm run e2e -- check-out --headed   # one file, and watch it
```

The site shows the last built frontend, so run `bench build --app kamra` after you change a screen, and leave `kamra/public/frontend` out of your commit.

Run the seed line again before each run. It rebuilds **Click Test Hotel** from scratch and leaves the rest of the site alone. `BASE_URL` points the tests at another address.
