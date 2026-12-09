import { Vector3 } from 'three';

function intersects(a, b) {
    return a.left < b.right + 3 && a.right + 3 > b.left && a.top < b.bottom + 3 && a.bottom + 3 > b.top;
}

function boxFor(x, y, { width, height }, dx, dy) {
    const left = Math.round(x - width / 2 + dx);
    const top = Math.round(y - height + dy);
    return { left, top, right: left + width, bottom: top + height };
}

export function makeLabelLayout(labels, nodes, platforms) {
    const projected = new Vector3();
    const candidates = [
        ...nodes.map(({ item, labelPoint }) => ({ key: item.id, point: labelPoint, planned: item.status === 'planned', physical: ['host', 'router', 'switch'].includes(item.type) })),
        ...platforms.map(({ key, labelPoint }) => ({ key: 'group:' + key, point: labelPoint, group: true })),
    ];
    const sizes = new Map();
    const hidden = 'hidden';
    let selection;
    let neighbors = new Set();
    function select(id, connected) {
        selection = id;
        neighbors = connected;
    }
    function layout(camera, width, height, scale) {
        const renderOrder = [];
        for (const candidate of candidates) {
            const element = labels.get(candidate.key);
            if (!element) continue;
            if (!sizes.has(element)) sizes.set(element, { width: element.offsetWidth, height: element.offsetHeight });
            projected.copy(candidate.point).project(camera);
            const priority = candidate.key === selection ? 0 : candidate.planned || candidate.physical ? 1 : candidate.group ? 2 : neighbors.has(candidate.key) ? 3 : 4;
            renderOrder.push({ candidate, element, priority, depth: projected.z,
                x: (projected.x + 1) * width / 2, y: (1 - projected.y) * height / 2 });
        }
        renderOrder.sort((a, b) => a.priority - b.priority || a.depth - b.depth);
        const used = [];
        const offsets = [[0, 0], [0, -15], [-16, -5], [16, -5], [0, -29], [-20, 8], [20, 8]];
        const budget = scale < 0.78 ? (width < 500 ? 5 : 8) : width < 420 ? 11 : width < 680 ? 16 : 29;
        for (const { candidate, element, priority, depth, x, y } of renderOrder) {
            const size = sizes.get(element);
            const groupLabels = [[size.width / 2 + 7, 0], [size.width / 2 + 7, 17]];
            if (width >= 650) groupLabels.unshift([-size.width / 2 - 8, 0]);
            const attempts = candidate.group ? groupLabels : offsets;
            let position;
            if (depth > -1 && depth < 1 && x >= 0 && x <= width && y >= 0 && y <= height &&
                (priority < 3 || used.length < budget)) {
                for (const [dx, dy] of attempts) {
                    const box = boxFor(x, y, size, dx, dy);
                    if (box.left >= 4 && box.top >= 4 && box.right <= width - 4 && box.bottom <= height - 4 &&
                        !used.some(existing => intersects(box, existing))) {
                        position = box;
                        break;
                    }
                }
            }
            element.style.visibility = position ? 'visible' : hidden;
            if (position) {
                used.push(position);
                element.style.transform = 'translate(' + position.left + 'px,' + position.top + 'px)';
            }
        }
    }
    return { layout, select, refresh: () => sizes.clear() };
}
