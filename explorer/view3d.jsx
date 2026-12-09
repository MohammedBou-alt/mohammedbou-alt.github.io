import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createScene } from './scene.js';

const copy = {
    en: {
        title: '3D infrastructure map', help: 'Drag to rotate. Use the wheel or pinch to zoom. Select a component in the map or from the list.',
        network: 'Network links', hosting: 'Hosting', logical: 'Dependencies', planned: 'Planned or unverified',
        camera: 'Camera controls', left: 'Rotate left', right: 'Rotate right', in: 'Zoom in', out: 'Zoom out', reset: 'Reset',
        fullscreen: 'Fullscreen', exit: 'Exit fullscreen', select: 'Choose a component', role: 'Role',
        config: 'Documented configuration', links: 'Connected components', docs: 'Technical documentation', none: 'No documented connections.',
    },
    fr: {
        title: 'Carte 3D de l’infrastructure', help: 'Faites glisser pour tourner. Utilisez la molette ou pincez pour zoomer. Sélectionnez un composant sur la carte ou dans la liste.',
        network: 'Liaisons réseau', hosting: 'Hébergement', logical: 'Dépendances', planned: 'Prévues ou à confirmer',
        camera: 'Commandes de la caméra', left: 'Tourner à gauche', right: 'Tourner à droite', in: 'Agrandir', out: 'Réduire', reset: 'Réinitialiser',
        fullscreen: 'Plein écran', exit: 'Quitter le plein écran', select: 'Choisir un composant', role: 'Rôle',
        config: 'Configuration documentée', links: 'Composants connectés', docs: 'Documentation technique', none: 'Aucune connexion documentée.',
    },
};

function readDisplay() {
    const { lang, dataset } = document.documentElement;
    return { lang: lang === 'fr' ? 'fr' : 'en', theme: dataset.theme === 'light' ? 'light' : 'dark' };
}

function Viewer({ data, ready, unavailable }) {
    const panel = useRef(null);
    const host = useRef(null);
    const labels = useRef(new Map());
    const controller = useRef(null);
    const [display, setDisplay] = useState(readDisplay);
    const [selection, setSelection] = useState(data.components.find(item => item.id === data.initial)?.id ?? data.components[0].id);
    const [fullscreen, setFullscreen] = useState(false);
    const { lang, theme } = display;
    const text = copy[lang];
    const selected = data.components.find(item => item.id === selection);
    const links = data.connections.filter(edge => edge.from === selection || edge.to === selection);

    useLayoutEffect(() => {
        try {
            controller.current = createScene(host.current, data, labels.current, setSelection, unavailable);
        } catch {
            unavailable();
            return;
        }
        ready(panel.current);
        return () => {
            controller.current.dispose();
            controller.current = null;
        };
    }, [data, ready, unavailable]);
    useEffect(() => {
        const observer = new MutationObserver(() => setDisplay(readDisplay()));
        observer.observe(document.documentElement, { attributeFilter: ['lang', 'data-theme'] });
        const onFullscreen = () => setFullscreen(document.fullscreenElement === panel.current);
        document.addEventListener('fullscreenchange', onFullscreen);
        return () => {
            observer.disconnect();
            document.removeEventListener('fullscreenchange', onFullscreen);
        };
    }, []);
    useLayoutEffect(() => { controller.current?.theme(theme); }, [theme]);
    useLayoutEffect(() => { controller.current?.selection(selection); }, [selection]);
    useLayoutEffect(() => { controller.current?.labels(); }, [lang]);

    async function toggleFullscreen() {
        try {
            if (document.fullscreenElement === panel.current) await document.exitFullscreen();
            else await panel.current.requestFullscreen();
        } catch {
            // The scene remains usable when the browser denies fullscreen.
        }
    }

    return <section ref={panel} tabIndex={-1} className="world3d" aria-labelledby="world3d-title">
        <div className="world3d-map">
            <div className="world3d-heading">
                <h3 id="world3d-title">{text.title}</h3>
                <label>{text.select}
                    <select value={selection} onChange={event => setSelection(event.target.value)}>
                        {Object.entries(data.groups).map(([group, name]) => {
                            const entries = data.components.filter(item => item.group === group);
                            return entries.length > 0 && <optgroup key={group} label={name[lang]}>
                                {entries.map(item => <option key={item.id} value={item.id}>{item.name[lang]}</option>)}
                            </optgroup>;
                        })}
                    </select>
                </label>
            </div>
            <div className="world3d-tools" role="group" aria-label={text.camera}>
                <button type="button" aria-label={text.left} onClick={() => controller.current?.rotate(-1)}>↶</button>
                <button type="button" aria-label={text.right} onClick={() => controller.current?.rotate(1)}>↷</button>
                <button type="button" aria-label={text.in} onClick={() => controller.current?.zoom(0.8)}>+</button>
                <button type="button" aria-label={text.out} onClick={() => controller.current?.zoom(1.25)}>−</button>
                <button type="button" onClick={() => controller.current?.reset()}>{text.reset}</button>
                {document.fullscreenEnabled && <button type="button" onClick={toggleFullscreen}>{fullscreen ? text.exit : text.fullscreen}</button>}
            </div>
            <div className="world3d-canvas" ref={host} aria-hidden="true">
                {Object.entries(data.groups).map(([key, name]) => <span key={key} className="world3d-group" ref={node => {
                    if (node) labels.current.set('group:' + key, node);
                    else labels.current.delete('group:' + key);
                }}>{name[lang]}</span>)}
                {data.components.map(item => <span key={item.id} ref={node => {
                    if (node) labels.current.set(item.id, node);
                    else labels.current.delete(item.id);
                }} className={'world3d-label' + (item.id === selection ? ' selected' : '') + (item.status === 'planned' ? ' planned' : '')}>
                    {item.name[lang].split(' · ')[0]}
                </span>)}
            </div>
            <ul className="world3d-legend">
                {(data.key === 'cisco' ? ['attachment', 'tagged'] : ['network', 'hosting', 'logical', 'planned']).map(key =>
                    <li key={key}><i aria-hidden="true" data-wire-kind={key} />{text[key] ?? data.connectionTypes[key][lang]}</li>)}
            </ul>
            <p className="world3d-help">{text.help}</p>
        </div>
        <aside className="world3d-info" aria-labelledby="world3d-selected">
            <h3 id="world3d-selected" aria-live="polite">{selected.name[lang]}</h3>
            <div className="component-meta">
                <span>{data.types[selected.type][lang]}</span>
                <span className={'status status-' + selected.status}>{data.statuses[selected.status][lang]}</span>
            </div>
            <p className="technology">{selected.technology}</p>
            <p>{selected.role[lang]}</p>
            <dl><dt>{text.config}</dt><dd>{selected.configuration[lang]}</dd></dl>
            <h4>{text.links}</h4>
            {links.length ? <ul className="world3d-links">{links.map((edge, index) => {
                const other = data.components.find(item => item.id === (edge.from === selection ? edge.to : edge.from));
                return <li key={index}><button type="button" onClick={() => {
                    setSelection(other.id);
                    panel.current.querySelector('select').focus();
                }}>{other.name[lang]}</button><small>{data.connectionTypes[edge.type][lang]} · {edge.label[lang]}</small></li>;
            })}</ul> : <p>{text.none}</p>}
            {selected.documentation.length > 0 && <><h4>{text.docs}</h4><ul className="docs">
                {selected.documentation.map(url => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer">{data.documentation[url][lang]}</a></li>)}
            </ul></>}
        </aside>
    </section>;
}

export function mountViewer(container, data, ready, unavailable) {
    const world = createRoot(container);
    world.render(<Viewer data={data} ready={ready} unavailable={unavailable} />);
    return () => world.unmount();
}
