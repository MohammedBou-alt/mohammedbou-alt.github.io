// English source strings and their French translations.
const frenchDictionary = {
    "Pin sidebar": "Épingler la barre latérale",
    "Main navigation": "Navigation principale",
    "Home": "Accueil",
    "About Me": "À propos",
    "Education": "Formation",
    "Technical Skills": "Compétences techniques",
    "Experience": "Expérience",
    "Projects": "Projets",
    "Switch to light mode": "Passer au thème clair",
    "Switch to dark mode": "Passer au thème sombre",
    "Settings": "Paramètres",
    "Close menu": "Fermer le menu",
    "Morocco": "Maroc",
    "Open to IT opportunities": "Ouvert aux opportunités dans l’informatique",
    "IT Infrastructure | Systems & Network Technician": "Technicien systèmes et réseaux · Infrastructure informatique",
    "I build hands-on infrastructure labs, from segmented networks and virtualized servers to self-hosted services.": "Je conçois des environnements de test, des réseaux segmentés et serveurs virtualisés aux services auto-hébergés.",
    "IT Network and Infrastructure Intern at LPN — Librairie Papeterie Nationale": "Stagiaire en réseaux et infrastructure informatique chez LPN — Librairie Papeterie Nationale",
    "View Projects": "Voir les projets",
    "Download CV": "Télécharger le CV",
    "Contact Me": "Me contacter",
    "GitHub profile (opens in a new tab)": "Profil GitHub (s’ouvre dans un nouvel onglet)",
    "LinkedIn profile (opens in a new tab)": "Profil LinkedIn (s’ouvre dans un nouvel onglet)",
    "Virtualization / Networking / Systems / Containers": "Virtualisation / Réseaux / Systèmes / Conteneurs",
    "Profile photo placeholder": "Photo de profil non renseignée",
    "Technical Expertise": "Domaines d’expertise",
    "Screenshot placeholder": "Aucune capture d’écran",
    "GitHub repository": "Dépôt GitHub",
    "Live demo": "Démo en ligne",
    "View Details": "Voir les détails",
    "Certifications will be listed here when available.": "Les certifications seront affichées ici lorsqu’elles seront disponibles.",
    "Email": "Adresse e-mail",
    "(placeholder)": "(exemple)",
    "LinkedIn profile": "Profil LinkedIn",
    "Profile link pending": "Lien du profil non renseigné",
    "GitHub profile": "Profil GitHub",
    "Copy email": "Copier l’adresse e-mail",
    "Send a message about a project, an opportunity, or a question. I’ll reply to the email you provide.": "Contactez-moi pour discuter d’un projet, d’une opportunité ou poser une question. Je vous répondrai à l’adresse indiquée.",
    "Full name": "Nom complet",
    "Subject": "Objet",
    "Send Message": "Envoyer le message",
    "Enable JavaScript to send a message from this form.": "Activez JavaScript pour envoyer un message depuis ce formulaire.",
    "Back to top": "Retour en haut",
    "Portfolio Settings": "Paramètres du portfolio",
    "Close": "Fermer",
    "Display language": "Langue d’affichage",
    "Theme": "Thème",
    "Dark": "Sombre",
    "Light": "Clair",
    "Screenshot preview": "Aperçu de la capture d’écran",
    "Close preview": "Fermer l’aperçu",
    "Previous": "Précédente",
    "Next": "Suivante",
    "Open fullscreen preview": "Ouvrir l’aperçu en plein écran",
    "Screenshot thumbnails": "Miniatures des captures d’écran",
    "Please complete all four fields before sending.": "Veuillez remplir les quatre champs avant l’envoi.",
    "The message could not be submitted. Please reload the page and try again.": "Impossible d’envoyer le message. Actualisez la page et réessayez.",
    "Sending…": "Envoi en cours…",
    "Sending your message…": "Envoi de votre message en cours…",
    "Thanks. Your message was sent.": "Merci. Votre message a été envoyé.",
    "The form has reached its submission limit. Please try again later.": "La limite d’envoi du formulaire est atteinte. Réessayez plus tard.",
    "Formspree could not accept the message. Please try again later.": "Formspree n’a pas pu accepter le message. Réessayez plus tard.",
    "The request timed out. We could not confirm delivery. Your message is still here.": "Le délai d’attente est dépassé. L’envoi n’a pas pu être confirmé. Votre message est toujours dans le formulaire.",
    "We could not confirm delivery. Check your connection before trying again.": "L’envoi n’a pas pu être confirmé. Vérifiez votre connexion avant de réessayer.",
    "Enter a valid email address.": "Saisissez une adresse e-mail valide.",
    "No public email has been configured yet.": "Aucune adresse e-mail publique n’a été renseignée.",
    "Email address copied.": "Adresse e-mail copiée.",
    "Email address selected. Press Ctrl+C to copy it.": "Adresse e-mail sélectionnée. Appuyez sur Ctrl+C pour la copier.",
    "Portrait of {name}": "Portrait de {name}",
    "View credential": "Voir le justificatif",
    "Responsibilities": "Responsabilités",
    "Present": "Aujourd’hui",
    "Portfolio content could not be loaded. Please refresh to try again.": "Le contenu du portfolio n’a pas pu être chargé. Actualisez la page pour réessayer.",
    "Language preference saved.": "Langue d’affichage enregistrée.",
    "The language was changed for this visit. Browser storage is unavailable.": "La langue a été modifiée pour cette visite. Le stockage du navigateur est indisponible.",
    "{title} screenshots": "Captures d’écran : {title}",
    "Screenshot {number}": "Capture d’écran {number}",
    "Open fullscreen preview: {title}": "Ouvrir en plein écran : {title}"
};

const languageStorageKey = "portfolio-language";
let pageLanguage = "en";

try {
    if (localStorage.getItem(languageStorageKey) === "fr") pageLanguage = "fr";
} catch {
    // Leave English selected when preferences cannot be read.
}

function translate(message, values = {}, language = pageLanguage) {
    const template = language === "fr" && Object.hasOwn(frenchDictionary, message)
        ? frenchDictionary[message] : message;
    return template.replace(/\{(\w+)\}/g, (match, key) => Object.hasOwn(values, key) ? values[key] : match);
}

// Keep the original English text for switching back. Updating text nodes preserves the SVGs and controls.
const originalWords = new WeakMap();
const originalLabels = new WeakMap();

function translateTree(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
        const node = walker.currentNode;
        if (node.parentElement?.closest('[translate="no"]')) continue;
        const original = originalWords.get(node) || node.data;
        const key = original.trim().replace(/\s+/g, " ");
        if (!Object.hasOwn(frenchDictionary, key)) continue;
        originalWords.set(node, original);
        node.data = pageLanguage === "fr"
            ? original.match(/^\s*/)[0] + translate(key) + original.match(/\s*$/)[0]
            : original;
    }

    for (const element of root.querySelectorAll("[aria-label]")) {
        const label = originalLabels.get(element) || element.getAttribute("aria-label");
        if (!Object.hasOwn(frenchDictionary, label)) continue;
        originalLabels.set(element, label);
        element.setAttribute("aria-label", translate(label));
    }
}

// Automatic copyright year
const copyrightYear = document.getElementById("copyright-year");
if (copyrightYear) copyrightYear.textContent = new Date().getFullYear();

// Homepage content and a short terminal animation.
const homepageElements = {
    title: document.getElementById("hero-role"),
    intro: document.getElementById("hero-intro"),
    location: document.getElementById("hero-location"),
    status: document.getElementById("hero-status"),
};
const homepageAvailability = document.getElementById("hero-availability");
const typedRole = document.getElementById("typed-role");
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const terminalText = typedRole.textContent.trim();
let stopTerminalTyping = null;

function displayTerminal(animate) {
    stopTerminalTyping?.();
    const terminal = typedRole.closest(".hero-terminal");
    const text = localText(publishedPortfolio?.profile.homepage?.terminal) || translate(terminalText);
    const line = Array.from(text);
    if (!animate || prefersReducedMotion.matches) {
        typedRole.textContent = line.join("");
        return;
    }
    let visible = 0;
    let timer;

    function finishTyping() {
        clearTimeout(timer);
        typedRole.textContent = line.join("");
        terminal.classList.remove("is-typing");
        prefersReducedMotion.removeEventListener("change", finishTyping);
        stopTerminalTyping = null;
    }

    function typeNextCharacter() {
        visible += 1;
        typedRole.textContent = line.slice(0, visible).join("");
        if (visible >= line.length) {
            finishTyping();
            return;
        }
        timer = setTimeout(typeNextCharacter, line[visible - 1] === "/" ? 125 : 28);
    }

    stopTerminalTyping = finishTyping;
    typedRole.textContent = "";
    terminal.classList.add("is-typing");
    prefersReducedMotion.addEventListener("change", finishTyping);
    timer = setTimeout(typeNextCharacter, 180);
}

// Send contact messages through Formspree without leaving the page.
const contactForm = document.getElementById("contact-form");
const contactSubmit = document.getElementById("contact-submit");
const contactFeedback = document.getElementById("contact-feedback");
const contactFields = ["name", "email", "subject", "message"].map(
    (name) => contactForm.elements.namedItem(name)
);
const contactButtonLabel = contactSubmit.textContent.trim();
let contactSending = false;
let currentContactFeedback = "";
let contactServiceDetails = "";

contactForm.addEventListener("invalid", function (event) {
    event.preventDefault();
    if (contactForm.querySelector(":invalid") !== event.target) return;
    const message = event.target.validity.typeMismatch
        ? "Enter a valid email address." : "Please complete all four fields before sending.";
    showContactFeedback(message, "error");
    event.target.focus();
}, true);

function showContactFeedback(message, state, details = "") {
    contactFeedback.dataset.state = state;
    currentContactFeedback = message;
    contactServiceDetails = details;
    contactFeedback.textContent = pageLanguage === "en" && details ? details : translate(message);
}

contactForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (contactSending || !contactForm.reportValidity()) return;

    const formData = new FormData(contactForm);
    for (const field of contactFields) {
        const value = field.value.trim();
        if (!value) {
            showContactFeedback("Please complete all four fields before sending.", "error");
            field.focus();
            return;
        }
        formData.set(field.name, value);
    }

    // Formspree also checks this honeypot on submissions it receives.
    if (formData.get("_gotcha")) {
        showContactFeedback("The message could not be submitted. Please reload the page and try again.", "error");
        return;
    }

    contactSending = true;
    contactSubmit.disabled = true;
    contactSubmit.textContent = translate("Sending…");
    for (const field of contactFields) field.readOnly = true;
    showContactFeedback("Sending your message…", "sending");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);

    try {
        const response = await fetch(contactForm.action, {
            method: contactForm.method.toUpperCase(),
            body: formData,
            headers: { Accept: "application/json" },
            redirect: "error",
            signal: controller.signal,
        });

        const result = await response.json().catch(() => null);
        const errors = Array.isArray(result?.errors)
            ? result.errors.map((error) => error?.message).filter((message) => typeof message === "string" && message.trim())
            : [];

        const accepted = result?.ok === true || (typeof result?.next === "string" && result.next.length > 0);
        if (response.ok && accepted && result.ok !== false && !result.error && !errors.length) {
            contactForm.reset();
            showContactFeedback("Thanks. Your message was sent.", "success");
        } else if (response.status === 429) {
            showContactFeedback("The form has reached its submission limit. Please try again later.", "error");
        } else {
            showContactFeedback("Formspree could not accept the message. Please try again later.", "error", errors.join(" "));
        }
    } catch (error) {
        const message = error.name === "AbortError"
            ? "The request timed out. We could not confirm delivery. Your message is still here."
            : "We could not confirm delivery. Check your connection before trying again.";
        showContactFeedback(message, "error");
    } finally {
        clearTimeout(timeout);
        for (const field of contactFields) field.readOnly = false;
        contactSubmit.textContent = translate(contactButtonLabel);
        contactSubmit.disabled = false;
        contactSending = false;
    }
});

contactForm.addEventListener("input", function () {
    if (!contactSending) showContactFeedback("", "");
});
contactSubmit.disabled = false;

// Copy public email
const publicEmail = document.getElementById("public-email");
const copyEmailButton = document.getElementById("copy-email");
const copyFeedback = document.getElementById("copy-feedback");
copyEmailButton.addEventListener("click", async function () {
    if (!document.getElementById("email-placeholder").hidden) {
        copyFeedback.textContent = translate("No public email has been configured yet.");
        return;
    }
    try {
        await navigator.clipboard.writeText(publicEmail.textContent.trim());
        copyFeedback.textContent = translate("Email address copied.");
    } catch {
        const range = document.createRange();
        range.selectNodeContents(publicEmail);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        copyFeedback.textContent = translate("Email address selected. Press Ctrl+C to copy it.");
    }
});
copyEmailButton.hidden = false;

// Public preferences are separate from the private editor's saved content.
const visitorPreferences = { theme: "dark", pinned: false };

try {
    if (localStorage.getItem("portfolio-public-theme") === "light") visitorPreferences.theme = "light";
    visitorPreferences.pinned = localStorage.getItem("portfolio-public-pinned") === "true";
} catch {
    // The site also works when storage is unavailable.
}

function storeVisitorPreference(name, value) {
    visitorPreferences[name] = value;
    try {
        localStorage.setItem("portfolio-public-" + name, String(value));
    } catch {
        // Keep the current preference for this visit.
    }
}

// Collapsible sidebar
const menuToggle = document.getElementById("menu-toggle");
const sidebar = document.getElementById("portfolio-sidebar");
const sidebarPin = document.getElementById("sidebar-pin");
const sidebarTooltip = document.getElementById("sidebar-tooltip");
const sidebarRoot = document.documentElement;
const sidebarMobile = window.matchMedia("(max-width: 48rem)");

const sidebarLinks = Array.from(sidebar.querySelectorAll("nav a"));
const sidebarSections = sidebarLinks.map(function (link) {
    return document.getElementById(link.hash.slice(1));
});

let sidebarPinned = visitorPreferences.pinned;
let sidebarHovered = false;
let sidebarHoverTimer;

function hideSidebarTooltip() {
    sidebarTooltip.hidden = true;
}

function renderSidebar() {
    const expanded = !sidebarMobile.matches && (sidebarPinned || sidebarHovered);
    sidebarRoot.dataset.sidebar = expanded ? "expanded" : "collapsed";
    sidebarPin.setAttribute("aria-pressed", String(sidebarPinned));
    hideSidebarTooltip();
}

sidebarPin.addEventListener("click", function () {
    sidebarPinned = !sidebarPinned;
    renderSidebar();

    storeVisitorPreference("pinned", sidebarPinned);
});

sidebar.addEventListener("pointerenter", function (event) {
    if (sidebarMobile.matches || event.pointerType !== "mouse") return;

    // Leave a moment to read the tooltip before the labels appear.
    sidebarHoverTimer = setTimeout(function () {
        sidebarHovered = true;
        renderSidebar();
    }, 450);
});

sidebar.addEventListener("pointerleave", function () {
    clearTimeout(sidebarHoverTimer);
    sidebarHovered = false;
    renderSidebar();
});

function showSidebarTooltip(item) {
    if (sidebarMobile.matches || sidebarRoot.dataset.sidebar === "expanded") return;

    const itemBox = item.getBoundingClientRect();
    sidebarTooltip.textContent = item.getAttribute("aria-label") ||
        item.querySelector(".sidebar-label").textContent;
    sidebarTooltip.style.left = (sidebar.getBoundingClientRect().right + 8) + "px";
    sidebarTooltip.style.top = (itemBox.top + itemBox.height / 2) + "px";
    sidebarTooltip.hidden = false;
}

sidebar.querySelectorAll(".sidebar-item").forEach(function (item) {
    item.addEventListener("pointerenter", function (event) {
        if (event.pointerType === "mouse") showSidebarTooltip(item);
    });
    item.addEventListener("pointerleave", hideSidebarTooltip);
    item.addEventListener("focus", function () {
        showSidebarTooltip(item);
    });
    item.addEventListener("blur", hideSidebarTooltip);
});

sidebar.addEventListener("scroll", hideSidebarTooltip, { passive: true });

function setSidebarMenuOpen(isOpen) {
    menuToggle.setAttribute("aria-expanded", String(isOpen));
    menuToggle.textContent = translate(isOpen ? "Close menu" : "Menu");
    updateSidebarActiveLink();
}

function isSidebarMenuOpen() {
    return sidebarMobile.matches &&
        menuToggle.getAttribute("aria-expanded") === "true";
}

menuToggle.addEventListener("click", function () {
    setSidebarMenuOpen(!isSidebarMenuOpen());
});

document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;

    hideSidebarTooltip();
    if (isSidebarMenuOpen()) {
        setSidebarMenuOpen(false);
        menuToggle.focus();
    }
});

document.addEventListener("click", function (event) {
    if (
        isSidebarMenuOpen() &&
        !sidebar.contains(event.target) &&
        !menuToggle.contains(event.target)
    ) {
        const focusWasInside = sidebar.contains(document.activeElement);
        setSidebarMenuOpen(false);
        if (focusWasInside) menuToggle.focus();
    }
});

sidebarLinks.forEach(function (link, index) {
    link.addEventListener("click", function () {
        if (isSidebarMenuOpen()) setSidebarMenuOpen(false);

        const section = sidebarSections[index];
        if (!section) return;
        section.tabIndex = -1;
        section.focus({ preventScroll: true });
    });
});

function updateSidebarActiveLink() {
    const readingLine = Math.min(window.innerHeight * 0.25, 160);
    let activeIndex = 0;

    sidebarSections.forEach(function (section, index) {
        if (section && section.getBoundingClientRect().top <= readingLine) {
            activeIndex = index;
        }
    });

    const atBottom = window.scrollY > 0 &&
        window.scrollY + window.innerHeight >= sidebarRoot.scrollHeight - 2;

    if (atBottom) activeIndex = sidebarLinks.length - 1;

    sidebarLinks.forEach(function (link, index) {
        if (index === activeIndex) {
            link.setAttribute("aria-current", "location");
        } else {
            link.removeAttribute("aria-current");
        }
    });
}

sidebarMobile.addEventListener("change", function () {
    clearTimeout(sidebarHoverTimer);
    sidebarHovered = false;
    setSidebarMenuOpen(false);
    renderSidebar();
});

window.addEventListener("scroll", updateSidebarActiveLink, { passive: true });
window.addEventListener("resize", updateSidebarActiveLink);
document.body.addEventListener("transitionend", function (event) {
    if (event.target === document.body) updateSidebarActiveLink();
});

sidebarPin.hidden = false;
menuToggle.hidden = false;
renderSidebar();
updateSidebarActiveLink();

// Light and dark theme
const themeToggle = document.getElementById("theme-toggle");
const pageRoot = document.documentElement;
const visitorTheme = document.getElementById("visitor-theme");
function applyTheme(theme) {
    pageRoot.dataset.theme = theme;
    visitorTheme.value = theme;
    themeToggle.querySelector(".sidebar-label").textContent = translate(theme === "light"
        ? "Switch to dark mode" : "Switch to light mode");
}
applyTheme(visitorPreferences.theme);

visitorTheme.addEventListener("change", function () {
    const theme = visitorTheme.value === "light" ? "light" : "dark";
    applyTheme(theme);
    storeVisitorPreference("theme", theme);
});

themeToggle.addEventListener("click", function () {
    const nextTheme = pageRoot.dataset.theme === "light" ? "dark" : "light";
    applyTheme(nextTheme);
    storeVisitorPreference("theme", nextTheme);
});
themeToggle.hidden = false;

// Section reveal animations
if ("IntersectionObserver" in window) {
    const sections = document.querySelectorAll("main > section");
    const sectionObserver = new IntersectionObserver(function (entries) {
        for (const entry of entries) {
            if (entry.isIntersecting) {
                entry.target.classList.add("section-reveal");
                sectionObserver.unobserve(entry.target);
            }
        }
    });
    for (const section of sections) sectionObserver.observe(section);
}

// One modal serves every card. Each card keeps its own selected image.
const galleryViewer = document.getElementById("gallery-viewer");
const viewerImage = galleryViewer.querySelector("[data-viewer-image]");
const viewerTitle = document.getElementById("gallery-viewer-title");
const viewerDescription = document.getElementById("gallery-viewer-description");
const viewerCount = galleryViewer.querySelector("[data-viewer-count]");
const viewerPrevious = galleryViewer.querySelector("[data-viewer-previous]");
const viewerNext = galleryViewer.querySelector("[data-viewer-next]");
const galleryTemplate = document.getElementById("project-gallery-template");
let openGallery = null;

galleryViewer.querySelector("[data-viewer-close]").addEventListener("click", () => galleryViewer.close());
viewerPrevious.addEventListener("click", () => openGallery?.move(-1));
viewerNext.addEventListener("click", () => openGallery?.move(1));

galleryViewer.addEventListener("keydown", (event) => {
    const direction = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
    if (!direction) return;
    event.preventDefault();
    openGallery?.move(direction);
});

galleryViewer.addEventListener("close", () => {
    viewerImage.removeAttribute("src");
    openGallery?.stage.focus();
    openGallery = null;
});

function renderProjectCard(card, project) {
    card.querySelector("[data-project-title]").textContent = project.title;
    card.querySelector("[data-project-description]").textContent = project.description;
    const status = card.querySelector(".project-status");
    status.textContent = project.status;
    status.hidden = !project.status;
    for (const field of ["repository", "demo"]) {
        const link = card.querySelector("[data-project-" + field + "]");
        link.hidden = !project[field];
        if (project[field]) link.href = project[field];
        else link.removeAttribute("href");
    }

    const mount = card.querySelector("[data-project-gallery]");
    mount.replaceChildren();
    card.querySelector(".project-preview").hidden = project.images.length > 0;
    if (!project.images.length) return;

    const gallery = galleryTemplate.content.firstElementChild.cloneNode(true);
    translateTree(gallery);
    gallery.setAttribute("aria-label", translate("{title} screenshots", { title: project.title }));
    const stage = gallery.querySelector(".gallery-stage");
    const stageImage = stage.querySelector("img");
    const title = gallery.querySelector("[data-image-title]");
    const description = gallery.querySelector("[data-image-description]");
    const counter = gallery.querySelector("[data-gallery-count]");
    const previous = gallery.querySelector("[data-gallery-previous]");
    const next = gallery.querySelector("[data-gallery-next]");
    const thumbnailList = gallery.querySelector(".gallery-thumbnails");
    let selected = project.cover;
    const slides = project.images.map((image, index) => {
        const url = image.file;
        return { url, title: image.title || translate("Screenshot {number}", { number: index + 1 }), description: image.description };
    });
    const hasMultiple = slides.length > 1;
    previous.disabled = next.disabled = !hasMultiple;
    thumbnailList.hidden = !hasMultiple;

    const thumbnails = slides.map((slide, index) => {
        const button = document.createElement("button");
        const image = document.createElement("img");
        button.className = "gallery-thumbnail";
        button.type = "button";
        button.setAttribute("aria-label", (index + 1) + ". " + slide.title);
        image.alt = "";
        image.src = slide.url;
        button.append(image);
        button.addEventListener("click", () => select(index));
        thumbnailList.append(button);
        return button;
    });

    function select(index) {
        selected = (index + slides.length) % slides.length;
        const slide = slides[selected];
        const position = (selected + 1) + " / " + slides.length;
        stageImage.src = slide.url;
        stageImage.alt = slide.title;
        stage.setAttribute("aria-label", translate("Open fullscreen preview: {title}", { title: slide.title }));
        title.textContent = slide.title;
        description.textContent = slide.description;
        counter.textContent = position;
        thumbnails.forEach((button, index) => {
            if (index === selected) button.setAttribute("aria-current", "true");
            else button.removeAttribute("aria-current");
        });
        if (openGallery === controls) {
            viewerTitle.textContent = slide.title;
            viewerDescription.textContent = slide.description;
            viewerImage.src = slide.url;
            viewerImage.alt = slide.title;
            viewerCount.textContent = position;
            viewerPrevious.disabled = viewerNext.disabled = !hasMultiple;
        }
    }

    const controls = { stage, move: (delta) => select(selected + delta) };
    previous.addEventListener("click", () => controls.move(-1));
    next.addEventListener("click", () => controls.move(1));
    gallery.addEventListener("keydown", (event) => {
        const direction = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
        if (!direction || !hasMultiple) return;
        event.preventDefault();
        controls.move(direction);
        if (thumbnailList.contains(event.target)) thumbnails[selected].focus();
    });
    stage.addEventListener("click", () => {
        openGallery = controls;
        select(selected);
        galleryViewer.showModal();
    });

    select(selected);
    mount.append(gallery);
}

const cvDownload = document.getElementById("download-cv");

const contentSections = ["education", "skills", "experience", "projects", "certifications"];
const projectCardTemplate = document.getElementById("project-card-template");
let publishedPortfolio;

function localText(value) {
    const preferred = value?.[pageLanguage];
    if (typeof preferred === "string" && preferred.trim()) return preferred.trim();
    return typeof value?.en === "string" ? value.en.trim() : "";
}

function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
}

function appendText(parent, tag, text) {
    if (text) parent.append(element(tag, text));
}

function textList(parent, values) {
    parent.replaceChildren(...(values || []).map(localText).filter(Boolean).map((text) => element("li", text)));
}

function httpsLink(value) {
    try {
        const url = new URL(value);
        return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
    } catch {
        return "";
    }
}

function timeElement(value) {
    if (typeof value !== "string" || !/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(value)) return null;
    const fullDate = value.length === 4 ? value + "-01-01" : value.length === 7 ? value + "-01" : value;
    const date = new Date(fullDate + "T00:00:00Z");
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== fullDate) return null;
    const precision = value.length === 4 ? {} : value.length === 7 ? { month: "long" } : { month: "long", day: "numeric" };
    const label = new Intl.DateTimeFormat(pageLanguage, { year: "numeric", timeZone: "UTC", ...precision }).format(date);
    const time = element("time", label);
    time.dateTime = value;
    return time;
}

function renderPeriod(entry, start, end, current = false) {
    const from = timeElement(start);
    const to = current ? document.createTextNode(translate("Present")) : timeElement(end);
    if (!from && !to) return;
    const line = element("p", "", "experience-period");
    if (from) line.append(from);
    if (from && to) line.append(" – ");
    if (to) line.append(to);
    entry.append(line);
}

function renderSection(name, entries, renderEntry) {
    document.getElementById("portfolio-" + name).replaceChildren(...entries.map(renderEntry));
}

function renderExpertise(item) {
    const article = element("article", "", "expertise-card");
    const icon = Array.from(document.querySelectorAll("[data-expertise-icon]"))
        .find((template) => template.dataset.expertiseIcon === item.icon);
    if (icon) article.append(icon.content.cloneNode(true));
    appendText(article, "h3", localText(item.title));
    appendText(article, "p", localText(item.description));
    return article;
}

function renderEducation(item) {
    const entry = element("li", "", "timeline-entry");
    renderPeriod(entry, item.start, item.end);
    appendText(entry, "h3", localText(item.school));
    appendText(entry, "p", localText(item.qualification));
    appendText(entry, "p", localText(item.location));
    return entry;
}

function renderExperience(item) {
    const entry = element("li", "", "timeline-entry");
    renderPeriod(entry, item.start, item.end, item.current === true);
    appendText(entry, "h3", localText(item.position));
    appendText(entry, "p", [item.company, localText(item.location)].filter(Boolean).join(" · "));
    appendText(entry, "p", [localText(item.employmentType), localText(item.department)].filter(Boolean).join(" · "));
    appendText(entry, "p", localText(item.description));
    const responsibilityList = element("ul");
    textList(responsibilityList, item.responsibilities);
    if (responsibilityList.childElementCount) {
        entry.append(element("h4", translate("Responsibilities")), responsibilityList);
    }
    for (const group of item.learning || []) {
        const items = element("ul");
        textList(items, group.items);
        if (items.childElementCount) {
            appendText(entry, "h4", localText(group.title));
            entry.append(items);
        }
    }
    return entry;
}

function renderSkills(item) {
    const card = element("article", "", "skill-card");
    appendText(card, "h3", localText(item.title));
    const tags = element("ul", "", "skill-tags");
    textList(tags, item.technologies);
    card.append(tags);
    return card;
}

function renderProject(item) {
    const card = projectCardTemplate.content.firstElementChild.cloneNode(true);
    translateTree(card);
    textList(card.querySelector(".skill-tags"), item.technologies);
    textList(card.querySelector("details ul"), item.details);
    card.querySelector("details").hidden = !card.querySelector("details li");
    const slides = (item.screenshots || []).filter((shot) => shot.file);
    const cover = slides.findIndex((shot) => shot.file === item.cover);
    if (item.cover && cover < 0) slides.unshift({ file: item.cover });
    renderProjectCard(card, {
        title: localText(item.title),
        description: localText(item.description),
        status: localText(item.status),
        repository: httpsLink(item.repository),
        demo: httpsLink(item.demo),
        cover: Math.max(0, cover),
        images: slides.map((shot) => ({
            file: shot.file,
            title: localText(shot.title),
            description: localText(shot.description),
        })),
    });
    return card;
}

function renderCertification(item) {
    const entry = element("li", "", "timeline-entry");
    const date = timeElement(item.date);
    if (date) entry.append(date);
    const title = localText(item.title);
    appendText(entry, "h3", title);
    appendText(entry, "p", localText(item.issuer));
    const credential = httpsLink(item.credential);
    if (credential) {
        const link = element("a", translate("View credential"));
        link.href = credential;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        entry.append(link);
    }
    if (item.image) {
        const image = element("img", "", "certificate-image");
        image.src = item.image;
        image.alt = title;
        image.loading = "lazy";
        image.decoding = "async";
        entry.append(image);
    }
    return entry;
}

function renderPortfolio(portfolio) {
    const { profile, education, skills, experience, projects, certifications } = portfolio;
    const name = profile.name || document.getElementById("portfolio-name").textContent;
    document.getElementById("portfolio-name").textContent = name;
    document.getElementById("footer-name").textContent = name;
    document.title = name + " | Portfolio";
    for (const [key, node] of Object.entries(homepageElements)) {
        node.textContent = localText(profile.homepage?.[key]);
    }
    homepageAvailability.hidden = profile.homepage?.available !== true;

    renderSection("expertise", profile.expertise || [], renderExpertise);
    renderSection("about", profile.about || [], (paragraph) => element("p", localText(paragraph)));
    renderSection("education", education, renderEducation);
    renderSection("skills", skills, renderSkills);
    renderSection("experience", experience, renderExperience);
    renderSection("projects", projects, renderProject);
    renderSection("certifications", certifications, renderCertification);
    document.getElementById("certifications-empty").hidden = certifications.length > 0;
    document.getElementById("portfolio-certifications").hidden = certifications.length === 0;

    const contact = profile.contact || {};
    publicEmail.textContent = contact.email || "you@example.com";
    copyFeedback.textContent = "";
    document.getElementById("email-placeholder").hidden = Boolean(contact.email);
    for (const service of ["linkedin", "github"]) {
        const address = httpsLink(contact[service]);
        document.getElementById(service + "-placeholder").hidden = Boolean(address);
        for (const prefix of ["public-", "hero-"]) {
            const link = document.getElementById(prefix + service);
            link.hidden = !address;
            if (address) link.href = address;
            else link.removeAttribute("href");
        }
    }

    const slot = document.querySelector("[data-photo-slot]");
    slot.querySelector(".published-image")?.remove();
    const placeholder = slot.querySelector("[data-photo-placeholder]");
    placeholder.hidden = Boolean(profile.profile);
    slot.toggleAttribute("data-has-image", Boolean(profile.profile));
    slot.querySelector("figcaption").textContent = profile.profile ? name : translate("Profile photo placeholder");
    if (profile.profile) {
        const image = element("img", "", "published-image");
        image.alt = translate("Portrait of {name}", { name });
        image.src = profile.profile;
        placeholder.after(image);
    }
    cvDownload.hidden = !profile.cv;
    if (profile.cv) cvDownload.href = profile.cv;
    else cvDownload.removeAttribute("href");
}

// Pages CMS stores paths under /assets. Resolve them relative to this site.
const mediaTypes = {
    jpg: [0xff, 0xd8, 0xff], jpeg: [0xff, 0xd8, 0xff],
    png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    webp: [0x52, 0x49, 0x46, 0x46, null, null, null, null, 0x57, 0x45, 0x42, 0x50],
    pdf: [0x25, 0x50, 0x44, 0x46, 0x2d],
};
const checkedMedia = new Map();

async function checkMedia(path, signature, maxBytes) {
    try {
        const response = await fetch(path, { redirect: "error" });
        if (!response.ok || !response.body || Number(response.headers.get("Content-Length")) > maxBytes) {
            await response.body?.cancel();
            return "";
        }
        const reader = response.body.getReader();
        const header = new Uint8Array(signature.length);
        let size = 0;
        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            if (size < header.length) header.set(value.subarray(0, header.length - size), size);
            size += value.length;
            if (size > maxBytes || (size >= header.length && !signature.every((byte, i) => byte === null || header[i] === byte))) {
                await reader.cancel();
                return "";
            }
        }
        return size >= header.length ? path : "";
    } catch {
        return "";
    }
}

function publicMedia(value, kind = "image") {
    if (typeof value !== "string") return "";
    const match = /^\/?(assets\/(?:[a-z0-9_-]+\/)*[a-z0-9_-][a-z0-9._-]*\.(jpe?g|png|webp|pdf))$/i.exec(value);
    if (!match) return "";
    const [, path, suffix] = match;
    const extension = suffix.toLowerCase();
    const pdf = kind === "pdf";
    if ((extension === "pdf") !== pdf) return "";
    if (!checkedMedia.has(path)) {
        checkedMedia.set(path, checkMedia(path, mediaTypes[extension], (pdf ? 5 : 2) * 1024 * 1024));
    }
    return checkedMedia.get(path);
}

async function loadPortfolioData() {
    const files = ["portfolio-public.json", ...contentSections.map((name) => "content/" + name + ".json")];
    const [profile, education, skills, experience, projects, certifications] = await Promise.all(files.map(async (path) => {
        const response = await fetch(path, { cache: "no-cache" });
        if (!response.ok) throw new Error("Could not load " + path);
        return response.json();
    }));
    if (!profile || typeof profile !== "object" || Array.isArray(profile) ||
        ![education, skills, experience, projects, certifications].every(Array.isArray)) {
        throw new Error("Unexpected portfolio data format.");
    }

    await Promise.all([
        Promise.resolve(publicMedia(profile.profile)).then((path) => { profile.profile = path; }),
        Promise.resolve(publicMedia(profile.cv, "pdf")).then((path) => { profile.cv = path; }),
        ...projects.map(async (project) => {
            const cover = publicMedia(project.cover);
            const screenshots = (project.screenshots || []).map(async (shot) => ({
                ...shot, file: await publicMedia(shot.image),
            }));
            project.cover = await cover;
            project.screenshots = await Promise.all(screenshots);
        }),
        ...certifications.map(async (item) => { item.image = await publicMedia(item.image); }),
    ]);
    return { profile, education, skills, experience, projects, certifications };
}

// The public Settings panel contains display preferences only.
const settingsToggle = document.getElementById("settings-toggle");
const settingsDialog = document.getElementById("portfolio-settings");
const settingsFeedback = document.getElementById("settings-feedback");
const closeSettings = document.getElementById("close-settings");

settingsToggle.addEventListener("click", function () {
    if (isSidebarMenuOpen()) setSidebarMenuOpen(false);
    hideSidebarTooltip();
    settingsFeedback.textContent = "";
    settingsDialog.showModal();
});

closeSettings.addEventListener("click", () => settingsDialog.close());

settingsDialog.addEventListener("close", function () {
    if (sidebarMobile.matches) menuToggle.focus();
});

const languageSelect = document.getElementById("portfolio-language-select");

function applyPageLanguage() {
    document.documentElement.lang = pageLanguage;
    languageSelect.value = pageLanguage;
    translateTree(document.body);
    setSidebarMenuOpen(isSidebarMenuOpen());
    applyTheme(pageRoot.dataset.theme);
    hideSidebarTooltip();
    contactSubmit.textContent = translate(contactSending ? "Sending…" : contactButtonLabel);
    if (currentContactFeedback) {
        showContactFeedback(currentContactFeedback, contactFeedback.dataset.state, contactServiceDetails);
    }

    if (publishedPortfolio) renderPortfolio(publishedPortfolio);
    displayTerminal(false);
}

languageSelect.addEventListener("change", function () {
    pageLanguage = languageSelect.value === "fr" ? "fr" : "en";
    applyPageLanguage();

    try {
        localStorage.setItem(languageStorageKey, pageLanguage);
        settingsFeedback.textContent = translate("Language preference saved.");
    } catch {
        settingsFeedback.textContent = translate("The language was changed for this visit. Browser storage is unavailable.");
    }
});

applyPageLanguage();
loadPortfolioData().then((portfolio) => {
    publishedPortfolio = portfolio;
    renderPortfolio(portfolio);
    displayTerminal(true);
}).catch((error) => {
    document.getElementById("portfolio-load-error").hidden = false;
    console.warn("Public portfolio content could not be loaded:", error);
});
settingsToggle.hidden = false;

/* ========================================
OPEN EXTERNAL LINKS IN A NEW TAB
======================================== */

const externalPortfolioLinks = document.querySelectorAll(
    'a[href^="https://"], ' +
    'a[href^="http://"], ' +
    '#public-linkedin, ' +
    '#public-github, ' +
    '[data-project-repository], ' +
    '[data-project-demo]'
);

externalPortfolioLinks.forEach(function (link) {
    link.setAttribute("target", "_blank");
    link.setAttribute("rel", "noopener noreferrer");
});
