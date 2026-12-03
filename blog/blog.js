(() => {
    const root = document.documentElement;
    const languageField = document.querySelector('#blog-language');
    const themeField = document.querySelector('#blog-theme');
    const languageKey = 'portfolio-language';
    const themeKey = 'portfolio-public-theme';
    const languageNodes = [...document.querySelectorAll('[data-blog-lang]')];
    const options = [...document.querySelectorAll('option[data-en]')];
    let language = read(languageKey) === 'fr' ? 'fr' : 'en';

    function read(key) {
        try { return localStorage.getItem(key); } catch { return null; }
    }

    function save(key, value) {
        try { localStorage.setItem(key, value); } catch {}
    }

    function applyLanguage() {
        root.lang = language;
        languageField.value = language;
        for (const node of languageNodes) node.hidden = node.dataset.blogLang !== language;
        for (const option of options) option.textContent = option.dataset[language];
        const nav = document.querySelector('.blog-header nav');
        nav.setAttribute('aria-label', language === 'fr' ? nav.dataset.labelFr : 'Portfolio and blog');
        const title = [...document.querySelectorAll('[data-blog-title]')].find(item => !item.closest('[hidden]'));
        if (title) document.title = title.textContent.trim() + ' | ' + document.body.dataset.portfolioName;
        updateResults();
    }

    function applyTheme(theme) {
        root.dataset.theme = theme;
        themeField.value = theme;
    }

    const listing = document.querySelector('#blog-articles');
    const search = document.querySelector('#blog-search');
    const category = document.querySelector('#blog-category');
    const sort = document.querySelector('#blog-sort');
    const feedback = document.querySelector('#blog-results');
    const normalize = value => value.normalize('NFKD').replace(/\p{Mark}/gu, '').toLowerCase();
    const cards = [...document.querySelectorAll('[data-article]')].map(card => ({
        card, text: normalize(card.textContent), date: card.dataset.date,
    }));

    function updateResults() {
        if (!search) return;
        const query = normalize(search.value).trim().split(/\s+/).filter(Boolean);
        const direction = sort.value === 'oldest' ? 1 : -1;
        const ordered = cards.slice().sort((a, b) => direction * a.date.localeCompare(b.date));
        let visible = 0;
        for (const { card, text } of ordered) {
            const matches = (!category.value || card.dataset.category === category.value) && query.every(word => text.includes(word));
            card.hidden = !matches;
            if (matches) visible++;
            listing.append(card);
        }
        if (!visible) feedback.textContent = language === 'fr' ? 'Aucun article ne correspond à votre recherche.' : 'No articles match your search.';
        else feedback.textContent = visible + (visible === 1 ? ' article' : ' articles');
    }

    search?.addEventListener('input', updateResults);
    category?.addEventListener('change', updateResults);
    sort?.addEventListener('change', updateResults);
    languageField.addEventListener('change', () => {
        language = languageField.value;
        save(languageKey, language);
        applyLanguage();
    });
    themeField.addEventListener('change', () => {
        applyTheme(themeField.value);
        save(themeKey, themeField.value);
    });
    applyTheme(read(themeKey) === 'light' ? 'light' : 'dark');
    // An article link to an English/French heading should show that language before scrolling.
    const targetLanguage = location.hash.match(/^#heading-(en|fr)-/)?.[1];
    if (targetLanguage) language = targetLanguage;
    applyLanguage();
    if (targetLanguage) requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView());
    for (const controls of document.querySelectorAll('[data-blog-controls]')) controls.hidden = false;

    if (!navigator.clipboard?.writeText) return;
    const copyFeedback = document.createElement('p');
    copyFeedback.className = 'blog-sr-only';
    copyFeedback.setAttribute('role', 'status');
    document.querySelector('main').append(copyFeedback);
    for (const button of document.querySelectorAll('[data-copy-code]')) {
        button.hidden = false;
        button.addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText(button.closest('.blog-code').querySelector('code').textContent);
                copyFeedback.textContent = language === 'fr' ? 'Code copié.' : 'Code copied.';
            } catch {
                copyFeedback.textContent = language === 'fr' ? 'Impossible de copier le code.' : 'Could not copy the code.';
            }
        });
    }
})();
