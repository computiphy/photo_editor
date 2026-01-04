# Detailed Execution Plan & Work Breakdown Structure (WBS)
**Version 2.0 (Professional Specification)**
**Status:** DRAFT
**Date:** 2026-01-03

---

## 1. Execution Strategy

### 1.1 Methodology: AI-Driven Rapid Build
*   **No Sprints**: We work in **Sessions**. A session is a continuous coding block where we solve a specific module.
*   **Role**:
    *   **User**: Architect, Reviewer, "User".
    *   **Antigravity AI**: Lead Developer, Refactorer, Technical Writer.
*   **Philosophy**: "Build logic first, UI second." We ensure the math works (unit tests) before making it pretty.

---

## 2. Phase 1: Core Foundation (The minimal layout engine)
**Goal**: A functional "Canvas" where proper spreads can be rendered, and images moved around.

### Session 1.1: Project Skeleton & Data Structures
*   **Task 1.1.1**: Initialize Monorepo (Turborepo, React, Typescript, ESLint).
*   **Task 1.1.2**: Implement `Spread` and `Frame` JSON schemas (Zod).
*   **Task 1.1.3**: Set up Zustand store with Immer.
*   **Task 1.1.4**: Unit Test: `GeometryUtils.ts` (coordinate conversions mm <-> px).
*   **Outcome**: We can run a test script that generates a valid "Spread" JSON object.

### Session 1.2: The Canvas Renderer (Fabric.js/Konva)
*   **Task 1.2.1**: Implement `CanvasView` component.
*   **Task 1.2.2**: Render "Paper" rects (Left/Right pages) with visual Gutter shadow.
*   **Task 1.2.3**: Implement `ZoomPanHandler` (Mouse wheel zoom, Space+Drag pan).
*   **Outcome**: We can launch the dev server and see a blank album spread that pans/zooms smoothly.

### Session 1.3: Frame Primitives
*   **Task 1.3.1**: Create `FrameObject` class (extending Fabric.Rect).
*   **Task 1.3.2**: Implement "Drop Zone" logic (highlight frame when dragging file).
*   **Task 1.3.3**: Implement Image Clipping (Masking). The image must stay inside the frame.
*   **Task 1.3.4**: Implement "Crop Tool" (Double click to enter edit mode, PAN image inside frame).

### Session 1.4: Persistence & Export v1
*   **Task 1.4.1**: LocalStorage auto-save adapter.
*   **Task 1.4.2**: `ExportService`: Generate a high-res Canvas blob.
*   **Task 1.4.3**: PDF generation using `jspdf` (Client-side draft).
*   **Milestone**: "Alpha 1" - You can visit the localhost, design a spread, and get a PDF.

---

## 3. Phase 2: Asset Management & "Smart" Backend
**Goal**: Handle hundreds of images efficiently.

### Session 2.1: The Asset Bin (UI)
*   **Task 2.1.1**: Build `VirtualGrid` component (react-window).
*   **Task 2.1.2**: Implement file intake (HTML5 Drag & Drop API).
*   **Task 2.1.3**: Local thumbnail generation (WebWorker based `OffscreenCanvas`).

### Session 2.2: The Backend & S3
*   **Task 2.2.1**: Set up Node.js API + PostgreSQL.
*   **Task 2.2.2**: Implement Signed URL flow for direct S3 uploads.
*   **Task 2.2.3**: Webhook listener for "Upload Complete".

### Session 2.3: CV Worker Infrastructure
*   **Task 2.3.1**: Dockerize Python environment (OpenCV).
*   **Task 2.3.2**: Setup Redis + BullMQ.
*   **Task 2.3.3**: Implement basic `FaceDetection` job.
*   **Outcome**: Uploaded images show a "Face Count" badge in the UI.

---

## 4. Phase 3: Layout Engine
**Goal**: The system helps organize the content.

### Session 3.1: Geometric Constraints
*   **Task 3.1.1**: Implement `SnapEngine`.
*   **Task 3.1.2**: Visual Guides (appear when dragging near center/edges).
*   **Task 3.1.3**: `GapConstraint`: When resizing adjacent frames, maintain established gap.

### Session 3.2: Auto-Layout Logic
*   **Task 3.2.1**: Create `LayoutCatalog` (Library of JSON templates for 1..10 photos).
*   **Task 3.2.2**: Implement `AutoFill(frames: Frame[], layout: Template)`.
*   **Task 3.2.3**: "Shuffle" button logic.

---

## 5. Phase 4: AI & Refinement
**Goal**: Professional polish.

### Session 4.1: SAM Integration (Segment Anything)
*   **Task 4.1.1**: Deploy SAM Model (or connect to API).
*   **Task 4.1.2**: UI Action "Remove Background".
*   **Task 4.1.3**: Convert bitmap mask to SVG path for the editor.

### Session 4.2: Editorial Intelligence
*   **Task 4.2.1**: "Story Grouping" (Cluster assets by timestamp).
*   **Task 4.2.2**: "Hero Detection" (Prioritize sharp, smiling faces).

---

## 6. Testing Strategy
*   **Interactive Testing**: We test as we build.
*   **Critical Path Tests**: Unit tests ONLY for the geometry engine (math is hard to eyeball).
*   **No Fluff**: We skip integration tests that just slow us down.

## 7. Risk Management
*   **Risk**: Getting stuck in "Architecture Astronaut" mode.
*   **Mitigation**: Bias towards action. If a fancy layout algorithm is too hard, we hardcode the first 5 templates and move on.
*   **Risk**: Token limits/Context Window.
*   **Mitigation**: Keep files small and modular. Antigravity handles small files better than monoliths.
