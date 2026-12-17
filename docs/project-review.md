# AgriNexus AI project review

Reviewed 17 December 2026. This is a repository review with local checks. It does not certify field accuracy or live provider availability.

## How the application fits together

- React 19 and Vite serve the landing page and farm application. `frontend/src/App.tsx` defines routes. Context providers coordinate authentication, location, selected farm, health and copilot state. `frontend/src/services/api.ts` and the TypeScript types form the client contract.
- FastAPI mounts prediction, authentication, farmer, image and live analysis routes through `backend/app/api/v1/router.py`. It also registers weather, market, calendar, decision, risk, alert, action plan and assistant routers in `backend/app/main.py`. Check actual paths when changing the client because the routers use different prefixes.
- The model registry searches the configured directory, root models, Notebook/models and backend/models in order for each file. Seven tracked artifacts support eight status entries because pest recognition has separate visual and environmental models. A local override can therefore change one predictor independently of the others.
- The agriculture services combine crop profiles, soil, season, weather and sowing constraints. The intelligence layer and service modules turn inputs into recommendations and plans. Evaluate these final decisions separately from classifier accuracy.
- SQLAlchemy manages application data. SQLite is the default. Alembic and startup schema edits coexist. Market forecasting depends on historical observations. Calendar reference data and external provider results should remain distinguishable to users.

## Recommended release sequence

| Priority | Evidence | Change and acceptance check |
| --- | --- | --- |
| High | `frontend/src/pages/HistoryPage.tsx:7` renders five fixed items with relative dates and an active-session label. | Show an empty state until real activity occurs. Verify a new account sees no results and a prediction appears only for its owner. |
| High | `frontend/src/pages/ForgotPasswordPage.tsx:10` only updates component state. The auth router implements registration, login and profile retrieval. | Hide recovery until implemented or connect a complete recovery flow. Test delivery, expiry and single use. |
| High | `backend/requirements.txt` omits SQLAlchemy, python-multipart, requests and Alembic. See database/connection.py, api/v1/disease.py, application imports and alembic/env.py. | Declare direct runtime and migration dependencies. In a clean environment install, migrate, import the app, submit an upload and run tests. |
| High | `backend/app/main.py:28-40` logs startup failures and continues. The health route at line 140 always reports healthy at the top level even when model details show degradation. | Separate liveness from readiness. Test unavailable storage and a missing model. Return a failing readiness status for required dependencies and identify unavailable optional features. |
| Medium | `backend/app/database/connection.py` creates tables on import and swallows errors. Startup invokes creation again. Only one Alembic revision is tracked. | Move schema changes into migrations. Compare a fresh database and an upgraded database against ORM metadata. |
| Medium | `frontend/src/hooks/usePageContext.ts:36,56` calls context hooks in try blocks. | Call hooks at the top level with explicit optional context handling. Test navigation with and without a selected farm. |
| Medium | `frontend/src/context/AuthContext.tsx:60` clears credentials on any hydration error. Location and recent locations use browser-wide keys in LocationContext. | Distinguish temporary connectivity failures from rejected credentials. Test logout and account switching on a shared device. |
| Medium | The production build emits a 1,325,648-byte JS entry. App.tsx imports pages eagerly. | Split by route and measure initial transfer and startup on a low-end mobile device. |

## Model evidence and limitations

These figures come from the README model table. No training run was reproduced.

- Irrigation reports three-hour MAE of 0.000519 versus 0.000311 for carrying the current reading forward. The learned forecast has about 67% higher error. Compare both across unseen sites and seasons before preferring the model.
- Visual pest identification reports 29.51% top-1 accuracy. The 96% environmental score measures another task. Keep the tasks separate in the interface and test uncertain image handling.
- Soil carbon uses European data with spatial group splits. Regional holdouts within Europe do not establish accuracy on Indian farms. Validate against local laboratory results.
- Disease accuracy is reported in-domain. Evaluate actual phone images by lighting, device and crop. For crop and fertilizer, report results on held-out farms and regions. For yield, retain chronological validation and report errors by crop and unit.
- Record artifact hashes, training package versions, feature order, data versions and evaluation splits together. Check that the deployed files correspond to the reported metrics.

## Local verification

- Frontend production build passed. Oxlint exited 1 with two hook errors and 167 warnings.
- System Python 3.13.5 ran the backend suite against a temporary SQLite database. The backend virtual environment lacked pytest. The full run took 443.82 seconds with 525 passes, eight failures and 882 warnings.
- The weather and market tool test passed independently with network access after DNS failed in the sandbox. The Pune supplier lookup still returned zero shops on retry. Use fixtures for deterministic tests and separate live provider checks.
- Four farming assistant tests failed. An exact crop rotation query matched a drought question. Other assertions showed a short response, empty results and a missing conversation match. Verify knowledge base fixtures, retrieval ranking and context handling before relying on answers.
- The rice suitability test scored 73 against a minimum of 80. Pin date, season and soil inputs before investigating weights. The empty market forecast returned HTTP 400 where the test expects 200. Agree on the empty-data contract before changing either side.
- Targeted retries are separate from the full suite. No browser walkthrough, fresh dependency installation or independent model benchmarking was performed.

## Regression checks to add

The frontend package has build and lint scripts but no test script. Start with browser tests for account recovery, history, farm switching and failed API calls. Add a clean-install job, migration tests, model loading checks and contract tests for representative prediction responses. Keep provider-dependent checks separate from deterministic tests.
