import { saveAs } from 'file-saver'
import { useEffect, useState } from 'react'
import './App.css'
import { CanvasView } from './components/CanvasView'
import { useEditorStore } from './store/useEditorStore'
import type { Project } from '@album/shared'
import * as fabric from 'fabric'
import { v4 as uuidv4 } from 'uuid'
import { AssetPanel } from './components/AssetPanel'

function App() {
  const { project, setProject, addFrame, updateFrame, undo, redo } = useEditorStore()

  useEffect(() => {
    // Initial setup if store is totally empty
    if (!project) {
      createBlankProject();
    }
  }, [project, setProject])

  const createBlankProject = () => {
    const blankProject: Project = {
      id: uuidv4(),
      name: "Untitled Wedding Album",
      assets: [], // Initialize empty assets
      settings: {
        baseDimensions: { width: 304.8, height: 304.8 }
      },
      spreads: [
        {
          id: uuidv4(),
          index: 0,
          dimensions: { width: 609.6, height: 304.8, bleed: 3, safeMargin: 12.7 },
          elements: [] // TRULY BLANK - No frames
        }
      ]
    }
    setProject(blankProject)
  };

  const closeProject = () => {
    if (window.confirm("Are you sure you want to close this project? Unsaved changes (external file) will be lost.")) {
      setProject(null as any);
    }
  };

  const saveProjectFile = () => {
    if (!project) return;
    const data = JSON.stringify(project, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${project.name.replace(/\s+/g, '_')}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const onAddFrame = () => {
    if (!project || project.spreads.length === 0) return;
    addFrame(project.spreads[0].id, {
      id: uuidv4(),
      type: 'image',
      rect: { x: 160, y: 80, width: 100, height: 100 },
      rotation: 0,
      zIndex: 10
    });
  };

  const insertSample = () => {
    const canvas = (window as any).fabricCanvas as fabric.Canvas;
    if (!canvas) return;
    const target = canvas.getActiveObject() as any;

    if (target && target.isFrame) {
      const frameId = target.id;
      const spreadId = target.spreadId;

      updateFrame(spreadId, frameId, {
        content: {
          assetId: 'sample-image-1',
          transform: { scale: 1, panX: 0, panY: 0 }
        }
      });
    } else {
      alert('Select a frame first (click one of the grey boxes)');
    }
  };

  const [status, setStatus] = useState<{ msg: string; type: 'info' | 'success' | 'error' } | null>(null);

  const exportSpread = () => {
    const canvas = (window as any).fabricCanvas as fabric.Canvas;
    if (!canvas) return;

    setStatus({ msg: 'Initializing export...', type: 'info' });

    try {
      canvas.discardActiveObject();
      canvas.requestRenderAll();

      const bg = canvas.getObjects().find(o => (o as any).isSpreadBackground);
      if (!bg) throw new Error("Background element not found");

      setStatus({ msg: 'Generating High-Res Image...', type: 'info' });

      // Reset zoom/pan to ensure perfect 1:1 export
      const width = bg.width! * bg.scaleX!;
      const height = bg.height! * bg.scaleY!;
      const left = bg.left!;
      const top = bg.top!;

      const dataURL = canvas.toDataURL({
        format: 'jpeg',
        quality: 0.9,
        multiplier: 2,
        left: left,
        top: top,
        width: width,
        height: height,
        enableRetinaScaling: true
      } as any);

      if (dataURL.length < 1000) throw new Error("Generated image is too small (CORS error?)");

      setStatus({ msg: 'Preparing Download...', type: 'info' });

      const byteString = atob(dataURL.split(',')[1]);
      const mimeString = dataURL.split(',')[0].split(':')[1].split(';')[0];
      const ab = new ArrayBuffer(byteString.length);
      const ia = new Uint8Array(ab);
      for (let i = 0; i < byteString.length; i++) {
        ia[i] = byteString.charCodeAt(i);
      }
      const blob = new Blob([ab], { type: mimeString });
      // const blobURL = URL.createObjectURL(blob); // No longer needed

      const filename = `spread-export-${Date.now()}.jpg`;

      // Use file-saver for robust cross-browser downloading
      saveAs(blob, filename);

      setStatus({ msg: `Export Complete! (${Math.round(blob.size / 1024)} KB)`, type: 'success' });

      // Clear success message after 3s
      setTimeout(() => setStatus(null), 3000);

    } catch (err: any) {
      console.error("Export Failed:", err);
      setStatus({ msg: `Export Failed: ${err.message}`, type: 'error' });
    }
  };

  return (
    <div className="app-container">
      <header>
        <div className="logo-section">
          <h1>AlbumDesigner<span style={{ color: 'rgba(255,255,255,0.3)', fontWeight: 300 }}>.ai</span></h1>
        </div>

        <nav className="menu-bar">
          <div className="menu-item">
            <button className="menu-trigger">File</button>
            <div className="dropdown-content">
              <button className="dropdown-item" onClick={createBlankProject}>New Project (Blank Canvas)</button>
              <div className="dropdown-divider"></div>
              <button className="dropdown-item" onClick={saveProjectFile}>Save Project (.json)</button>
              <button className="dropdown-item" onClick={closeProject}>Close Project</button>
            </div>
          </div>

          <div className="menu-item">
            <button className="menu-trigger">Edit</button>
            <div className="dropdown-content">
              <button className="dropdown-item" onClick={onAddFrame}>Add Photo Frame</button>
              <button className="dropdown-item" onClick={insertSample}>Insert Sample Photo</button>
              <div className="dropdown-divider"></div>
              <button className="dropdown-item" onClick={undo}>Undo</button>
              <button className="dropdown-item" onClick={redo}>Redo</button>
            </div>
          </div>

          <div className="menu-item">
            <button className="menu-trigger">Render</button>
            <div className="dropdown-content">
              <button className="dropdown-item" onClick={exportSpread}>Export Spread as JPG</button>
              <button className="dropdown-item">Export High-Res PDF</button>
              <button className="dropdown-item">Proofing Options...</button>
            </div>
          </div>
        </nav>

        {project && (
          <div className="project-info" style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <span style={{ color: 'rgba(255,255,255,0.2)' }}>|</span>
            <span style={{ fontSize: '0.85rem' }}>{project.name}</span>
            <span className="status-badge">Renderer v1</span>
          </div>
        )}
      </header>

      <main className="editor-layout">
        <AssetPanel />
        <div className="canvas-wrapper">
          <CanvasView />
        </div>
      </main>

      <footer>
        <span className="status-dot"></span>
        <span style={{ letterSpacing: '0.05em' }}>GEOMETRY ENGINE:</span>
        <span style={{ color: 'rgba(255,255,255,0.6)' }}>Millimeter-ready (300 DPI logic)</span>
        <span style={{ marginLeft: 'auto', opacity: 0.5 }}>DPI: 96 | MM_TO_PX: 3.779</span>
      </footer>

      {status && (
        <div style={{
          position: 'fixed',
          bottom: '80px',
          right: '20px',
          background: status.type === 'error' ? '#ef4444' : '#10b981',
          color: 'white',
          padding: '12px 24px',
          borderRadius: '8px',
          boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
          zIndex: 9999,
          fontWeight: 500,
          animation: 'slideIn 0.2s ease-out'
        }}>
          {status.msg}
        </div>
      )}
    </div>
  )
}

export default App;
