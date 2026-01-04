import { z } from 'zod';

export const RectSchema = z.object({
    x: z.number(),
    y: z.number(),
    width: z.number(),
    height: z.number(),
});

export const FrameSchema = z.object({
    id: z.string().uuid(),
    type: z.literal('image'),
    rect: RectSchema,
    rotation: z.number().default(0),
    zIndex: z.number().default(0),
    content: z.object({
        assetId: z.string().optional(),
        transform: z.object({
            scale: z.number().default(1),
            panX: z.number().default(0),
            panY: z.number().default(0),
        }).default({}),
    }).optional(),
    mask: z.string().optional(), // SVG path or mask ID
});

export const SpreadSchema = z.object({
    id: z.string().uuid(),
    index: z.number(),
    dimensions: z.object({
        width: z.number(),  // Millimeters
        height: z.number(), // Millimeters
        bleed: z.number().default(3), // Millimeters
        safeMargin: z.number().default(12.7), // Millimeters (0.5 inch)
    }),
    elements: z.array(FrameSchema).default([]),
});

export const AssetSchema = z.object({
    id: z.string().uuid(),
    url: z.string(), // ObjectURL or remote URL
    originalName: z.string(),
    mimeType: z.string(),
    width: z.number().optional(),
    height: z.number().optional(),
});

export const ProjectSchema = z.object({
    id: z.string().uuid(),
    name: z.string(),
    assets: z.array(AssetSchema).default([]),
    settings: z.object({
        lab: z.string().optional(),
        baseDimensions: z.object({
            width: z.number(),
            height: z.number(),
        }),
    }),
    spreads: z.array(SpreadSchema).default([]),
});

export type Asset = z.infer<typeof AssetSchema>;

export type Rect = z.infer<typeof RectSchema>;
export type Frame = z.infer<typeof FrameSchema>;
export type Spread = z.infer<typeof SpreadSchema>;
export type Project = z.infer<typeof ProjectSchema>;
