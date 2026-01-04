import { useEffect, useRef } from 'react';
import * as fabric from 'fabric';
import { useEditorStore } from '../store/useEditorStore';
import { mmToPx, pxToMm } from '../utils/GeometryUtils';
import type { Frame } from '@album/shared';
import { v4 as uuidv4 } from 'uuid';

export const CanvasView = () => {
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const fabricCanvasRef = useRef<fabric.Canvas | null>(null);
    const { project, updateFrame, addAsset } = useEditorStore();

    const dragStatus = useRef({
        isDragging: false,
        lastPosX: 0,
        lastPosY: 0,
    });

    useEffect(() => {
        if (!canvasRef.current || fabricCanvasRef.current) return;

        const canvas = new fabric.Canvas(canvasRef.current, {
            width: window.innerWidth,
            height: window.innerHeight - 100,
            backgroundColor: '#121212',
            selection: true,
            preserveObjectStacking: true,
        });

        fabricCanvasRef.current = canvas;
        (window as any).fabricCanvas = canvas;

        const handleResize = () => {
            canvas.setDimensions({
                width: window.innerWidth,
                height: window.innerHeight - 100,
            });
            canvas.renderAll();
        };

        window.addEventListener('resize', handleResize);

        // Zoom Logic
        canvas.on('mouse:wheel', (opt) => {
            const delta = opt.e.deltaY;
            let zoom = canvas.getZoom();
            zoom *= 0.999 ** delta;
            zoom = Math.min(Math.max(zoom, 0.05), 5);
            canvas.zoomToPoint(new fabric.Point(opt.e.offsetX, opt.e.offsetY), zoom);
            opt.e.preventDefault();
            opt.e.stopPropagation();
        });

        // Pan Logic
        canvas.on('mouse:down', (opt) => {
            const evt = opt.e as MouseEvent;
            if (evt.altKey === true || !canvas.getActiveObject()) {
                dragStatus.current.isDragging = true;
                canvas.selection = false;
                dragStatus.current.lastPosX = evt.clientX;
                dragStatus.current.lastPosY = evt.clientY;
            }
        });

        canvas.on('mouse:move', (opt) => {
            if (dragStatus.current.isDragging) {
                const e = opt.e as MouseEvent;
                const vpt = canvas.viewportTransform;
                if (vpt) {
                    vpt[4] += e.clientX - dragStatus.current.lastPosX;
                    vpt[5] += e.clientY - dragStatus.current.lastPosY;
                    canvas.requestRenderAll();
                }
                dragStatus.current.lastPosX = e.clientX;
                dragStatus.current.lastPosY = e.clientY;
            }
        });

        canvas.on('mouse:up', () => {
            canvas.setViewportTransform(canvas.viewportTransform);
            dragStatus.current.isDragging = false;
            canvas.selection = true;
        });

        // Drop Logic
        const handleDrop = (e: DragEvent) => {
            e.preventDefault();
            console.log('[Drop] Drop Event detected');

            // --- ROBUST MANUAL COORDINATE CALCULATION ---
            // 1. Get Mouse relative to Canvas DOM Element
            const canvasEl = canvas.getElement();
            const rect = canvasEl.getBoundingClientRect();
            const clientX = e.clientX;
            const clientY = e.clientY;

            // Mouse in CSS pixels relative to top-left of canvas element
            const domX = clientX - rect.left;
            const domY = clientY - rect.top;

            // 2. Transform to Scene Coordinates (account for Pan/Zoom)
            // vpt is [scaleX, skewY, skewX, scaleY, transX, transY]
            const vpt = canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
            const invVpt = fabric.util.invertTransform(vpt);
            const scenePoint = fabric.util.transformPoint({ x: domX, y: domY }, invVpt);

            console.log('[Drop] CSS Coords:', domX, domY);
            console.log('[Drop] Scene Coords:', scenePoint.x, scenePoint.y);

            // 3. Find closest frame manually
            // We use simple "contains" check using the scene point
            let target: any = null;
            const objects = canvas.getObjects().filter(o => (o as any).isFrame);

            // Loop in reverse order (top to bottom)
            for (let i = objects.length - 1; i >= 0; i--) {
                const obj = objects[i];
                if (obj.containsPoint(new fabric.Point(scenePoint.x, scenePoint.y))) {
                    target = obj;
                    console.log('[Drop] HIT FOUND:', target.id);
                    break;
                }
            }

            // Debugging Frame Locations if fail
            if (!target) {
                console.warn('[Drop] No target found. Dumping Frames:');
                objects.forEach((obj, i) => {
                    console.log(`Frame ${i}: Left:${obj.left}, Top:${obj.top}, W:${obj.width! * obj.scaleX!}, H:${obj.height! * obj.scaleY!}`);
                });
            }

            if (!target || !target.isFrame) return;

            // 1. Check for Dragged Asset ID (from Sidebar)
            const droppedAssetId = e.dataTransfer?.getData('text/plain');
            if (droppedAssetId) {
                console.log('[Drop] Asset ID dropped:', droppedAssetId);
                updateFrame(target.spreadId, target.id, {
                    content: {
                        assetId: droppedAssetId,
                        transform: { scale: 1, panX: 0, panY: 0 }
                    }
                });
                return;
            }

            // 2. Check for File Drop (from desktop)
            const files = e.dataTransfer?.files;
            if (files && files.length > 0) {
                const file = files[0];
                console.log('[Drop] File dropped:', file.name);
                if (!file.type.startsWith('image/')) return;

                const reader = new FileReader();
                reader.onload = (f) => {
                    const data = f.target?.result as string;
                    const newAssetId = uuidv4();

                    // Add to Asset Store
                    addAsset({
                        id: newAssetId,
                        url: data,
                        originalName: file.name,
                        mimeType: file.type
                    });

                    // Assign to Frame
                    updateFrame(target.spreadId, target.id, {
                        content: {
                            assetId: newAssetId,
                            transform: { scale: 1, panX: 0, panY: 0 }
                        }
                    });
                };
                reader.readAsDataURL(file);
            }
        };

        const container = containerRef.current;
        if (container) {
            container.ondragover = (e) => e.preventDefault();
            container.ondrop = handleDrop as any;
        }

        // Frame Manipulation Sync
        canvas.on('object:modified', (opt) => {
            const obj = opt.target;
            if (!obj || !(obj as any).isFrame) return;

            const frameId = (obj as any).id;
            const spreadId = (obj as any).spreadId;

            // Sync back to MM state
            updateFrame(spreadId, frameId, {
                rect: {
                    x: pxToMm(obj.left!),
                    y: pxToMm(obj.top!),
                    width: pxToMm(obj.width! * obj.scaleX!),
                    height: pxToMm(obj.height! * obj.scaleY!),
                },
                rotation: obj.angle,
            });
        });

        return () => {
            window.removeEventListener('resize', handleResize);
            if (container) {
                container.ondragover = null;
                container.ondrop = null;
            }
            canvas.dispose();
            fabricCanvasRef.current = null;
        };
    }, []);

    useEffect(() => {
        const canvas = fabricCanvasRef.current;
        if (!canvas || !project || project.spreads.length === 0) return;

        const spread = project.spreads[0];
        const { width, height, bleed } = spread.dimensions;
        const spreadWidthPx = mmToPx(width);
        const spreadHeightPx = mmToPx(height);
        const bleedPx = mmToPx(bleed);

        // --- INITIAL LAYOUT ---
        let background = canvas.getObjects().find(o => (o as any).isSpreadBackground);
        if (!background) {
            canvas.clear();
            const halfWidth = spreadWidthPx / 2;

            const spreadShadow = new fabric.Rect({
                left: 0, top: 0, width: spreadWidthPx, height: spreadHeightPx,
                fill: 'transparent', selectable: false,
                shadow: new fabric.Shadow({ color: 'rgba(0,0,0,0.5)', blur: 40, offsetY: 20 }),
            });

            const leftPage = new fabric.Rect({
                left: 0, top: 0, width: halfWidth, height: spreadHeightPx,
                fill: '#ffffff', selectable: false, hoverCursor: 'default'
            });

            const rightPage = new fabric.Rect({
                left: halfWidth, top: 0, width: halfWidth, height: spreadHeightPx,
                fill: '#ffffff', selectable: false, hoverCursor: 'default'
            });

            const bleedOutline = new fabric.Rect({
                left: -bleedPx, top: -bleedPx, width: spreadWidthPx + (bleedPx * 2), height: spreadHeightPx + (bleedPx * 2),
                fill: 'transparent', stroke: 'rgba(255, 60, 60, 0.4)', strokeDashArray: [6, 4], selectable: false,
            });

            const gutter = new fabric.Rect({
                left: halfWidth - 0.5, top: 0, width: 1, height: spreadHeightPx,
                fill: 'rgba(0,0,0,0.1)', selectable: false,
            });

            (spreadShadow as any).isSpreadBackground = true;
            (leftPage as any).isSpreadBackground = true;
            (rightPage as any).isSpreadBackground = true;
            (bleedOutline as any).isSpreadBackground = true;
            (gutter as any).isSpreadBackground = true;

            canvas.add(spreadShadow, leftPage, rightPage, bleedOutline, gutter);

            // Zoom-to-fit on first load
            const padding = 50;
            const scaleX = (canvas.width! - padding * 2) / (spreadWidthPx + bleedPx * 2);
            const scaleY = (canvas.height! - padding * 2) / (spreadHeightPx + bleedPx * 2);
            const fitScale = Math.min(scaleX, scaleY, 1);
            canvas.setZoom(fitScale);
            canvas.viewportTransform![4] = (canvas.width! - (spreadWidthPx * fitScale)) / 2;
            canvas.viewportTransform![5] = (canvas.height! - (spreadHeightPx * fitScale)) / 2;
        }

        // --- INCREMENTAL FRAME UPDATES ---
        const currentFrames = canvas.getObjects().filter(o => (o as any).isFrame);

        const frameIdsInState = new Set(spread.elements.map(e => e.id));

        // CRITICAL: Only remove orphans if we have valid frame data
        // During state transitions, spread.elements can be temporarily empty
        // which would incorrectly remove all frames/images
        if (spread.elements.length > 0) {
            // 1. Remove orphaned frames/images/labels
            canvas.getObjects().forEach(obj => {
                const isManaged = (obj as any).isFrame || (obj as any).isLabel || obj.type === 'image';
                if (!isManaged) return;

                const frameId = (obj as any).id || (obj as any).parentFrameId;
                if (!frameId || !frameIdsInState.has(frameId)) {
                    console.log('[ORPHAN REMOVAL] Removing:', obj.type, frameId);
                    canvas.remove(obj);
                }
            });
        } else {
            console.warn('[ORPHAN CHECK] Skipping orphan removal - spread.elements is empty (likely state transition)');
        }

        // 2. Add/Update frames and their content
        spread.elements.forEach((frameData: Frame) => {
            let frameRect = currentFrames.find(o => (o as any).id === frameData.id) as fabric.Rect;

            if (frameRect) {
                // Update existing frame if not being dragged
                if (canvas.getActiveObject() !== frameRect) {
                    const hasImage = !!frameData.content?.assetId;
                    frameRect.set({
                        left: mmToPx(frameData.rect.x),
                        top: mmToPx(frameData.rect.y),
                        width: mmToPx(frameData.rect.width),
                        height: mmToPx(frameData.rect.height),
                        angle: frameData.rotation,
                        scaleX: 1, scaleY: 1,
                        fill: hasImage ? 'transparent' : 'rgba(240, 240, 240, 0.8)'
                    });
                }
            } else {
                // Create new frame
                const hasImage = !!frameData.content?.assetId;
                frameRect = new fabric.Rect({
                    left: mmToPx(frameData.rect.x),
                    top: mmToPx(frameData.rect.y),
                    width: mmToPx(frameData.rect.width),
                    height: mmToPx(frameData.rect.height),
                    fill: hasImage ? 'transparent' : 'rgba(240, 240, 240, 0.8)',
                    stroke: '#ccc',
                    strokeWidth: 1,
                    angle: frameData.rotation,
                    cornerColor: '#00aaff',
                    cornerSize: 8,
                    transparentCorners: false,
                    borderColor: '#00aaff',
                });
                (frameRect as any).isFrame = true;
                (frameRect as any).id = frameData.id;
                (frameRect as any).spreadId = spread.id;
                canvas.add(frameRect);

                // Real-time sync for labels and images
                const syncChildren = () => {
                    const center = frameRect!.getCenterPoint();
                    const labelObj = canvas.getObjects().find(o => (o as any).isLabel && (o as any).parentFrameId === frameData.id);
                    const imgObj = canvas.getObjects().find(o => o.type === 'image' && (o as any).parentFrameId === frameData.id) as any;

                    if (labelObj) {
                        labelObj.set({ left: center.x - labelObj.width / 2, top: center.y - labelObj.height / 2 });
                    }
                    if (imgObj) {
                        imgObj.set({
                            left: center.x,
                            top: center.y,
                            angle: frameRect!.angle
                        });

                        // Sync Clip Path
                        if (imgObj.clipPath) {
                            imgObj.clipPath.set({
                                left: frameRect!.left,
                                top: frameRect!.top,
                                width: frameRect!.width,
                                height: frameRect!.height,
                                scaleX: frameRect!.scaleX,
                                scaleY: frameRect!.scaleY,
                                angle: frameRect!.angle
                            });
                        }

                        // --- Z-INDEX FIX ---
                        // Ensure image is always immediately below the frame (border)
                        // but above the background.
                        // We do this by finding the frame index and putting image at frameIndex - 1?
                        // Or just below.
                        // Actually, if we use preserveObjectStacking: true, order matters.

                        const frameIdx = canvas.getObjects().indexOf(frameRect!);
                        const imgIdx = canvas.getObjects().indexOf(imgObj);

                        // If image is not directly underneath the frame, fix it
                        // (Allows one slot for fill/stroke difference if needed, but strictly:
                        // Frame (Border) > Image > Background)

                        if (frameIdx > -1 && imgIdx !== frameIdx - 1) {
                            // Only move if needed to avoid thrashing
                            // We want image at frameIdx. (Wait, insertAt inserts at index, shifting others up)
                            // So if we want image BEFORE frame, we insert at frameIdx?
                            // No, if index 5 is Frame, index 4 should be Image.

                            // Let's just sendToBack then move forward 5 steps? Unreliable.
                            // Better: move image to frameIdx.
                            // If image is currently at 10 and frame at 5.
                            // canvas.moveObjectTo(imgObj, frameIdx) -> puts it AT 5. Frame shifts to 6?

                            // Safe bet: Move image to where frame IS.
                            // But we need Frame to be ON TOP of image (for border/selection).
                            // So Image should be at index X, Frame at X+1.

                            // Simply send image to back, then bring forward past background?
                            // Backgrounds are 0-4. So index 5 is safe.
                            // But we have multiple frames.

                            // BEST: Move image to exactly frameIdx (it pushes frame up).

                            if (imgIdx > frameIdx) {
                                // Image is on top of frame? Bad.
                                canvas.moveObjectTo(imgObj, frameIdx);
                            } else if (imgIdx < frameIdx - 1) {
                                // Image is too far down?
                                // e.g. Image at 5, Frame at 10.
                                // We want Image at 9.
                                canvas.moveObjectTo(imgObj, frameIdx - 1);
                            }
                        }
                    }
                    canvas.requestRenderAll();
                };
                frameRect.on('moving', syncChildren);
                frameRect.on('scaling', syncChildren);
                frameRect.on('rotating', syncChildren);
            }

            // Sync Label
            let label = canvas.getObjects().find(o => (o as any).isLabel && (o as any).parentFrameId === frameData.id) as fabric.IText;
            if (frameData.content?.assetId) {
                if (label) canvas.remove(label);
            } else {
                if (!label) {
                    label = new fabric.IText('Empty Frame', {
                        fontSize: 12, fill: '#999', selectable: false, evented: false
                    });
                    (label as any).isLabel = true;
                    (label as any).parentFrameId = frameData.id;
                    canvas.add(label);
                }
                const center = frameRect.getCenterPoint();
                label.set({
                    left: center.x - label.width / 2,
                    top: center.y - label.height / 2,
                });
            }

            // Sync Image
            if (frameData.content?.assetId) {
                const asset = project.assets?.find(a => a.id === frameData.content?.assetId);
                const assetUrl = asset ? asset.url : null;
                console.log(`[CanvasView] Frame ${frameData.id} has assetId: ${frameData.content.assetId}. Asset found: ${!!asset}`);

                // Skip if no asset found or if currently displayed image is already correct (optimization?)
                // For now, naive re-render is safer.

                let img = canvas.getObjects().find(o => o.type === 'image' && (o as any).parentFrameId === frameData.id) as any;

                if (assetUrl && !img) {
                    console.log(`[CanvasView] Loading new image for frame ${frameData.id}...`);

                    const isDataUrl = assetUrl.startsWith('data:');
                    const imgOpts: any = isDataUrl ? {} : { crossOrigin: 'anonymous' };

                    // Create new Image
                    fabric.Image.fromURL(assetUrl, imgOpts).then((newImg: any) => {
                        if (!newImg) {
                            console.error('[CanvasView] Failed to load image from URL', assetUrl?.substring(0, 50));
                            return;
                        }

                        console.log(`[CanvasView] Image loaded successfully for frame ${frameData.id}`);

                        // RACE CONDITION CHECK: Did another image get added while loading?
                        const doubleCheck = canvas.getObjects().find(o => o.type === 'image' && (o as any).parentFrameId === frameData.id);
                        if (doubleCheck) {
                            console.warn('[CanvasView] Duplicate image load prevented');
                            return;
                        }


                        // Create a specific Rect just for clipping this image
                        const clipper = new fabric.Rect({
                            left: frameRect.left,
                            top: frameRect.top,
                            width: frameRect.width,
                            height: frameRect.height,
                            scaleX: frameRect.scaleX,
                            scaleY: frameRect.scaleY,
                            angle: frameRect.angle,
                            absolutePositioned: true
                        });

                        newImg.set({
                            originX: 'center',
                            originY: 'center',
                            selectable: false, // User interacts with frame
                            evented: false,    // Clicks "fall through" to frame
                            parentFrameId: frameData.id,
                            clipPath: clipper
                        });

                        const targetWidth = frameRect.width * frameRect.scaleX;
                        const targetHeight = frameRect.height * frameRect.scaleY;
                        const scale = Math.max(targetWidth / newImg.width, targetHeight / newImg.height);
                        newImg.scale(scale);

                        const center = frameRect.getCenterPoint();
                        newImg.set({ left: center.x, top: center.y });

                        // INSERT CORRECTLY: Before the frame, but after background
                        const frameIndex = canvas.getObjects().indexOf(frameRect);
                        canvas.insertAt(frameIndex, newImg);

                        // Force update frame appearance to be transparent now that we have image
                        frameRect.set('fill', 'transparent');

                        canvas.requestRenderAll();
                    });
                } else if (assetUrl && img) {
                    // Check if the image source changed
                    if ((img as any).assetId !== frameData.content!.assetId) {
                        canvas.remove(img);
                    } else {
                        // Refresh existing image positioning
                        if (canvas.getActiveObject() !== frameRect) {
                            const center = frameRect.getCenterPoint();
                            const targetWidth = frameRect.width * frameRect.scaleX;
                            const targetHeight = frameRect.height * frameRect.scaleY;
                            const scale = Math.max(targetWidth / img.width, targetHeight / img.height);

                            img.set({
                                left: center.x,
                                top: center.y,
                                scaleX: scale,
                                scaleY: scale,
                                angle: frameRect.angle
                            });

                            if (img.clipPath) {
                                img.clipPath.set({
                                    left: frameRect.left,
                                    top: frameRect.top,
                                    width: frameRect.width,
                                    height: frameRect.height,
                                    scaleX: frameRect.scaleX,
                                    scaleY: frameRect.scaleY,
                                    angle: frameRect.angle
                                });
                            }
                        }
                    }
                }

                // Tag the image with assetId
                if (img) (img as any).assetId = frameData.content!.assetId;
            }
        });

        canvas.requestRenderAll();
    }, [project]);


    return (
        <div
            ref={containerRef}
            className="fabric-canvas-container"
            style={{ width: '100%', height: '100%', position: 'relative' }}
        >
            <style>{`
                .canvas-container { 
                    margin: auto !important; 
                    position: absolute !important; 
                    top: 0; left: 0; right: 0; bottom: 0; 
                }
            `}</style>
            <canvas ref={canvasRef} />

            {/* DEBUG OVERLAY */}
            <div style={{
                position: 'absolute',
                top: 10,
                left: 10,
                background: 'rgba(0,0,0,0.8)',
                color: '#0f0',
                padding: '10px',
                borderRadius: '4px',
                fontSize: '10px',
                fontFamily: 'monospace',
                pointerEvents: 'none',
                maxHeight: '400px',
                overflowY: 'auto',
                border: '1px solid #0f0'
            }}>
                <strong>DEBUG MODE</strong><br />
                Total Objects: {fabricCanvasRef.current?.getObjects().length || 0}<br />
                Frames: {fabricCanvasRef.current?.getObjects().filter((o: any) => o.isFrame).length || 0}<br />
                Images: {fabricCanvasRef.current?.getObjects().filter((o: any) => o.type === 'image').length || 0}<br />
                <hr style={{ borderColor: '#333' }} />
                <div>
                    {/* We can't do live updates without state. 
                       Let's just show a static message that updates on hover? 
                       Or enable a global log function. */}
                    Open Console (F12) to see details.
                </div>
            </div>
            {/* FORCE RE-RENDER BUTTON FOR DEBUG */}
            <button
                onClick={() => {
                    const canvas = fabricCanvasRef.current;
                    if (!canvas) return;
                    console.log('--- CANVAS DEBUG DUMP ---');
                    console.log('Objects:', canvas.getObjects().map((o: any) => ({
                        type: o.type,
                        index: canvas.getObjects().indexOf(o),
                        z: o.zIndex, // custom prop?
                        id: o.id,
                        visible: o.visible,
                        opacity: o.opacity,
                        clipPath: !!o.clipPath,
                        width: o.width,
                        height: o.height,
                        left: o.left,
                        top: o.top
                    })));
                    canvas.requestRenderAll();
                    alert('Canvas info logged to Console');
                }}
                style={{
                    position: 'absolute',
                    top: 10,
                    right: 10,
                    zIndex: 9999
                }}
            >
                Log Canvas State
            </button>
        </div>
    );
};
