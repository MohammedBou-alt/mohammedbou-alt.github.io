const preference = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;
const stored = () => {
    try { return localStorage.getItem('portfolio-public-reducedMotion') === 'true'; }
    catch { return false; }
};
let requested = false;

function loadMotion() {
    if (requested || preference.matches || root.hasAttribute('data-reduce-motion') || stored()) return;
    requested = true;
    import('/motion.bundle.js').then(() => {
        observer.disconnect();
        preference.removeEventListener('change', loadMotion);
    }).catch(() => { requested = false; });
}

const observer = new MutationObserver(loadMotion);
observer.observe(root, { attributeFilter: ['data-reduce-motion'] });
preference.addEventListener('change', loadMotion);
loadMotion();
