# Local frontend and database integration

Use Python 3.13 with the packages in `backend/requirements.txt` and the frontend lockfile. The verified local setup used system Python on Windows. The pre-existing backend virtual environment did not contain pytest.

## Start the application

From the project root, start FastAPI in one PowerShell window.

```powershell
Set-Location backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

In a second window, start the frontend from the project root.

```powershell
Set-Location frontend
npm.cmd run dev -- --host 127.0.0.1 --port 5187 --strictPort
```

Open [AgriNexus](http://127.0.0.1:5187/). Leave `VITE_API_BASE_URL` empty for the Vite proxy. For a deployed site, proxy `/api` and `/health` to FastAPI and enable WebSocket upgrades on `/api/v1/ws/`. A separate API origin requires a matching CORS configuration.

## Storage and authentication

- FastAPI reads `backend/.env`. SQLite paths are resolved relative to the backend. The default is `backend/data/market/market_data.db`. Back up the database before deploying schema changes. Startup creates missing tables and adds missing columns, including the optional primary crop.
- Set a private random `JWT_SECRET` of at least 32 characters and use the same value for all workers. Without one, each process generates an ephemeral key. Do not commit this file. Existing tokens from the previous implementation need a fresh sign-in.
- Private endpoints take a bearer token. The API ignores caller-supplied identity headers. Checks for account ownership include history, conversations and field-specific irrigation. Signing out removes the browser session. Resetting a password invalidates prior access and recovery tokens.
- The history page lists the last 100 signed-in analysis summaries. Uploaded files are excluded. It cannot reconstruct predictions made before activity recording was added.
- The irrigation advisor needs a real field, active planting and coordinates. Previous automatically generated records have been left in place to avoid deleting user data.

## Password recovery

Configure `FRONTEND_URL` with the trusted frontend origin, `SMTP_HOST`, `SMTP_PORT` (default 587), and `SMTP_FROM`. Set `SMTP_USERNAME` and `SMTP_PASSWORD` if the server requires authentication. Mail uses STARTTLS. Restart FastAPI after configuration. The request endpoint returns 503 when mail is unconfigured. An accepted request does not guarantee delivery. Reset links expire after 15 minutes.

## Verification

The [readiness endpoint](http://127.0.0.1:5187/health/ready) returns 503 if the database or a required model is unavailable. The separate `/health` endpoint reports process liveness.

Run `python -m pytest -q` from `backend`. Tests use a temporary application database and test signing key. The weather and OSM contract tests use fixtures so connectivity does not determine their assertions. Live provider coverage, SMTP delivery and camera hardware need separate verification. From `frontend`, run `npm.cmd run build` and `npm.cmd run lint`.
