# LocalMart

LocalMart is a neighbourhood shopping demo for Vellore. Shoppers can describe what they need, compare products at nearby stores and place a simulated order. The expanded sample catalogue contains **320 products across 20 fictional stores**.

> “I need something to charge my phone under 500 rupees.”

In the expanded demo, that request can surface a ₹399 car charger and a ₹199 USB-C cable. The ₹599 wall charger falls outside the budget. The server checks list prices before ranking, so a checkout discount cannot turn an over-budget item into a search match.

[Quick start](#quick-start) · [Search and voice](#search-and-voice) · [Persistent catalogue](#persistent-catalogue) · [Tests](#tests)

## How it works

```mermaid
flowchart TD
    UI["React storefront and Leaflet map"] -->|Requests| API["Express API · 4000"]
    API -->|Products, users and orders| DB[("MongoDB")]
    API -->|Recorded audio| Voice["Whisper · 8002"]
    Voice -->|Editable transcript| API
    API -->|Ask Gemini only| Gemini["Gemini API"]
    Gemini -->|Phrase and constraints| API
    API -->|Query and eligible products| Search["MiniLM and FAISS · 8001"]
    Search -->|Ranked product IDs| API
```

| Feature | Implementation |
| --- | --- |
| Store discovery | Browse a list or map and filter by distance, rating or discount. |
| Smart search | Express parses supported price and distance constraints. A local Python service ranks eligible products by meaning. |
| Ask Gemini | Gemini can translate Hindi or Hinglish into an English search phrase and extract constraints. A local parser handles supported patterns if Gemini is unavailable. |
| Voice search | Record up to 15 seconds, review the transcript, then choose a search mode. Whisper runs locally. Ask Gemini sends the query text to Google. |
| Checkout | The server calculates totals and updates stock inside a MongoDB transaction. A failed line rolls back earlier deductions. |
| Administration | Admins can add stores and products, change stock and advance orders through packing and delivery. |

### Search design

[Express](localMart/backend/src/app.js) selects active, in-stock products and applies [price and distance rules](localMart/backend/src/intent.js). The [Python service](localMart/ai-service/search_service.py) encodes product names, descriptions and tags with all-MiniLM-L6-v2 through ONNX Runtime. It normalizes the vectors and uses FAISS IndexFlatIP for exact cosine similarity search.

Name matches, word overlap and category rules refine the ranking. For example, the placement preparation filter favours interview and coding materials over stationery. The service returns up to 24 hits. It caches the last candidate set in memory and rebuilds the index when the input documents change. This design suits the demo catalogue. Repeatedly changing filters can trigger extra encoding work.

## Quick start

Use Node.js 22.12+ or 24 LTS with npm. The commands below use Windows PowerShell and start at the repository root. Run each command separately. Internet access is needed for dependencies, the first database download and map tiles.

```powershell
Set-Location .\localMart\frontend
npm.cmd ci
npm.cmd run build
Set-Location ..\backend
npm.cmd ci --include=dev
npm.cmd run demo
```

Open [LocalMart](http://127.0.0.1:4000). Express serves the built frontend. This mode starts a temporary MongoDB replica set with **6 stores and 24 products**. It requires no Atlas account or Gemini key. Changes disappear when the demo stops.

Try searching for **Milk bread**, adding it to the bag and checking out with a fictional address. To test admin actions, sign out and use the temporary demo account `admin@localmart.test` with password `local-demo-123`. Use this account only in the local demo.

Keep the terminal running. Press Ctrl+C to stop it before switching to persistent mode or running backend tests.

## Search and voice

Keyword search works without Python. For semantic search and voice, use 64-bit Python 3.12. Open a second terminal at the repository root.

```powershell
Set-Location .\localMart\ai-service
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m pip check
.\.venv\Scripts\python.exe search_service.py
```

Check [search health](http://127.0.0.1:8001/health). An initial indexed count of zero is normal. After a search, the count reflects the most recent candidate set.

For voice, open a third terminal at the repository root.

```powershell
Set-Location .\localMart\ai-service
.\.venv\Scripts\python.exe voice.py
```

Wait for port 8002, then use Chrome or Edge on localhost and allow microphone access. The first launch downloads the multilingual Whisper base model. Both Python services run on CPU. Check the transcript, especially numbers and mixed-language phrases, before submitting it.

## Persistent catalogue

For the expanded demo, use a dedicated MongoDB Atlas database. Stop the temporary demo first. From a fresh terminal at the repository root, after completing the build and npm installs above, create the local configuration once.

```powershell
Set-Location .\localMart\backend
Copy-Item .env.example .env -NoClobber
```

Edit the local `.env` file. Keep credentials out of Git, screenshots and frontend code.

| Variable | Value |
| --- | --- |
| DB_CONNECT | Atlas SRV connection string with the database name `localmart`. Allow access from your current IP. |
| JWT_KEY | Random secret of at least 32 characters. |
| ADMIN_PASSWORD | Unique password of at least 12 characters for the initial admin account. |
| GEMINI_API_KEY | Optional server-side key for Ask Gemini. Provider quotas and billing depend on your account. |
| PORT | Defaults to 4000. |

**Only on a new, empty demo database**, run the seed command once. Skip it for an existing seeded database.

```powershell
npm.cmd run seed
```

Preview the catalogue expansion. Confirm the database name and expected counts before applying it.

```powershell
node expand-catalog.js
```

Starting with the original seed, the preview should show 14 additional stores and 296 additional products. To insert them, run the following once.

```powershell
node expand-catalog.js --apply
```

Start the persistent server from the backend directory. On later launches, skip setup and seeding.

```powershell
npm.cmd start
```

Open [LocalMart](http://localhost:4000). Start the Python services as described above. The persistent admin uses `admin@localmart.test` and your configured seed password.

## Tests

From the repository root, with port 4000 available and dependencies installed, run the following checks.

```powershell
Set-Location .\localMart\frontend
npm.cmd run lint
npm.cmd run build
Set-Location ..\backend
npm.cmd test
```

The [backend integration test](localMart/backend/test.js) uses a temporary database. It checks role enforcement, order ownership, server-calculated totals and rollback. Two customers compete for the last unit. One order should succeed with HTTP 201 and the other should receive HTTP 409.

### Manual checks with the expanded catalogue

| Try | Check |
| --- | --- |
| Smart search · “I am feeling cold” | Warm clothing ranks ahead of unrelated cold drinks. |
| Smart search · “Healthy breakfast under 100 rupees” | Every list price is below ₹100. Breakfast relevance is based on product descriptions and categories. |
| Ask Gemini · “Mujhe 500 rupaye ke andar phone charger chahiye” | Inspect the interpreted phrase, price limit and whether local fallback was used. |
| Voice search · “I want to prepare for placements” | Review the text, then search for interview and coding books. |

## Scope

LocalMart simulates orders and fulfilment. It does not collect payments or dispatch deliveries. Search results depend on available stock, tags and phrasing. The local fallback understands a limited set of Hinglish patterns. Distances supplied by the browser support discovery and are unsuitable for enforcing delivery eligibility.
