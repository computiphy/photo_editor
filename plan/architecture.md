# Technical Architecture: Wedding Album Design System
**Version 2.0 (Professional Specification)**
**Status:** DRAFT
**Date:** 2026-01-03

---

## 1. System Overview

### 1.1 Architectural Pattern
The system follows a **Hybrid Distributed Architecture**:
*   **Client (Frontend)**: Thick Client ("Fat Client"). The Layout Engine, Constraint Solver, and Renderer run entirely in the browser (WASM/JS). This ensures zero-latency interaction.
*   **Server (Backend)**: Stateless API for persistence, authentication, and heavy lifting (PDF generation).
*   **Worker (Async)**: Python-based Computer Vision cluster for image analysis.

### 1.2 System Context Diagram (C4 Level 1)

```mermaid
graph TB
    User[Professional Editor]
    System[Wedding Album Designer]
    Lab[Print Lab (e.g. WHCC)]
    Auth[Auth0 / Firebase]
    Storage[S3/Cloud Storage]

    User -->|Interacts via| System
    System -->|Authenticates| Auth
    System -->|Stores Assets| Storage
    System -->|Exports PDF| User
    User -->|Uploads PDF| Lab
```

---

## 2. Container Architecture (C4 Level 2)

```mermaid
graph TB
    subgraph "Browser"
        UI[React App]
        Engine[Layout Engine (TS/WASM)]
        Store[Zustand/Redux State]
        UI --> Store
        Engine --> Store
    end

    subgraph "API Server (Node.js/FastAPI)"
        API[REST API Gateway]
        AuthGuard[Auth Middleware]
    end

    subgraph "CV Worker Cluster (Python)"
        Queue[Redis Queue]
        CV_Service[OpenCV/MediaPipe Worker]
        SAM_Service[SAM Segmentation Worker]
    end

    subgraph "Data Persistence"
        DB[(PostgreSQL)]
        Blob[(S3 Bucket)]
    end

    UI -->|HTTPS/JSON| API
    UI -->|Direct Upload| Blob
    API --> DB
    API --> Queue
    Queue --> CV_Service
    CV_Service --> DB
```

---

## 3. Frontend Architecture (The "Editor Core")

### 3.1 Tech Stack
*   **Framework**: React 19 (Concurrent Mode).
*   **Canvas Library**: **Fabric.js v6** (Beta) or **Konva**. Reasons: Scenegraph capabilities, hit detection, SVG parsing.
*   **State Management**: **Zustand** + **Immer**.
    *   *Why*: Redux is too verbose for rapid canvas updates; Zustand is atomic. Immer allows mutable syntax for complex nested updates.
*   **Math**: `gl-matrix` for 2D affine transformations.

### 3.2 State Shape (Store Definition)

The entire application state must be serializable to JSON.

```typescript
interface RootState {
  project: {
    id: string;
    settings: {
      trimSize: [width, height]; // in mm
      bleed: number; // in mm
      safeMargin: number; // in mm
    };
  };
  
  // Normalized Entities using "Database in Frontend" pattern
  assets: {
    byId: Record<string, Asset>;
    allIds: string[];
  };
  
  spreads: {
    byId: Record<string, Spread>;
    order: string[]; // Array of Spread IDs
  };
  
  layers: {
    byId: Record<string, LayerPrimitive>;
  };
  
  ui: {
    selection: string[]; // Layer IDs
    zoom: number;
    pan: [x, y];
    activeTool: 'move' | 'crop' | 'hand';
  };
  
  history: {
    past: Action[];
    future: Action[];
  };
}
```

### 3.3 The "Layout Engine" Class
Logic is strictly separated from React components.

*   `LayoutEngine.validate(spread: Spread): Diagnostic[]`
*   `LayoutEngine.autoArrange(assets: Asset[], box: Rect): LayoutProposal`
*   `LayoutEngine.snap(rect: Rect, guides: Guide[]): Rect`

---

## 4. Backend Architecture

### 4.1 REST API Specification (OpenAPI Subset)

**Projects Resource**
*   `GET /v1/projects` (List recent)
*   `POST /v1/projects` (Create new)
*   `GET /v1/projects/{id}` (Full load)

**Assets Resource**
*   `POST /v1/projects/{id}/assets/sign-url`
    *   Returns: `{ uploadUrl: string, assetId: string }`
    *   *Security*: Client uploads directly to S3/GCS. Server never sees the raw bytes during upload.
*   `POST /v1/assets/{id}/process`
    *   Trigger: Called by client webhook after S3 upload completes.
    *   Action: Enqueues job to Redis.

**Export Resource**
*   `POST /v1/projects/{id}/export`
    *   Payload: Full JSON State (Snapshot).
    *   Action: Server spawns Headless Browser (Puppeteer/Playwright) or PDFKit generator to render at 300 DPI.

### 4.2 Database Schema (PostgreSQL)

**Tables**:
1.  **Projects**: `id, user_id, name, created_at, updated_at, settings_json`
2.  **Spreads**: `id, project_id, sequence_index, json_data`
3.  **Assets**: `id, project_id, s3_key, cv_tags (JSONB), width, height, mime_type`

*   *Note*: We store Spreads as discrete rows to allow "per-spread locking" in collaborative future modes.

---

## 5. Computer Vision (CV) Pipeline Details

### 5.1 Worker Implementation
*   **Language**: Python 3.11.
*   **Communication**: Redis (BullMQ).
*   **Libraries**:
    *   `opencv-python-headless`: For blur detection (Laplacian variance), histogram calculation.
    *   `mediapipe`: For `FaceDetection` (BlazeFace). Extremely fast (sub-50ms CPU).
    *   `segment-anything`: Served via TorchServe or ONNX Runtime for "Remove Background".

### 5.2 Metadata Schema (CV Output)
This data is calculated async and appended to the Asset.

```json
{
  "cv_analysis": {
    "faces": [
      { "box": [0.4, 0.2, 0.1, 0.1], "confidence": 0.98 }
    ],
    "quality_score": 0.85, // 0-1 (Blur/Exposure)
    "dominant_colors": ["#AABBCC", "#112233"],
    "embedding_vector": [0.12, 0.98, ...] // For semantic similarity search
  }
}
```

---

## 6. Security & Infrastructure

### 6.1 Authentication
*   JWT (JSON Web Tokens).
*   Claims: `sub` (User ID), `plan` (Pro/Free).

### 6.2 Data Isolation
*   Row-Level Security (RLS) in PostgreSQL is NOT required if application logic isolates by `user_id`, but recommended for depth.
*   S3 Buckets: Private. Pre-signed URLs for Get/Put operations. Time-limited (e.g., 1 hour).

### 6.3 PDF Rendering Security
*   The PDF Generator is a "Sandbox". It must not access the wider network.
*   It only fetches assets from signed S3 URLs.

---

## 7. Development Workflows
*   **Solo-Dev + AI Protocol**:
    *   **Architecture**: Monorepo (Turborepo) for easy mental contextualizing.
    *   **Coding**: User directs high-level intent; Antigravity AI implements files/functions.
    *   **CI/CD**: Local verification. No complex enterprise pipelines.
    *   **Stack Choices**: Chosen for "Developer Velocity" (Vite, React, Tailwind) rather than enterprise compliance.
