const toggle = document.querySelector('[data-3d-toggle]');
const region = document.getElementById('optional-3d');
const grid = document.querySelector('.workspace-grid');
const views = document.querySelector('.view-switcher');
const feedback = document.querySelector('[data-3d-feedback]');
const root = document.documentElement;
let request;
let unmount;
let active = false;
let message = '';

const labels = {
    loading: ['Loading the 3D view…', 'Chargement de la vue 3D…'],
    failure: ['The 3D view is unavailable. You can continue with the 2D explorer.', 'La vue 3D est indisponible. Vous pouvez continuer avec l’explorateur 2D.'],
};

function updateMessage() {
    feedback.textContent = message ? labels[message][root.lang === 'fr' ? 1 : 0] : '';
}

function show3d(value) {
    active = value;
    region.hidden = !value;
    grid.hidden = value;
    views.hidden = value;
    toggle.setAttribute('aria-pressed', String(value));
}

function show2d() {
    show3d(false);
    unmount?.();
    unmount = undefined;
    toggle.focus();
}

function unavailable() {
    // A rendering failure can occur inside a React layout effect.
    queueMicrotask(() => {
        show2d();
        toggle.removeAttribute('aria-disabled');
        message = 'failure';
        updateMessage();
    });
}

toggle.hidden = false;
new MutationObserver(updateMessage).observe(root, { attributeFilter: ['lang'] });
toggle.addEventListener('click', async () => {
    if (active) { show2d(); return; }
    if (toggle.getAttribute('aria-disabled') === 'true') return;
    toggle.setAttribute('aria-disabled', 'true');
    message = 'loading';
    updateMessage();
    try {
        request ??= Promise.all([
            import('./view3d.bundle.js'),
            fetch('./scene-data.json').then(response => {
                if (!response.ok) throw new Error('3D data unavailable');
                return response.json();
            }),
        ]).catch(error => { request = undefined; throw error; });
        const [module, data] = await request;
        unmount = module.mountViewer(region, data, panel => {
            show3d(true);
            toggle.removeAttribute('aria-disabled');
            message = '';
            updateMessage();
            panel.focus();
        }, unavailable);
    } catch {
        unavailable();
    }
});
