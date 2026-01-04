# Product Requirements Document: Wedding Album Design System
**Version 2.0 (Professional Specification)**
**Status:** DRAFT
**Date:** 2026-01-03

---

## 1. Executive Summary

### 1.1 Project Vision
To build the industry-standard **layout-first design engine** for professional wedding photographers. This project is a **rapid-execution initiative** driven by a single developer backed by the Antigravity AI. We are prioritizing speed, code efficiency, and leveraging modern AI-coding capabilities to produce a result that rivals large teams.

### 1.2 Execution Context
*   **Builder**: Single Developer + Antigravity AI.
*   **Timeline**: Immediate execution.
*   **Philosophy**: "Code is the spec." We define requirements to guide the AI, not to create bureaucracy.
*   **Goal**: Reach "Alpha 1" (Exportable PDF) in the shortest possible time.

---

## 2. Glossary & Definitions

| Term | Definition |
| :--- | :--- |
| **Spread** | A single unit of design consisting of two facing pages (Left/Verso and Right/Recto). |
| **Gutter** | The central fold area of a spread. Critical safety zone where no essential visual elements (faces) should be placed. |
| **Bleed** | The area outside the final trim line (usually 0.125" to 0.25"). Elements extending to the edge of the page must extend *past* the trim line into the bleed. |
| **Safe Zone** | The inner area of the page where text and faces are guaranteed safe from trimming. Usually 0.5" from any edge. |
| **Opening** | A specific geometric container for an image. Also called a "Frame" or "Drop Zone". |
| **Hero Image** | An image tagged as high-importance (5 stars), necessitating prominent placement (e.g., full-page or large aspect). |
| **Outtake** | An image technically flawed or repetitive, available but hidden by default. |
| **Cut-line** | The physical line where the paper will be trimmed. |
| **DPI** | Dots Per Inch. The system operates strictly at 300 DPI for export, though canvas rendering works in logical vector units. |

---

## 3. User Personas

### 3.1 "Sarah the Scale Scaler" (Studio Owner)
*   **Behavior**: Batches designs on Mondays. Uploads 3 weddings at once.
*   **Needs**:
    *   "One-click draft": Wants the AI to lay out 40 spreads instantly.
    *   "Global Style": Applies "Minimal White" style to the whole album.
    *   **Critical Requirement**: Exporting files named exactly `Smith_Wedding_001.jpg` to match her lab's upload requirement.

### 3.2 "Mike the Perfectionist" (Retoucher)
*   **Behavior**: Obsesses over alignment. Will zoom into 400% to ensure the gap between two frames is exactly 10mm.
*   **Needs**:
    *   Snap-to-grid.
    *   Manual nudge (keyboard arrows moving objects by 1px or 0.1mm).
    *   "Edit in Photoshop" round-trip capability (future).
    *   **Critical Requirement**: Color accuracy. The hex code #FFFFFF on screen must export as CMYK 0,0,0,0 (or paper white).

---

## 4. Functional Requirements (FR)

### 4.1 System Core & Canvas

**FR-CORE-001: Vector-Based Rendering**
*   The Canvas MUST render elements using vector primitives locally.
*   Raster images MUST be downsampled for display (proxy images) but linked to original high-res assets for export.
*   **Constraint**: Canvas operations (pan, zoom) MUST run at 60fps.

**FR-CORE-002: Spread Geometry Model**
*   The system MUST define a Spread as a coordinate space containing `[PageLeft, PageRight, Spine, BleedTop, BleedBottom, BleedLeft, BleedRight]`.
*   Users MUST be able to define custom dimensions (e.g., "12x12 inch Square", "14x10 inch Landscape").
*   The system MUST visualize:
    *   **Trim Line** (Red dashed line).
    *   **Safe Zone** (Blue dashed guide).
    *   **Gutter Shadow** (Visual overlay simulating the physical fold).

**FR-CORE-003: Multi-Select & Batch Manipulation**
*   Users MUST be able to select multiple frames via:
    *   Marquee drag (Rubber band).
    *   Shift+Click.
    *   Ctrl/Cmd+A (Select All on Spread, NOT Album).
*   Actions on selection:
    *   Align (Top/Bottom/Left/Right/Center).
    *   Distribute (Horizontal/Vertical spacing).
    *   Match Width/Height.

### 4.2 Image Management (The Asset Bin)

**FR-IMG-001: High-Volume Handling**
*   The Asset Bin MUST support 2,000+ images per project without DOM virtualization lag.
*   Images MUST be sortable by:
    *   Time Capture (EXIF Date/Time).
    *   Filename.
    *   Rating (Star).
    *   Usage Status (Used/Unused).

**FR-IMG-002: Live Usage Tracking**
*   The Bin MUST visually indicate if an image is currently placed on any spread.
*   "Used" indicators MUST show the count (e.g., "x2" if used twice).
*   Clicking an image in the Bin MUST highlight the spreads where it is used in the Timeline.

**FR-IMG-003: Grouping/Stacks**
*   The system (via CV) MUST detect "Bursts" (series of widely similar photos taken milliseconds apart).
*   Bursts MUST be collapsed into a single "Stack" in the UI to reduce clutter.
*   User MUST be able to expand a stack and choose the "Key Image".

### 4.3 Layout Engine & Constraints

**FR-LAY-001: Non-Destructive Framing**
*   An Image Frame acts as a viewport (mask) for the Image.
*   **Pan/Zoom**: Users can drag the image *within* the frame.
    *   Constraint: The image MUST NOT be dragged such that the frame has empty whitespace (voids), unless explicitly allowed (e.g., "Fit" mode vs "Fill" mode).
*   **Rotation**: Frames can be rotated. Images inside frames can be rotated independently.

**FR-LAY-002: Dynamic Constraints (The Magnet System)**
*   **Snap-to-Edge**: Images dragged near the edge of the page MUST snap to the Safe Line or the Bleed Line (user preference).
*   **Gap Management**: When two images are adjacent, dragging the shared edge MUST resize *both* images to maintain the set Gap (e.g., 5mm).

**FR-LAY-003: Layout Swapping**
*   The user MUST be able to select a spread and cycle through "Valid Layouts" for the current number of images.
*   *Example*: A spread has 4 images. User presses 'L'. System calculates all valid 4-image permutations (Grid, 1 Big 3 Small, Mosaic) and applies the next one.
*   Positions of images MUST be preserved based on "Prominence Ranking" (largest slot gets highest rated image).

### 4.4 Computer Vision & Automation

**FR-AI-001: Smart Face Centering**
*   When an image is placed in a Frame, the default crop MUST be centered on the largest detected face cluster.
*   If faces are cut off by the Frame boundary, the system MUST display a "Headless Warning" icon.

**FR-AI-002: "Magic Fill"**
*   User selects 10 images in the bin and drags them to a blank spread.
*   System MUST:
    1.  Analyze orientation (5 Landscape, 5 Portrait).
    2.  Select a layout template that fits 10 images with minimal cropping.
    3.  Place images, grouping them by time-similarity if possible.

**FR-AI-003: Semantic Pairing**
*   The system MUST suggest pairs of images that work well together (e.g., "Detail Shot of Ring" + "Wide Shot of Venue").
*   This is based on CV scene classification.

### 4.5 Export & Output

**FR-EXP-001: Print-Ready PDF**
*   Output MUST be PDF/X-4 compliant (Standard for professional printing).
*   Images MUST be resampled to 300 DPI.
    *   If an image effective PPI < 200 (due to zooming), a warning MUST be logged.
*   Color Profile: Embedded sRGB or converted to CMYK (SWOP Coated) based on lab settings.

**FR-EXP-002: Lab Specifications Database**
*   The system MUST store presets for major labs (e.g., GraphiStudio, WHCC, Miller's).
    *   Preset includes: Exact trim variance, bleed requirement, color profile, file naming convention.

---

## 5. Non-Functional Requirements (NFR)

### 5.1 Performance
*   **NFR-PERF-01**: Cold load time of a project with 1000 images < 5 seconds.
*   **NFR-PERF-02**: Zoom/Pan operations MUST maintain 60 FPS on mid-range hardware (MacBook Air M1 equivalent).
*   **NFR-PERF-03**: PDF Generation for a 40-spread album MUST complete in under 120 seconds.

### 5.2 Reliability
*   **NFR-REL-01**: Auto-save MUST occur every 30 seconds or after every destructive action.
*   **NFR-REL-02**: The system MUST function offline (PWA capabilities) for editing, syncing logic when connection restores.

### 5.3 Security & Data
*   **NFR-SEC-01**: Original high-res images are Read-Only. The system NEVER modifies the source bitstreams.
*   **NFR-SEC-02**: Project files (JSON) MUST be versioned.

---

## 6. User Interface Specifications

### 6.1 The "Stage" (Main Canvas)
*   **Background**: Neutral Grey (#E5E5E5).
*   **Shadows**: Deep drop shadow spread (#000000 40% opacity) to lift the album off the background.
*   **View Modes**:
    *   *Spread View*: Focus on one spread.
    *   *Bird's Eye View*: Grid of all spreads (thumbnails). Sortable via drag-and-drop.

### 6.2 The "Timeline" (Spread Strip)
*   Located at bottom of screen.
*   Horizontal scrollable strip of small spread previews.
*   Indicators for: "Empty", "Completed", "Warning" (Pre-flight check errors).

### 6.3 Interactions & Gestures
*   **Mouse Wheel**: Vertical Scroll (Bin) / Zoom (Canvas - if Ctrl held).
*   **Space + Drag**: Pan Canvas.
*   **Alt + Drag Object**: Duplicate Object.
*   **Shift + Rotate**: Snap rotation to 45-degree increments.
*   **Double Click Image**: Enter "Crop Mode" (Image dims outside the frame, clear inside).

---

## 7. Data Models (Abstract)

### 7.1 The Project Entity
```json
{
  "id": "uuid",
  "meta": { "lab": "WHCC", "size": "12x12", "unit": "inch" },
  "assets": { "id_1": { "src": "url", "cv_data": {...} } },
  "spreads": [ "spread_1", "spread_2" ]
}
```

### 7.2 The Spread Entity
```json
{
  "id": "uuid",
  "elements": [
    {
      "type": "frame",
      "rect": { "x": 0.5, "y": 0.5, "w": 4, "h": 6 },
      "rotation": 0,
      "content": {
        "assetId": "id_1",
        "transform": { "scale": 1.2, "panX": 10, "panY": 20 }
      }
    }
  ]
}
```

---

## 8. Integration & Ecosystem

### 8.1 Lab API
*   Future scope: Direct API push to Print Labs (FTP/HTTPs upload).
*   Currently: Export to local filesystem.

### 8.2 Lightroom Plugin
*   Future scope: A plugin to "Export to [System Name]" directly from LR.

---

## 9. Appendix A: Supported Standard Sizes
*   12 x 12 inch (Square) - *Most Popular*
*   10 x 10 inch (Square)
*   8 x 8 inch (Parent Album)
*   14 x 10 inch (Horizontal)
*   10 x 14 inch (Vertical)
*   16 x 12 inch (Horizontal Grand)
