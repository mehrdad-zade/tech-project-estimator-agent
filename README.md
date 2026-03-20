# Estimate Agent

AI-powered project estimation tool built with React, Express, Claude claude-sonnet-4-5, and Azure Blob Storage.

## Features

- 💬 **Chat** — Conversational AI (Claude claude-sonnet-4-5) that asks clarifying questions before estimating
- 🏗️ **Architecture** — Auto-generated Mermaid diagrams rendered as interactive HTML
- 📦 **Deliverables** — Components categorized by type (Frontend, Backend, Security, Networking, etc.)
- ✅ **Tasks** — Detailed tasks per deliverable with complexity and hour estimates
- 📊 **Effort Estimates** — Hour breakdown with optional QA/BSA/PM allocation percentages
- 💾 **Azure Blob Storage** — Save and load projects as `.md` files from Blob Storage
- 🔒 **Secure** — API keys are server-side environment variables, never exposed to the browser

## Setup

### 1. Install dependencies

```bash
npm run install:all
```

### 2. Configure environment

```bash
cp backend/.env.example backend/.env
# Edit backend/.env with your keys
```

Required variables:

| Variable | Description |
|---|---|
| `ANTHROPIC_API_KEY` | Anthropic API key from [console.anthropic.com](https://console.anthropic.com) |
| `AZURE_STORAGE_CONNECTION_STRING` | Azure Storage SAS connection string (see below) |
| `AZURE_STORAGE_CONTAINER_NAME` | Blob container name (default: `estimate-projects`) |

#### Getting the Azure Storage connection string

1. Open [portal.azure.com](https://portal.azure.com) and navigate to your **Storage Account** (`yourstorageaccount`).
2. In the left menu, under **Security + networking**, click **Shared access signature**.
3. Configure the SAS options exactly as follows:

   | Setting | Value |
   |---|---|
   | **Allowed services** | ✅ Blob (minimum; tick others if needed) |
   | **Allowed resource types** | ✅ Service &nbsp;✅ Container &nbsp;✅ Object ← **all three required** |
   | **Allowed permissions** | ✅ Read, Write, Delete, List, Add, Create |
   | **Allowed protocols** | HTTPS only |
   | **Start / Expiry** | Set an expiry far enough in the future (e.g. 1 year) |

4. Click **Generate SAS and connection string**.
5. Copy the **Connection string** field (starts with `BlobEndpoint=https://...;SharedAccessSignature=...`).
6. Paste it as the value of `AZURE_STORAGE_CONNECTION_STRING` in `backend/.env`.

### 3. Run locally

```bash
chmod +x dev.sh
./dev.sh
```

- Frontend: [http://localhost:5173](http://localhost:5173)
- Backend: [http://localhost:3001](http://localhost:3001)

## Deploy to Azure App Service
Github workflow has automated CICD triggered by code commits.
The Express server serves the React SPA from `frontend/dist` in production.

### Important: Azure App Service Authentication (Easy Auth) & CORS
If you enable **App Service Authentication (Easy Auth)** to secure your web app, Azure's built-in CSRF protection will block `POST` requests (like saving a project) with a `403 Forbidden` error unless CORS is configured correctly.

To fix this, you must explicitly add your App Service's own URL to the CORS allowed origins and enable credentials:

1. Go to your App Service in the Azure Portal.
2. Under **API**, select **CORS**.
3. Add your exact App Service URL to **Allowed Origins** (e.g., `https://your-app-name.azurewebsites.net`).
4. **Crucial:** Check the box for **Enable Access-Control-Allow-Credentials**.
5. Click **Save**.

## How It Works

1. User describes the project in the **Chat** tab
2. Claude asks clarifying questions about scope, users, integrations, compliance, and infrastructure
3. Once enough context is gathered, Claude returns:
   - A **Mermaid architecture diagram** (rendered live)
   - **Deliverable components** categorized (Frontend, Backend, Auth, Security, Networking, etc.)
   - **Tasks** per deliverable with complexity ratings
   - **Effort estimates** in hours (small: 4–16h, medium: 16–80h, large: 80–200h+)
   - **Teams involved** with size and velocity
   - **Client delivery process** as a markdown plan
4. User configures **QA / BSA / PM allocation** percentages — totals recalculate instantly
5. Project is **saved to Azure Blob Storage** as a `.md` file and can be reloaded later

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, TypeScript, Tailwind CSS |
| State | Zustand (persisted to localStorage) |
| Data fetching | React Query (TanStack Query) |
| Diagrams | Mermaid.js |
| Markdown | react-markdown + remark-gfm |
| Backend | Node.js, Express, TypeScript |
| AI | Anthropic Claude claude-sonnet-4-5 (`@anthropic-ai/sdk`) |
| Storage | Azure Blob Storage (`@azure/storage-blob`) |
| Security | Helmet, CORS, rate limiting |

## Azure Deployment Architecture

The entire monorepo is deployed as a **single zip** to one **Azure Web App** (Node.js 24 on Linux). Express serves both the REST API and the pre-built React SPA as static files — no separate frontend hosting needed. Mermaid diagrams are rendered client-side via CDN.

```
  DEPLOY                                  RUNTIME
  ──────                                  ───────

  estimate-agent/             ┌─────────────────────────────────────────────────────┐
  ├─ backend/dist/   ─────►   │               Azure Resource Group                  │
  ├─ frontend/dist/  ─────►   │                                                     │
  ├─ node_modules/   ─────►   │  ┌──────────────────────────────────────────────┐  │
  └─ backend/                 │  │            App Service Plan (B1+)             │  │
       node_modules/  ──zip─► │  │                                              │  │
                      deploy  │  │  ┌────────────────────────────────────────┐  │  │
                              │  │  │     Web App  (node backend/dist/index.js) │  │  │
                              │  │  │     port: process.env.PORT             │  │  │
                              │  │  │                                        │  │  │
                              │  │  │  GET  /              ─────────────────────────────► frontend/dist/index.html
                              │  │  │  GET  /assets/*      ─────────────────────────────► frontend/dist/assets/*
                              │  │  │  POST /api/chat      ──────────────────────────────► Anthropic Claude API
                              │  │  │  GET  /api/blob/*    ──────────────────────────────► Azure Blob Storage
                              │  │  │  GET  /api/health    ──► { status: "ok" }        │  │
                              │  │  │                                        │  │  │
                              │  │  │  App Settings:                        │  │  │
                              │  │  │  ANTHROPIC_API_KEY                    │  │  │
                              │  │  │  AZURE_STORAGE_CONNECTION_STRING      │  │  │
                              │  │  │  AZURE_STORAGE_CONTAINER_NAME         │  │  │
                              │  │  │  NODE_ENV=production                  │  │  │
                              │  │  └────────────────────────────────────┘  │  │
                              │  └──────────────────────────────────────────┘  │
                              │                                                 │
                              │  ┌───────────────────────────────────────────┐ │
                              │  │  Storage Account  (General Purpose v2 LRS)│ │
                              │  │  └─ Blob Container: estimate-projects/    │ │
                              │  │       project-abc.md                      │ │
                              │  │       project-xyz.md                      │ │
                              │  └───────────────────────────────────────────┘ │
                              │                                                 │
                              │  ┌───────────────────────────────────────────┐ │
                              │  │  Application Insights  (optional)         │ │
                              │  │  Logs · Alerts · Performance tracing      │ │
                              │  └───────────────────────────────────────────┘ │
                              └─────────────────────────────────────────────────┘

  BROWSER REQUEST FLOW
  ────────────────────
  Browser ──HTTPS──► Web App
    │  GET /           → Express static → frontend/dist/index.html  (SPA shell)
    │  GET /assets/*   → Express static → frontend/dist/assets/*    (JS/CSS chunks)
    │  POST /api/chat  → Express route  → Anthropic Claude API      (server-side key)
    └  GET /api/blob/* → Express route  → Azure Blob Storage        (server-side key)

  Browser ──HTTPS──► cdn.jsdelivr.net   (Mermaid JS — loaded client-side, not bundled)
```

### Required Azure Resources

| Resource | SKU / Notes |
|---|---|
| **App Service Plan** | B1 minimum; scale up to P1v3 for production load |
| **App Service** | Linux, Node.js 24 LTS, startup command: `node backend/dist/index.js` |
| **Storage Account** | LRS, General Purpose v2; one Blob container (`estimate-projects` by default) |
| **Application Insights** *(optional)* | Connected to App Service for request tracing and error alerts |
