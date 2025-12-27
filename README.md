# Currency API — Local Mock

This workspace now includes a minimal mock Currency API (Node.js + Express) for local development and the existing frontend.

Quick start

1. Install dependencies:

```bash
npm install
```

2. Start the mock server:

```bash
npm start
```

The server listens on `http://localhost:3000` and exposes a simple docs page at `/docs`.

Notes
- For local testing the demo API key is `demo-key` and the frontend will send it automatically when loaded from `localhost`.
- The mock implements a small set of endpoints: `/symbols`, `/latest`, `/convert`, `/historical/:date`, `/timeseries`.
