import { useRef } from 'react';
import { useEditorStore } from '../store/useEditorStore';
import { v4 as uuidv4 } from 'uuid';

export const AssetPanel = () => {
    const { project, addAsset } = useEditorStore();
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (!files) return;

        Array.from(files).forEach(file => {
            const reader = new FileReader();
            reader.onload = (f) => {
                const result = f.target?.result as string;
                addAsset({
                    id: uuidv4(),
                    url: result,
                    originalName: file.name,
                    mimeType: file.type,
                });
            };
            reader.readAsDataURL(file);
        });

        // Reset input
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleDragStart = (e: React.DragEvent, assetId: string) => {
        e.dataTransfer.setData('text/plain', assetId);
        e.dataTransfer.effectAllowed = 'copy';
    };

    return (
        <div className="asset-panel">
            <div className="panel-header">
                <h3>Photo Library</h3>
                <button onClick={() => fileInputRef.current?.click()} className="upload-btn">
                    + Upload Photos
                </button>
                <input
                    type="file"
                    ref={fileInputRef}
                    hidden
                    multiple
                    accept="image/*"
                    onChange={handleUpload}
                />
            </div>
            <div className="asset-grid">
                {project?.assets?.map(asset => (
                    <div
                        key={asset.id}
                        className="asset-item"
                        draggable
                        onDragStart={(e) => handleDragStart(e, asset.id)}
                    >
                        <img src={asset.url} alt={asset.originalName} />
                    </div>
                ))}
                {(!project?.assets || project.assets.length === 0) && (
                    <div className="empty-state">
                        No photos yet.<br />Click Upload to add some!
                    </div>
                )}
            </div>
        </div>
    );
};
