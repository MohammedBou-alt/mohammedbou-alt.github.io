import {
    AmbientLight, Box3, Color, DirectionalLight, GridHelper, PerspectiveCamera,
    Raycaster, Scene, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { makeNode, makePlatform, makeSelectionRing, placeGroups } from './scene-design.js';
import { makeLabelLayout } from './scene-labels.js';

const wireStyle = {
    attachment: [0x60b9bd, 0x1d7478, 0, 0],
    tagged: [0x7eacef, 0x3b68a7, 0, 0],
    hosting: [0xc2a2f7, 0x7652a1, 0.43, 0.25],
    dependency: [0x9cbee6, 0x537290, 0.12, 0.24],
    planned: [0xf1be67, 0x94600d, 0.61, 0.33],
    unverified: [0xeec17a, 0x94600d, 0.23, 0.28],
};

function makeWire(edge, meshById) {
    const from = meshById.get(edge.from).position;
    const to = meshById.get(edge.to).position;
    const [color, , dashSize, gapSize] = wireStyle[edge.type];
    const start = new Vector3(from.x, 0.28, from.z);
    const end = new Vector3(to.x, 0.28, to.z);
    const distance = start.distanceTo(end);
    const routeHeight = edge.type === 'hosting' ? 0.54 + distance * 0.064 : 0.20 + distance * 0.011;
    const points = [start, start.clone().lerp(end, 0.12).setY(routeHeight)];
    if (edge.type === 'attachment' || edge.type === 'tagged') {
        const bend = start.clone().lerp(end, 0.5);
        points.push(new Vector3(bend.x, routeHeight, points[1].z), new Vector3(bend.x, routeHeight, end.z));
    } else points.push(start.clone().lerp(end, 0.88).setY(routeHeight));
    points.push(end);
    const geometry = new LineGeometry().setPositions(points.flatMap(point => point.toArray()));
    const material = new LineMaterial({ color, linewidth: 1.1, dashed: dashSize > 0, dashSize, gapSize,
        transparent: true, opacity: 0.34, depthWrite: false, alphaToCoverage: true });
    const line = new Line2(geometry, material);
    if (dashSize) line.computeLineDistances();
    return { edge, line };
}

function fitPoints(nodes) {
    const bounds = new Box3();
    const corners = [];
    for (const { mesh } of nodes) {
        const box = mesh.geometry.boundingBox.clone().translate(mesh.position);
        bounds.union(box);
        for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) {
            for (const z of [box.min.z, box.max.z]) corners.push(new Vector3(x, y, z));
        }
    }
    return { bounds, corners };
}

export function createScene(host, data, labels, select, unsupported) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2', { alpha: false, antialias: true });
    if (!context) throw new Error('WebGL2 unavailable');
    let renderer;
    try {
        renderer = new WebGLRenderer({ canvas, context, antialias: true });
    } catch (error) {
        context.getExtension('WEBGL_lose_context')?.loseContext();
        throw error;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    const scene = new Scene();
    const camera = new PerspectiveCamera(40, 1, 0.1, 180);
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = false;
    controls.enablePan = false;
    controls.minDistance = 6;
    controls.maxDistance = 100;
    controls.maxPolarAngle = Math.PI * 0.44;
    controls.zoomSpeed = 0.88;

    scene.add(new AmbientLight(0xffffff, 2.15));
    const light = new DirectionalLight(0xffffff, 2.1);
    light.position.set(7, 12, 8);
    scene.add(light);
    const grid = new GridHelper(68, 41, 0xffffff, 0xffffff);
    grid.position.y = -0.035;
    grid.renderOrder = -3;
    grid.material.transparent = true;
    grid.material.depthWrite = false;
    scene.add(grid);

    const groups = placeGroups(data.groups, data.components);
    const geometryCache = new Map();
    const nodes = groups.flatMap(group => group.nodes.map(placement => makeNode(placement, geometryCache)));
    const meshes = nodes.map(({ mesh }) => mesh);
    const meshById = new Map(meshes.map(mesh => [mesh.userData.id, mesh]));
    scene.add(...meshes);
    const { bounds, corners } = fitPoints(nodes);
    const widthWithMargins = Math.max(bounds.max.x * 2 + 1.9, 12);
    const platforms = groups.map(group => ({ key: group.key, ...makePlatform(group, widthWithMargins) }));
    for (const platform of platforms) scene.add(platform.mesh);
    const selectedRing = makeSelectionRing();
    scene.add(selectedRing);
    const wires = data.connections.map(edge => makeWire(edge, meshById));
    for (const { line } of wires) scene.add(line);
    const labelLayout = makeLabelLayout(labels, nodes, platforms);

    host.prepend(canvas);
    const pointer = new Vector2();
    const projected = new Vector3();
    const raycaster = new Raycaster();
    let press;
    let frame = 0;
    let width = 0;
    let height = 0;
    let overviewDistance = 30;
    let cameraChanged = false;
    let selected;
    let lightTheme = false;

    function display() {
        frame = 0;
        if (document.hidden || !width || !height) return;
        renderer.render(scene, camera);
        labelLayout.layout(camera, width, height, overviewDistance / camera.position.distanceTo(controls.target));
    }
    function invalidate() {
        if (!frame && !document.hidden) frame = requestAnimationFrame(display);
    }
    function reset() {
        if (!width || !height) return;
        cameraChanged = false;
        bounds.getCenter(controls.target);
        controls.target.y = 0.34;
        const direction = new Vector3(camera.aspect < 1 ? 0.08 : 0.19, 0.89, 0.63).normalize();
        let low = controls.minDistance;
        let high = controls.maxDistance;
        // Find the nearest framing that includes the model and leaves room for the labels.
        for (let step = 0; step < 11; step++) {
            const distance = (low + high) / 2;
            camera.position.copy(controls.target).addScaledVector(direction, distance);
            camera.lookAt(controls.target);
            camera.updateMatrixWorld();
            const fits = corners.every(point => {
                projected.copy(point).project(camera);
                return projected.z > 0 && projected.z < 1 && Math.abs(projected.x) < 0.92 && Math.abs(projected.y) < 0.93;
            });
            if (fits) high = distance;
            else low = distance;
        }
        overviewDistance = high;
        camera.position.copy(controls.target).addScaledVector(direction, overviewDistance);
        controls.update();
        invalidate();
    }
    const resize = new ResizeObserver(() => {
        const nextWidth = host.clientWidth;
        const nextHeight = host.clientHeight;
        if (!nextWidth || !nextHeight) return;
        width = nextWidth;
        height = nextHeight;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        labelLayout.refresh();
        if (!cameraChanged) reset();
        invalidate();
    });
    resize.observe(host);
    controls.addEventListener('change', invalidate);
    controls.addEventListener('start', () => { cameraChanged = true; });
    document.addEventListener('visibilitychange', invalidate);

    const events = new AbortController();
    canvas.addEventListener('pointerdown', event => {
        if (event.isPrimary && event.button === 0) press = { id: event.pointerId, x: event.clientX, y: event.clientY };
        else press = null;
    }, { signal: events.signal });
    canvas.addEventListener('pointercancel', () => { press = null; }, { signal: events.signal });
    canvas.addEventListener('pointerup', event => {
        if (press?.id !== event.pointerId || Math.hypot(event.clientX - press.x, event.clientY - press.y) > 5) return;
        press = null;
        const box = canvas.getBoundingClientRect();
        pointer.set((event.clientX - box.left) / box.width * 2 - 1, 1 - (event.clientY - box.top) / box.height * 2);
        raycaster.setFromCamera(pointer, camera);
        const first = raycaster.intersectObjects(meshes, false)[0];
        if (first) select(first.object.userData.id);
    }, { signal: events.signal });
    canvas.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        unsupported();
    }, { signal: events.signal });

    function paintSelection() {
        const neighbors = new Set();
        for (const { edge, line } of wires) {
            const connected = edge.from === selected || edge.to === selected;
            if (connected) neighbors.add(edge.from === selected ? edge.to : edge.from);
            line.renderOrder = connected ? 2 : 0;
            line.material.linewidth = connected ? 2.35 : 1.12;
            line.material.opacity = connected ? 0.96 : lightTheme ? 0.47 : 0.44;
            line.material.color.set(wireStyle[edge.type][Number(lightTheme)]);
        }
        for (const { item, mesh } of nodes) {
            const selectedNode = item.id === selected;
            mesh.material.emissive.set(selectedNode ? (item.status === 'planned' ? 0x6a4310 : 0x225b60) : 0x000000);
        }
        selectedRing.visible = meshById.has(selected);
        if (selectedRing.visible) {
            selectedRing.position.copy(meshById.get(selected).position);
            selectedRing.position.y = 0.025;
            const planned = nodes.find(node => node.item.id === selected).item.status === 'planned';
            selectedRing.material.color.set(planned ? (lightTheme ? 0x926414 : 0xf2be6c) : (lightTheme ? 0x087978 : 0x70e5d6));
        }
        labelLayout.select(selected, neighbors);
        invalidate();
    }

    return {
        reset,
        rotate(direction) {
            cameraChanged = true;
            const offset = camera.position.clone().sub(controls.target);
            offset.applyAxisAngle(camera.up, direction * Math.PI / 10);
            camera.position.copy(controls.target).add(offset);
            controls.update();
        },
        zoom(factor) {
            cameraChanged = true;
            const offset = camera.position.clone().sub(controls.target);
            offset.setLength(Math.min(controls.maxDistance, Math.max(controls.minDistance, offset.length() * factor)));
            camera.position.copy(controls.target).add(offset);
            controls.update();
        },
        theme(theme) {
            lightTheme = theme === 'light';
            scene.background = new Color(lightTheme ? 0xe7eff2 : 0x0f1b26);
            grid.material.color.set(lightTheme ? 0x678591 : 0x79a4b8);
            grid.material.opacity = lightTheme ? 0.19 : 0.105;
            paintSelection();
        },
        labels() {
            labelLayout.refresh();
            invalidate();
        },
        selection(id) {
            selected = id;
            labelLayout.refresh();
            paintSelection();
        },
        dispose() {
            events.abort();
            resize.disconnect();
            document.removeEventListener('visibilitychange', invalidate);
            cancelAnimationFrame(frame);
            controls.dispose();
            const geometry = new Set();
            scene.traverse(object => {
                if (object.geometry) geometry.add(object.geometry);
                object.material?.dispose();
            });
            for (const shape of geometry) shape.dispose();
            renderer.dispose();
            renderer.forceContextLoss();
            canvas.remove();
        },
    };
}
