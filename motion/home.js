import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const root = document.documentElement;
const system = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const seen = new Set();
const clean = { clearProps: 'opacity,transform' };
const revealTargets = '.bento-content > section:not(#projects, #certifications, #latest-articles), .project-card, .latest-card, .certificate-card, .portfolio-footer';
const buttons = '.hero-button, .hero-social, .latest-read, .footer-top, #contact-submit';
const cards = '.project-card, .latest-card';
let context;
let introPlayed = false;
let intro;

function start(rebuild = false) {
    const enabled = !root.hasAttribute('data-reduce-motion') && !system.matches;
    if (context && enabled && !rebuild) return;
    context?.revert();
    context = undefined;
    if (!enabled) {
        intro?.revert();
        intro = undefined;
        introPlayed = true;
        return;
    }

    if (!introPlayed && window.scrollY < 80 && root.hasAttribute('data-motion-intro')) {
        intro = gsap.fromTo('.hero-copy > :is(h1, .hero-role, .hero-intro, .hero-status, .hero-actions), .hero-profile',
            { opacity: 0.8, y: 7 }, { opacity: 1, y: 0, duration: 0.48, stagger: 0.06, ease: 'power2.out', ...clean,
                onComplete() { intro = undefined; } });
    }
    introPlayed = true;

    context = gsap.context(() => {

        for (const [i, element] of [...document.querySelectorAll(revealTargets)].entries()) {
            // A language switch replaces some rendered cards. Keep positions already revealed.
            const id = element.id || element.className + ':' + i;
            if (seen.has(id) || element.getBoundingClientRect().top <= innerHeight + 14) {
                seen.add(id);
                continue;
            }
            ScrollTrigger.create({
                trigger: element,
                start: 'top 97%',
                once: true,
                onEnter() {
                    seen.add(id);
                    if (!element.matches(':focus-within')) animateReveal(element);
                },
            });
        }

        const circuit = document.querySelector('.circuit-motion');
        const signals = [...circuit.querySelectorAll('path')].map((path, index) => gsap.timeline({
            repeat: -1, repeatDelay: 11 + index * 3, delay: index * 4, paused: true,
        }).fromTo(path, { strokeDashoffset: 4, opacity: 0 },
            { strokeDashoffset: -97, duration: 5.8, ease: 'none' })
            .to(path, { opacity: 0.48, duration: 0.7 }, 0)
            .to(path, { opacity: 0, duration: 0.8 }, 5));
        let circuitVisible = false;
        let statusVisible = false;
        const sync = () => {
            for (const signal of signals) signal.paused(!circuitVisible || document.hidden);
            root.toggleAttribute('data-motion-paused', document.hidden || !statusVisible);
        };
        const observer = new IntersectionObserver(entries => {
            for (const entry of entries) {
                if (entry.target === circuit) circuitVisible = entry.isIntersecting;
                else {
                    statusVisible = entry.isIntersecting;
                    entry.target.toggleAttribute('data-motion-visible', statusVisible);
                }
            }
            sync();
        });
        observer.observe(circuit);
        const status = document.querySelector('.hero-status');
        if (status) observer.observe(status);
        document.addEventListener('visibilitychange', sync);
        const interactions = new AbortController();
        const options = { signal: interactions.signal };
        for (const card of document.querySelectorAll(cards)) {
            card.addEventListener('pointerenter', () => {
                if (finePointer.matches) nudge(card, -2);
            }, options);
            card.addEventListener('pointerleave', () => nudge(card, 0), options);
        }
        document.addEventListener('pointerdown', event => {
            const item = event.target.closest(buttons);
            if (item && event.isPrimary && event.button === 0) press(item);
        }, options);
        document.addEventListener('keydown', event => {
            const item = event.target.closest(buttons);
            if (item && !event.repeat && ['Enter', ' '].includes(event.key)) press(item);
        }, options);
        document.addEventListener('portfolio:nav-active', () => animateNavigation(false), options);
        document.addEventListener('portfolio:menu-open', () => animateNavigation(true), options);
        document.addEventListener('toggle', event => {
            const disclosure = event.target;
            if (!disclosure.matches('.certificate-disclosure[open]')) return;
            animateReveal(disclosure.querySelector('.certificate-preview'), -4);
        }, { ...options, capture: true });
        return () => {
            interactions.abort();
            observer.disconnect();
            status?.removeAttribute('data-motion-visible');
            root.removeAttribute('data-motion-paused');
        };
    });

    context.add('animateReveal', (element, offset = 8) => {
        if (element) gsap.fromTo(element, { opacity: 0.79, y: offset },
            { opacity: 1, y: 0, duration: 0.33, ease: 'power2.out', ...clean });
    });
    context.add('nudge', (element, y) => {
        // Translate is independent of the one-time reveal transform.
        gsap.to(element, { translate: '0 ' + y + 'px', duration: 0.18, ease: 'power2.out', overwrite: 'auto',
            clearProps: y === 0 ? 'translate' : '' });
    });
    context.add('press', element => {
        gsap.fromTo(element, { translate: '0 1px' }, { translate: '0 0px', duration: 0.15, overwrite: 'auto', clearProps: 'translate' });
    });
    context.add('animateNavigation', opened => {
        if (opened) {
            gsap.fromTo('#topbar-panel', { opacity: 0.86, y: -5 },
                { opacity: 1, y: 0, duration: 0.21, ease: 'power2.out', overwrite: 'auto', ...clean });
            return;
        }
        const active = document.querySelector('.topbar-links [aria-current="location"]');
        const marker = active?.closest('.topbar-more')?.querySelector('summary') ?? active;
        if (marker) gsap.fromTo(marker, { '--nav-underline': 0 },
            { '--nav-underline': 1, duration: 0.24, ease: 'power2.out', overwrite: 'auto', clearProps: '--nav-underline' });
    });
    function animateNavigation(opened) { context?.animateNavigation?.(opened); }
    function animateReveal(...args) { context?.animateReveal?.(...args); }
    function nudge(...args) { context?.nudge?.(...args); }
    function press(...args) { context?.press?.(...args); }
}

if ('IntersectionObserver' in window) {
    new MutationObserver(() => start()).observe(root, { attributeFilter: ['data-reduce-motion'] });
    system.addEventListener('change', () => start());
    document.addEventListener('portfolio:rendered', () => start(true));
    start();
}
