import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import type { Project, Frame, Asset } from '@album/shared';

interface HistoryState {
    past: Project[];
    future: Project[];
}

interface EditorState {
    project: Project | null;
    selectedElementIds: string[];
    history: HistoryState;
}

interface EditorActions {
    setProject: (project: Project) => void;
    updateFrame: (spreadId: string, frameId: string, updates: Partial<Frame>) => void;
    addFrame: (spreadId: string, frame: Frame) => void;
    setSelectedElements: (ids: string[]) => void;
    undo: () => void;
    redo: () => void;
    clearHistory: () => void;
    addAsset: (asset: Asset) => void;
    removeAsset: (assetId: string) => void;
}

const MAX_HISTORY = 50;

export const useEditorStore = create<EditorState & EditorActions>()(
    persist(
        immer((set, get) => ({
            project: null,
            selectedElementIds: [],
            history: {
                past: [],
                future: [],
            },

            setProject: (project) => set((state) => {
                state.project = project;
                state.history.past = [];
                state.history.future = [];
            }),

            updateFrame: (spreadId, frameId, updates) => {
                const currentProject = get().project;
                if (currentProject) {
                    set((state) => {
                        state.history.past.push(JSON.parse(JSON.stringify(currentProject)));
                        if (state.history.past.length > MAX_HISTORY) state.history.past.shift();
                        state.history.future = [];
                    });
                }

                set((state) => {
                    const spread = state.project?.spreads.find((s) => s.id === spreadId);
                    if (spread) {
                        const frameIndex = spread.elements.findIndex((f) => f.id === frameId);
                        if (frameIndex !== -1) {
                            const frame = spread.elements[frameIndex];
                            if (updates.rect) frame.rect = { ...frame.rect, ...updates.rect };
                            if (updates.content) {
                                frame.content = {
                                    ...frame.content,
                                    ...updates.content,
                                };
                                if (updates.content.transform) {
                                    frame.content.transform = { ...frame.content?.transform, ...updates.content.transform };
                                }
                            }
                            if (updates.rotation !== undefined) frame.rotation = updates.rotation;
                            if (updates.zIndex !== undefined) frame.zIndex = updates.zIndex;
                        }
                    }
                });
            },

            addFrame: (spreadId, frame) => {
                const currentProject = get().project;
                if (currentProject) {
                    set((state) => {
                        state.history.past.push(JSON.parse(JSON.stringify(currentProject)));
                        state.history.future = [];
                    });
                }

                set((state) => {
                    const spread = state.project?.spreads.find((s) => s.id === spreadId);
                    if (spread) {
                        spread.elements.push(frame);
                    }
                });
            },

            addAsset: (asset) => {
                // We do NOT push to history for asset additions to save memory/complexity
                // and because assets are outside the "canvas state" conceptually.
                set((state) => {
                    if (state.project) {
                        // Ensure assets array exists (it might be undefined if loaded from old localstorage)
                        if (!state.project.assets) state.project.assets = [];
                        state.project.assets.push(asset);
                    }
                });
            },

            removeAsset: (assetId) => {
                set((state) => {
                    if (state.project && state.project.assets) {
                        state.project.assets = state.project.assets.filter(a => a.id !== assetId);
                    }
                });
            },

            setSelectedElements: (ids) =>
                set((state) => {
                    state.selectedElementIds = ids;
                }),

            undo: () => {
                set((state) => {
                    const previous = state.history.past.pop();
                    if (previous && state.project) {
                        // Preserve assets when undoing canvas changes
                        // (So we don't lose uploads if we undo a frame move)
                        const currentAssets = state.project.assets;

                        state.history.future.push(JSON.parse(JSON.stringify(state.project)));
                        state.project = previous;

                        // Restore the "library" to the latest state
                        if (currentAssets) {
                            state.project.assets = currentAssets;
                        }
                    }
                });
            },

            redo: () => {
                set((state) => {
                    const next = state.history.future.pop();
                    if (next && state.project) {
                        // Preserve assets
                        const currentAssets = state.project.assets;

                        state.history.past.push(JSON.parse(JSON.stringify(state.project)));
                        state.project = next;

                        if (currentAssets) {
                            state.project.assets = currentAssets;
                        }
                    }
                });
            },

            clearHistory: () => {
                set((state) => {
                    state.history.past = [];
                    state.history.future = [];
                });
            }
        })),
        {
            name: 'album-editor-storage',
            storage: createJSONStorage(() => localStorage),
            partialize: (state) => ({ project: state.project }),
        }
    )
);
