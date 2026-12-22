# Development

```
backend/    FastAPI, SQLAlchemy 2, Alembic, unittest   (Python 3.13)
frontend/   React 19, TypeScript, Vite, TanStack Query, Vitest
e2e/        Playwright end-to-end tests against a running instance
Dockerfile  single image: builds the frontend, serves it and the API (/api) with uvicorn
```

## Backend

```bash
python3.13 -m venv .venv && .venv/bin/pip install -r backend/requirements-dev.txt
cd backend
export DATABASE_URL=sqlite:///./habits.db PUBLIC_URL=http://localhost:5173
../.venv/bin/alembic upgrade head
../.venv/bin/uvicorn app.web:application --reload --port 8000   # prints a setup token
```

Tests and checks:

```bash
../.venv/bin/python -m unittest discover -s tests -v
../.venv/bin/ruff check . && ../.venv/bin/ruff format --check .
```

Database changes: edit the models in `app/models/`, then `../.venv/bin/alembic revision --autogenerate -m "…"` and review the generated file in `alembic/versions/`. CI checks that the migrations match the models (`alembic check`).

## Frontend

```bash
cd frontend
npm ci
npm run dev      # http://localhost:5173, proxies /api to the backend on :8000
npm test         # Vitest
npm run lint
npm run build
```

`PUBLIC_URL` must be the address in the browser (`http://localhost:5173` with the Vite dev server), otherwise changes are rejected by the CSRF protection.

## End-to-end tests

Everything in one step, with the three instances and the login provider of CI (needs Podman or Docker; removes what it starts):

```bash
e2e/local.sh                              # Chromium and WebKit
e2e/local.sh chromium tests/week.spec.ts  # one browser, one file
```

By hand, step by step:

Against the built image (like CI):

```bash
docker build -t app:dev .
docker run -d --name app-e2e -p 8000:8000 -e PUBLIC_URL=http://localhost:8000 -e PUSH_ALLOWED_HOSTS=push.invalid app:dev
export E2E_SETUP_TOKEN=$(docker logs app-e2e 2>&1 | grep -E '^    [A-Za-z0-9_-]{20,}$' | tail -1 | tr -d ' ')
cd e2e && npm ci && npx playwright install chromium webkit
E2E_BASE_URL=http://localhost:8000 npx playwright test
```

`PUSH_ALLOWED_HOSTS=push.invalid` lets the reminder tests register stubbed push subscriptions (real delivery is covered by the backend tests with a mocked push service).

The first run creates the account through the setup page; later runs log in (`E2E_USERNAME`/`E2E_PASSWORD`, defaults in `e2e/global-setup.ts`).

The single-sign-on tests need Dex and a second instance without passwords (as in CI; `--network host` lets browser and backend reach Dex at the same `http://localhost:5556/dex`):

```bash
docker run -d --name dex --network host -v "$PWD/e2e/oidc/dex.yaml:/etc/dex/config.yaml:ro" \
  ghcr.io/dexidp/dex:v2.46.1 dex serve /etc/dex/config.yaml
oidc="-e OIDC_ISSUER=http://localhost:5556/dex -e OIDC_CLIENT_ID=pomale -e OIDC_CLIENT_SECRET=pomale-e2e-secret -e OIDC_LABEL=Dex"
docker run -d --name app-e2e --network host -e PUBLIC_URL=http://localhost:8000 -e PUSH_ALLOWED_HOSTS=push.invalid $oidc app:dev
docker run -d --name app-e2e-2 --network host -e PUBLIC_URL=http://localhost:8001 $oidc \
  -e PASSWORD_LOGIN=off -e OIDC_AUTO_CREATE=on app:dev \
  sh -c "alembic upgrade head && exec uvicorn app.web:application --host 0.0.0.0 --port 8001"
export E2E_SETUP_TOKEN_2=$(docker logs app-e2e-2 2>&1 | grep -E '^    [A-Za-z0-9_-]{20,}$' | tail -1 | tr -d ' ')
E2E_OIDC=1 E2E_BASE_URL=http://localhost:8000 E2E_BASE_URL_2=http://localhost:8001 npx playwright test
```

Without `E2E_OIDC=1` those tests are skipped. The backend unit tests use an in-process fake provider (`backend/tests/oidc_fake.py`).

## Conventions

- English for code, comments, docs and commit messages.
- Interface texts live only in `frontend/src/i18n/`: add a key to `en.ts`, then the same key to `de.ts` (the build fails otherwise). Components call `t('key', {param})`; plurals use `key_one`/`key_other` and a `count` parameter; dates use the formatters from `useI18n().format`. A test fails when German text appears in a component or a backend error code has no translation.
- API errors are raised as `AppError(status, "area.reason", "English message")` (`backend/app/errors.py`); the frontend translates by code.
- Styles live in `frontend/src/styles/` in five layers, icons in `frontend/src/components/Icons.tsx`; colours are only used through the roles of `theme.css`. See [design-language.md](design-language.md). The app icon is `frontend/src/app/icon.svg`; `node scripts/icons.mjs` in `frontend/` writes the files in `public/` (needs `rsvg-convert`).
- "Today" always comes from the account's time zone and day end (`app/services/timezones.py` with `day_service.today_in`, `frontend/src/lib/dates.ts` with `todayIn`), never from the server clock. Both sides use the same rule and must stay in sync.
- Every route that takes an ID must be listed in `backend/tests/test_isolation.py`; the test fails otherwise.
- API keys reach only the routes in `TOKEN_ROUTES` (`backend/app/services/token_service.py`); a new route is closed to keys until it is added there, and `tests/test_tokens.py` checks every route. The JSON export format is fixed by `backend/tests/fixtures/export_v1.json`: add fields, never rename or remove them.
- Every change on a day goes through the offline queue (`frontend/src/lib/sync-engine.ts`); the server never silently overwrites a newer state (409 with the server state instead).
