import {
    BoxGeometry, BufferAttribute, Color, CylinderGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial,
    OctahedronGeometry, PlaneGeometry, RingGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const groupColors = { physical: 0x4f9caf, bridges: 0x638ec8, segments: 0x37a893, workloads: 0x6a9fcf, services: 0x9b81cb, core: 0x5a7eaf, it: 0x32a994, hr: 0xa77bd5, server: 0xd39c4c };
const tint = { host: 0x368d98, firewall: 0xc27b43, bridge: 0x4979bc, segment: 0x2c957f, vm: 0x4e80c5, container: 0x278d88, service: 0x8a70c5, router: 0xc68347, switch: 0x3b75a6, workstation: 0x5397ad };
const accent = 0xd7edee;
const face = 0x20374a;

const box = (w, h, d, x, y, z, color) => [new BoxGeometry(w, h, d), x, y, z, color];
const drum = (top, bottom, h, sides, y, color) => [new CylinderGeometry(top, bottom, h, sides), 0, y, 0, color];

const desktop = color => [
    box(1.31, 0.14, 0.82, 0, 0.10, 0, face),
    box(0.21, 0.38, 0.28, 0, 0.31, 0, color),
    box(1.24, 0.81, 0.21, 0, 0.75, 0, color),
    box(0.94, 0.52, 0.04, 0, 0.76, 0.115, face),
    box(0.27, 0.055, 0.05, -0.18, 0.75, 0.13, accent),
];

const designs = {
    router: color => [
        drum(0.73, 0.89, 0.42, 12, 0.25, color),
        drum(0.66, 0.66, 0.10, 12, 0.51, face),
        box(0.64, 0.045, 0.085, 0, 0.58, 0, accent),
        box(0.085, 0.045, 0.56, 0, 0.58, 0, accent),
    ],
    switch: color => [
        box(1.85, 0.33, 0.98, 0, 0.20, 0, color),
        box(1.70, 0.14, 0.08, 0, 0.22, 0.49, face),
        ...[-0.62, -0.41, -0.20, 0.01, 0.22, 0.43, 0.64].map(x => box(0.12, 0.058, 0.10, x, 0.21, 0.50, accent)),
    ],
    workstation: desktop,
    host: color => [
        box(1.12, 1.48, 0.89, 0, 0.77, 0, color),
        box(1.19, 0.13, 0.96, 0, 0.09, 0, face),
        ...[0.4, 0.71, 1.02].map(y => box(0.76, 0.13, 0.07, 0, y, 0.45, face)),
        box(0.12, 0.10, 0.09, 0.33, 1.30, 0.45, accent),
    ],
    firewall: color => [
        drum(0.64, 0.91, 0.78, 6, 0.43, color),
        drum(0.58, 0.58, 0.13, 6, 0.88, face),
        box(0.45, 0.05, 0.12, 0, 0.96, 0, accent),
    ],
    bridge: color => [
        box(1.63, 0.30, 0.81, 0, 0.19, 0, color),
        box(1.56, 0.09, 0.77, 0, 0.37, 0, face),
        ...[-0.47, -0.16, 0.16, 0.47].map(x => box(0.16, 0.08, 0.08, x, 0.21, 0.42, accent)),
    ],
    segment: color => [
        drum(0.82, 0.94, 0.15, 8, 0.10, color),
        drum(0.50, 0.50, 0.035, 8, 0.19, face),
    ],
    vm: desktop,
    container: color => [
        box(1.30, 0.13, 1.04, 0, 0.085, 0, face),
        box(1.13, 0.76, 0.86, 0, 0.49, 0, color),
        box(1.18, 0.11, 0.90, 0, 0.92, 0, face),
        ...[-0.29, 0, 0.29].map(x => box(0.10, 0.54, 0.07, x, 0.49, 0.43, accent)),
    ],
    service: color => [
        box(0.93, 0.12, 0.75, 0, 0.08, 0, face),
        [new OctahedronGeometry(0.56), 0, 0.66, 0, color],
    ],
};

export function placeGroups(groups, components) {
    let front = -1.5;
    return Object.keys(groups).flatMap(key => {
        const entries = components.filter(item => item.group === key);
        if (!entries.length) return [];
        const columns = Math.min(entries.length, 5);
        const rows = Math.ceil(entries.length / columns);
        const depth = 3.25 + (rows - 1) * 3.05;
        const center = front + depth / 2;
        const nodes = entries.map((item, index) => {
            const row = Math.floor(index / columns);
            const count = Math.min(columns, entries.length - row * columns);
            return {
                item,
                point: new Vector3((index % columns - (count - 1) / 2) * 3.82, 0, front + 1.68 + row * 3.05),
            };
        });
        front += depth + 0.61;
        return [{ key, center, depth, nodes }];
    });
}

export function makePlatform(group, width) {
    const { key, center, depth } = group;
    const geometry = new PlaneGeometry(width, depth);
    geometry.rotateX(-Math.PI / 2);
    const material = new MeshBasicMaterial({ color: groupColors[key], transparent: true, opacity: 0.16, depthWrite: false });
    const mesh = new Mesh(geometry, material);
    mesh.position.set(0, -0.02, center);
    mesh.renderOrder = -2;
    return { mesh, labelPoint: new Vector3(-width / 2, 0.03, center - depth / 2 + 0.18) };
}

export function makeNode({ item, point }, geometryCache) {
    const planned = item.status === 'planned';
    const key = item.type + (planned ? '-planned' : '');
    let geometry = geometryCache.get(key);
    if (!geometry) {
        const parts = designs[item.type](planned ? 0xe0a64a : tint[item.type]).map(([shape, x, y, z, color]) => {
            const part = shape.index ? shape.toNonIndexed() : shape;
            if (shape !== part) shape.dispose();
            part.translate(x, y, z);
            const rgb = new Color(color).toArray();
            const colors = new Float32Array(part.attributes.position.count * 3);
            for (let i = 0; i < colors.length; i += 3) colors.set(rgb, i);
            part.setAttribute('color', new BufferAttribute(colors, 3));
            return part;
        });
        geometry = mergeGeometries(parts);
        for (const part of parts) part.dispose();
        geometry.computeBoundingBox();
        geometryCache.set(key, geometry);
    }
    const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.76, metalness: 0.08 });
    const mesh = new Mesh(geometry, material);
    mesh.position.copy(point);
    mesh.userData.id = item.id;
    const labelPoint = point.clone().setY(geometry.boundingBox.max.y + 0.2);
    return { item, mesh, labelPoint };
}

export function makeSelectionRing() {
    const geometry = new RingGeometry(0.94, 1.04, 24);
    geometry.rotateX(-Math.PI / 2);
    const mesh = new Mesh(geometry, new MeshBasicMaterial({ color: 0x4fecd5, transparent: true, opacity: 0.92, depthWrite: false }));
    mesh.visible = false;
    return mesh;
}
