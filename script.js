// The script is loaded with `defer`, so the DOM is ready when this runs.
// `js-active` switches on the CSS hidden states used by reveals; without JS
// everything simply stays visible.
document.body.classList.add('js-active');

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

// Run `fn(element)` once, the first time each element scrolls into view.
function onFirstView(elements, options, fn) {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            observer.unobserve(entry.target);
            fn(entry.target);
        });
    }, options);
    elements.forEach((el) => observer.observe(el));
}

/* ---------- Custom cursor ---------- */
if (finePointer) {
    const cursor = $('.custom-cursor');
    document.addEventListener('mousemove', (e) => {
        cursor.style.translate = `${e.clientX}px ${e.clientY}px`;
        cursor.classList.add('on');
        cursor.classList.toggle('hover', !!e.target.closest('a, button'));
    }, { passive: true });
}

/* ---------- Header + dot navigator state ---------- */
{
    const header = $('#site-header');
    const dotNav = $('#dot-nav');
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const { id } = entry.target;
            const onBlue = id === 'cover' || id === 'contact';
            header.classList.toggle('on-dark', onBlue);
            header.classList.toggle('on-cover', id === 'cover');
            dotNav.classList.toggle('on-dark', onBlue);
            $$('.dot', dotNav).forEach((dot) => {
                const active = dot.getAttribute('href') === `#${id}`;
                dot.classList.toggle('active', active);
                if (active) dot.setAttribute('aria-current', 'true');
                else dot.removeAttribute('aria-current');
            });
        });
    }, { rootMargin: '-20% 0px -60% 0px' });
    $$('main > section').forEach((section) => observer.observe(section));
}

/* ---------- Scroll progress ---------- */
{
    const bar = $('#scroll-progress');
    let queued = false;
    const update = () => {
        queued = false;
        const max = document.documentElement.scrollHeight - innerHeight;
        bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    };
    addEventListener('scroll', () => {
        if (!queued) { queued = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
}

/* ---------- Section titles wipe in ----------
   Observe the title's parent, not the title: the title starts fully clipped,
   and a fully clipped element never counts as intersecting. */
onFirstView(
    $$('.section-title').map((title) => title.parentElement),
    { rootMargin: '0px 0px -15% 0px' },
    (parent) => $('.section-title', parent).classList.add('title-in'),
);

/* ---------- Stat counters ---------- */
if (!reducedMotion) {
    onFirstView($$('.profile-stats'), { threshold: 0.5 }, (block) => {
        $$('[data-count]', block).forEach((el) => {
            const target = Number(el.dataset.count);
            const decimals = (el.dataset.count.split('.')[1] || '').length;
            const start = performance.now();
            const step = (now) => {
                const p = Math.min((now - start) / 1200, 1);
                el.textContent = (target * (1 - (1 - p) ** 3)).toFixed(decimals);
                if (p < 1) requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
        });
    });
}

/* ---------- Experience cards tilt toward the cursor ---------- */
if (finePointer && !reducedMotion) {
    $$('.experience-card').forEach((card) => {
        card.addEventListener('mousemove', (e) => {
            const r = card.getBoundingClientRect();
            const x = (e.clientX - r.left) / r.width - 0.5;
            const y = (e.clientY - r.top) / r.height - 0.5;
            card.style.transform = `perspective(900px) rotateX(${-y * 5}deg) rotateY(${x * 5}deg) translateY(-6px)`;
        });
        card.addEventListener('mouseleave', () => { card.style.transform = ''; });
    });
}

/* ---------- Ask my resume ----------
   A small retrieval engine. Every [data-chunk] element on the page is a
   passage; passages and questions become TF-IDF vectors, and the passages
   with the highest cosine similarity are quoted with a link to their source.
   data-terms adds words people ask with that the text itself doesn't use. */
{
    const STOP = new Set(('a an and any are as at be been by can could did do does for from had has have he her his how i in is it ' +
        'me my of on or s she so tell that the their them they this to us was we were what when where which will with would ' +
        'you your arun know used use using work worked').split(' '));
    const MIN_SCORE = 0.07;
    const MAX_RESULTS = 3;

    // Light stemming, so "publications" and "published" meet at "public"/"publish".
    const stem = (word) => (word.length > 4 ? word.replace(/(ations?|ings?|ers?|ed|es|s|e)$/, '') : word);
    const tokenize = (text) => (text.toLowerCase().match(/[a-z0-9]+/g) || [])
        .filter((word) => !STOP.has(word))
        .map(stem);
    const tidy = (text) => text.replace(/\s+/g, ' ').trim();

    const snippetOf = (el) => {
        const source = $('[data-snippet]', el) || el;
        if (source.matches('.skills-container')) return $$('li', source).map((li) => tidy(li.textContent)).join(', ');
        if (source !== el || !source.children.length) return tidy(source.textContent);
        return [...source.children].map((child) => tidy(child.textContent)).join(', ');
    };

    const chunks = $$('[data-chunk]').map((el) => ({
        el,
        label: el.dataset.chunk,
        snippet: snippetOf(el),
        // textContent joins adjacent <li>s without a space, so index the words via the HTML.
        tokens: tokenize(`${el.dataset.chunk} ${el.dataset.terms || ''} ${el.innerHTML.replace(/<[^>]*>/g, ' ')}`),
    }));

    const docFreq = new Map();
    chunks.forEach(({ tokens }) => new Set(tokens).forEach((t) => docFreq.set(t, (docFreq.get(t) || 0) + 1)));
    const idf = (t) => Math.log(1 + chunks.length / docFreq.get(t));

    // Unknown words keep the highest possible weight in the question's length, so
    // "Do you know Kubernetes?" scores low instead of matching on leftovers.
    const maxIdf = Math.log(1 + chunks.length);
    const vectorize = (tokens) => {
        const counts = new Map();
        tokens.forEach((t) => counts.set(t, (counts.get(t) || 0) + 1));
        let sumSquares = 0;
        const weights = new Map();
        counts.forEach((count, t) => {
            const w = (1 + Math.log(count)) * (docFreq.has(t) ? idf(t) : maxIdf);
            weights.set(t, w);
            sumSquares += w * w;
        });
        return { weights, norm: Math.sqrt(sumSquares) || 1 };
    };
    chunks.forEach((chunk) => { chunk.vector = vectorize(chunk.tokens); });

    const search = (question) => {
        const q = vectorize(tokenize(question));
        // Passages must contain the question's most distinctive word, so "Have you
        // built a RAG system?" doesn't also return everything that says "built".
        const keyTerm = [...q.weights.keys()].filter((t) => docFreq.has(t)).sort((a, b) => idf(b) - idf(a))[0];
        return chunks
            .filter((chunk) => chunk.vector.weights.has(keyTerm))
            .map((chunk) => {
                let dot = 0;
                q.weights.forEach((w, t) => { dot += w * (chunk.vector.weights.get(t) || 0); });
                return { chunk, score: dot / (q.norm * chunk.vector.norm) };
            })
            .filter(({ score }) => score >= MIN_SCORE)
            .sort((a, b) => b.score - a.score)
            .slice(0, MAX_RESULTS);
    };

    const make = (tag, className, text) => {
        const el = document.createElement(tag);
        el.className = className;
        if (text) el.textContent = text;
        return el;
    };

    const showSource = (el) => {
        el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
        el.tabIndex = -1;
        el.focus({ preventScroll: true });
        el.classList.add('cited');
        setTimeout(() => el.classList.remove('cited'), 2600);
    };

    const resultsEl = $('#ask-results');
    const input = $('#ask-input');

    const ask = (question) => {
        const results = search(question);
        if (!results.length) {
            const empty = make('p', 'ask-empty', 'This page doesn\'t cover that. Try asking about projects, skills, internships or education, or ');
            const mail = make('a', '', 'email me');
            mail.href = 'mailto:aruunmp@gmail.com';
            empty.append(mail, '.');
            resultsEl.replaceChildren(empty);
            return;
        }
        resultsEl.replaceChildren(...results.map(({ chunk, score }) => {
            const item = make('button', 'ask-result');
            item.type = 'button';
            const meter = make('span', 'ask-meter');
            meter.style.setProperty('--score', Math.min(score, 1));
            const head = make('span', 'ask-result-head');
            head.append(make('span', 'ask-source', chunk.label), meter, make('span', 'ask-score', score.toFixed(2)));
            item.append(head, make('span', 'ask-snippet', chunk.snippet));
            item.addEventListener('click', () => showSource(chunk.el));
            return item;
        }));
    };

    $('#ask-form').addEventListener('submit', (e) => {
        e.preventDefault();
        if (input.value.trim()) ask(input.value);
        else input.focus();
    });
    const suggestions = $$('.ask-suggestions button');
    suggestions.forEach((button) => button.addEventListener('click', () => {
        input.value = button.textContent;
        ask(button.textContent);
    }));

    input.value = suggestions[0].textContent;
    ask(input.value);
    $('#ask').hidden = false;
}

/* ---------- Local clock ---------- */
{
    const clock = $('#local-clock');
    const format = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
    const tick = () => { clock.textContent = format.format(new Date()); };
    tick();
    setInterval(tick, 10000);
}

/* ---------- Email button ----------
   Opens the mail app and also copies the address, so the button still does
   something useful when no mail app is set up. */
{
    const cta = $('.contact-email-cta');
    const label = $('#email-label');
    const address = label.textContent;

    const confetti = () => {
        const colors = ['#ffffff', '#000000', '#00f5d4'];
        const r = cta.getBoundingClientRect();
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        for (let i = 0; i < 30; i++) {
            const piece = document.createElement('span');
            piece.className = 'confetti-piece';
            piece.style.background = colors[i % colors.length];
            document.body.append(piece);
            const angle = Math.random() * Math.PI * 2;
            const distance = 90 + Math.random() * 160;
            const dx = Math.cos(angle) * distance;
            const dy = Math.sin(angle) * distance;
            piece.animate([
                { transform: `translate(${x}px, ${y}px)`, opacity: 1 },
                { transform: `translate(${x + dx}px, ${y + dy + 160}px) rotate(${Math.random() * 720 - 360}deg)`, opacity: 0 },
            ], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(0.2, 0.6, 0.3, 1)' }).onfinish = () => piece.remove();
        }
    };

    let resetTimer;
    cta.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(address);
        } catch {
            return; // clipboard blocked: the mailto link still opens
        }
        label.textContent = 'Email address copied';
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => { label.textContent = address; }, 1800);
        if (!reducedMotion) confetti();
    });
}

/* ---------- Cover: slot-machine reveal of the name ----------
   Each letter becomes a reel that rolls through random letters and lands on
   the real one, left to right. Screen readers get the plain name. */
{
    const heading = $('.hero-slot');
    const word = heading.textContent.trim();
    const spins = [];

    if (!reducedMotion) {
        const plain = document.createElement('span');
        plain.className = 'visually-hidden';
        plain.textContent = word;
        heading.replaceChildren(plain);

        [...word].forEach((char, i) => {
            const reel = document.createElement('span');
            reel.setAttribute('aria-hidden', 'true');
            if (char === ' ') {
                reel.textContent = '\u00a0';
                heading.append(reel);
                return;
            }
            reel.className = 'slot-reel';
            const sizer = document.createElement('span');
            sizer.className = 'slot-sizer';
            sizer.textContent = char;

            const strip = document.createElement('span');
            strip.className = 'slot-strip';
            const count = 16 + Math.floor(Math.random() * 8);
            for (let n = 0; n <= count; n++) {
                const cell = document.createElement('span');
                cell.textContent = n === count ? char : String.fromCharCode(65 + Math.floor(Math.random() * 26));
                strip.append(cell);
            }
            const rest = `translate(-50%, -${(count / (count + 1)) * 100}%)`;
            strip.style.transform = rest;
            reel.append(strip, sizer);
            heading.append(reel);
            spins.push(() => strip.animate(
                [{ transform: 'translate(-50%, 0)' }, { transform: rest }],
                { duration: 1000 + i * 110, delay: 300 + i * 90, easing: 'cubic-bezier(0.16, 0.9, 0.2, 1)', fill: 'backwards' },
            ));
        });
    }

    $$('.hero-load-item').forEach((el, i) => el.style.setProperty('--hero-delay', `${i * 110}ms`));

    // Two frames, so the hidden state is painted before the entrance starts.
    requestAnimationFrame(() => requestAnimationFrame(() => {
        document.body.classList.add('hero-loaded');
        // Once every reel has landed, put the plain name back in the page.
        Promise.all(spins.map((spin) => spin().finished)).then(() => { heading.textContent = word; });
    }));
}
