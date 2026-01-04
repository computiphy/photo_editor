import { ProjectSchema } from './index';
import { v4 as uuidv4 } from 'uuid';

const sampleProject = {
    id: "550e8400-e29b-41d4-a716-446655440000",
    name: "Test Wedding Album",
    settings: {
        baseDimensions: { width: 304.8, height: 304.8 } // 12x12 inch
    },
    spreads: [
        {
            id: "550e8400-e29b-41d4-a716-446655440001",
            index: 0,
            dimensions: { width: 609.6, height: 304.8 },
            elements: [
                {
                    id: "550e8400-e29b-41d4-a716-446655440002",
                    type: "image",
                    rect: { x: 10, y: 10, width: 100, height: 150 },
                    rotation: 0,
                    zIndex: 1
                }
            ]
        }
    ]
};

const result = ProjectSchema.safeParse(sampleProject);

if (result.success) {
    console.log("Schema validation PASSED");
    // console.log(JSON.stringify(result.data, null, 2));
} else {
    console.log("Schema validation FAILED");
    console.error(result.error.format());
}
