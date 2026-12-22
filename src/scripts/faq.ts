import { ANSWER_FORMS, plural } from '../lib/plural';
import { WORD, hits, normWithMap, queryStems, tokenize, wordMatches } from '../lib/search-text';

/*
 * Гайд — головна (/vn/) і сторінка на кожен розділ (/vn/vizy/ …).
 * Пошук іде по всіх розділах одразу: індекс /vn/search.json качаємо, щойно читач узявся шукати,
 * а результати показуємо списком замість вмісту сторінки. Клік по результату веде на сторінку
 * розділу з ?hl=запит — там знайдені слова підсвічені у відповіді.
 */

const BASE = import.meta.env.BASE_URL.replace(/\/?$/, '/');
const chapterUrl = (id: string) => `${BASE}${id}/`;

const toolbar = document.getElementById('toolbar') as HTMLElement;
const input = document.getElementById('q') as HTMLInputElement;
const form = document.getElementById('search-form') as HTMLFormElement;
const clearBtn = document.getElementById('search-clear') as HTMLButtonElement;
const status = document.getElementById('search-status') as HTMLElement;
const results = document.getElementById('results') as HTMLElement;
const empty = document.getElementById('empty') as HTMLElement;
const main = document.getElementById('faq') as HTMLElement;
const content = document.getElementById('page-content') as HTMLElement;
const searchOpen = document.getElementById('search-open') as HTMLButtonElement;
const toTop = document.getElementById('to-top') as HTMLButtonElement;
const chipsNav = document.querySelector<HTMLElement>('.chips');
const articles = [...document.querySelectorAll<HTMLElement>('article[data-qa]')];

/* ---------- Індекс: /vn/search.json ---------- */

interface Chapter {
  id: string;
  /** Номер розділу, з 1 */
  n: number;
  t: string;
}

interface Entry {
  id: string;
  /** id розділу */
  c: string;
  /** Номер питання в розділі, з 1 */
  n: number;
  t: string;
  x: string;
}

interface Doc {
  entry: Entry;
  chapter: Chapter;
  tokens: string[];
  /** Нормалізований текст відповіді — рахуємо, коли вперше знадобиться уривок */
  norm?: { out: string; map: number[] };
}

let index: Doc[] | undefined;
let loading: Promise<Doc[]> | undefined;

function loadIndex(): Promise<Doc[]> {
  if (index) return Promise.resolve(index);
  loading ??= fetch(`${BASE}search.json`)
    .then((res) => {
      if (!res.ok) throw new Error(`search.json: ${res.status}`);
      return res.json() as Promise<{ chapters: Chapter[]; items: Entry[] }>;
    })
    .then(({ chapters, items }) => {
      const byId = new Map(chapters.map((c) => [c.id, c]));
      index = items.map((entry) => ({
        entry,
        chapter: byId.get(entry.c)!,
        tokens: [...new Set([...tokenize(entry.t), ...tokenize(entry.x)])],
      }));
      return index;
    })
    .catch((error) => {
      loading = undefined; // наступна спроба — знову з мережі
      throw error;
    });
  return loading;
}

// Індекс невеликий, але качаємо його лише тоді, коли читач тягнеться до пошуку
const preload = () => loadIndex().catch(() => {});
input.addEventListener('focus', preload, { once: true });
searchOpen.addEventListener('pointerdown', preload, { once: true });

/* ---------- Пошук ---------- */

let lastQuery = '';
let run = 0;

async function search(rawQuery: string) {
  const query = rawQuery.trim();
  if (query === lastQuery) return;
  lastQuery = query;
  const current = ++run;

  clearBtn.hidden = !rawQuery;
  document.body.classList.toggle('is-searching', Boolean(query));

  if (!query) {
    results.hidden = true;
    results.replaceChildren();
    status.hidden = true;
    empty.hidden = true;
    updateNavCounts(null);
    highlight([], []);
    syncUrl('');
    announce('', 0);
    return;
  }

  let docs: Doc[];
  if (index) {
    docs = index;
  } else {
    status.hidden = false;
    status.textContent = 'Шукаю…';
    try {
      docs = await loadIndex();
    } catch {
      if (current !== run) return;
      results.hidden = true;
      empty.hidden = true;
      status.textContent = 'Пошук не завантажився — перевірте інтернет і спробуйте ще раз.';
      lastQuery = ''; // щоб той самий запит можна було повторити
      return;
    }
    if (current !== run) return; // поки качали, читач уже змінив запит
  }

  const stems = queryStems(query);
  const scored = docs.map((doc) => ({
    doc,
    matched: stems.filter((alts) => alts.some((s) => hits(doc.tokens, s))).length,
  }));

  // Спершу — всі слова запиту; якщо нічого, то найкращий частковий збіг
  let partial = false;
  let threshold = stems.length;
  if (!scored.some((r) => r.matched === threshold) && stems.length > 1) {
    threshold = Math.max(...scored.map((r) => r.matched));
    partial = threshold > 0;
  }
  const found = scored.filter((r) => threshold > 0 && r.matched >= threshold).map((r) => r.doc);

  const perSection = new Map<string, number>();
  for (const doc of found) perSection.set(doc.chapter.id, (perSection.get(doc.chapter.id) ?? 0) + 1);
  updateNavCounts(perSection);

  const flat = stems.flat();
  renderResults(found, flat, query);

  const n = found.length;
  status.hidden = n === 0;
  empty.hidden = n > 0;
  status.innerHTML = partial
    ? `Точних збігів немає — схожі: <strong>${plural(n, ANSWER_FORMS)}</strong>`
    : `Знайдено <strong>${plural(n, ANSWER_FORMS)}</strong> у всіх розділах`;

  highlight([...results.querySelectorAll('.result-q, .result-text')], flat);
  syncUrl(query);
  scrollToResults();
  announce(query, n);
}

/** Для аналітики (analytics.ts): що шукали і скільки знайшли */
function announce(query: string, found: number) {
  document.dispatchEvent(new CustomEvent('faq:search', { detail: { query, results: found } }));
}

function updateNavCounts(perSection: Map<string, number> | null) {
  for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-nav]:not([data-nav-static])')) {
    const count = link.querySelector<HTMLElement>('.chip-count');
    if (!count) continue;
    const n = perSection ? (perSection.get(link.dataset.nav!) ?? 0) : Number(count.dataset.count);
    count.textContent = String(n);
    const hide = perSection !== null && n === 0;
    (link.closest('li') ?? link).toggleAttribute('hidden', hide);
  }
}

/* ---------- Результати ---------- */

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

const pad = (n: number) => String(n).padStart(2, '0');

function renderResults(docs: Doc[], stems: string[], query: string) {
  const fragment = document.createDocumentFragment();
  let list: HTMLOListElement | undefined;
  let chapterId: string | undefined;

  for (const doc of docs) {
    const { entry, chapter } = doc;
    if (chapter.id !== chapterId) {
      chapterId = chapter.id;
      const group = el('section', 'results-group');
      group.id = `r-${chapter.id}`;
      const heading = el('h2', 'results-cat');
      const link = el('a');
      link.href = chapterUrl(chapter.id);
      link.append(el('span', 'results-num', pad(chapter.n)), chapter.t);
      heading.append(link);
      list = el('ol', 'results-list');
      group.append(heading, list);
      fragment.append(group);
    }

    const link = el('a', 'result');
    link.href = `${chapterUrl(chapter.id)}?hl=${encodeURIComponent(query)}#${entry.id}`;
    link.dataset.result = entry.id;
    link.dataset.title = entry.t;
    const body = el('span', 'result-body');
    body.append(el('span', 'result-q', entry.t), el('span', 'result-text', snippet(doc, stems)));
    link.append(el('span', 'result-num', `${chapter.n}.${entry.n}`), body);
    const item = el('li');
    item.append(link);
    list!.append(item);
  }

  results.replaceChildren(fragment);
  results.hidden = docs.length === 0;
}

const SNIPPET_CHARS = 170;

/** Уривок відповіді довкола першого знайденого слова */
function snippet(doc: Doc, stems: string[]): string {
  const text = doc.entry.x;
  const { out, map } = (doc.norm ??= normWithMap(text));
  let at = 0;
  for (const m of out.matchAll(WORD)) {
    if (stems.some((s) => wordMatches(m[0], s))) {
      at = map[m.index];
      break;
    }
  }
  // Збіг близько до початку — показуємо з початку, інакше трохи контексту перед ним
  let start = at < SNIPPET_CHARS * 0.6 ? 0 : at - 50;
  if (start > 0) start = text.lastIndexOf(' ', start) + 1;
  let end = Math.min(text.length, start + SNIPPET_CHARS);
  if (end < text.length) {
    const space = text.lastIndexOf(' ', end);
    if (space > start + 40) end = space;
  }
  let part = text.slice(start, end).trim();
  if (end < text.length) part = `${part.replace(/[\s.,;:!?…—–-]+$/, '')}…`;
  return `${start > 0 ? '…' : ''}${part}`;
}

/* ---------- Підсвітка (CSS Custom Highlight API) ---------- */

function highlight(roots: Element[], stems: string[]) {
  if (!('highlights' in CSS)) return;
  if (!stems.length) {
    CSS.highlights.delete('search');
    return;
  }
  const ranges: Range[] = [];
  for (const root of roots) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.nodeValue ?? '';
      const { out, map } = normWithMap(text);
      for (const m of out.matchAll(WORD)) {
        if (!stems.some((s) => wordMatches(m[0], s))) continue;
        const range = new Range();
        range.setStart(node, map[m.index]);
        range.setEnd(node, map[m.index + m[0].length - 1] + 1);
        ranges.push(range);
      }
    }
  }
  CSS.highlights.set('search', new Highlight(...ranges));
}

/** Підсвічує запит у відповіді, куди перейшли з пошуку (або на всій сторінці розділу) */
function highlightAnswer(query: string, target: Element | null) {
  const scope = target?.matches('[data-qa]') ? [target] : articles;
  highlight(
    scope.flatMap((a) => [...a.querySelectorAll('.qa-q, .prose')]),
    queryStems(query).flat(),
  );
}

/* ---------- URL, прокрутка ---------- */

let urlTimer: number | undefined;
function syncUrl(query: string) {
  clearTimeout(urlTimer);
  urlTimer = window.setTimeout(() => {
    const url = new URL(location.href);
    if (query) {
      url.searchParams.set('q', query);
      url.hash = '';
    } else {
      if (!url.searchParams.has('q')) return;
      url.searchParams.delete('q');
    }
    history.replaceState(null, '', url);
  }, 300);
}

function resultsTop(): number {
  return main.getBoundingClientRect().top + scrollY - toolbar.offsetHeight + 4;
}

function scrollToResults() {
  const top = resultsTop();
  if (Math.abs(scrollY - top) > 2) scrollTo({ top, behavior: 'instant' });
}

/* ---------- Події пошуку ---------- */

input.addEventListener('input', () => search(input.value));

form.addEventListener('submit', (e) => {
  e.preventDefault();
  input.blur(); // ховаємо клавіатуру на телефоні
});

clearBtn.addEventListener('click', () => {
  input.value = '';
  search('');
  input.focus();
});

input.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (input.value) {
    input.value = '';
    search('');
  } else {
    input.blur();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
  const target = e.target as HTMLElement;
  if (target.closest('input, textarea, select, [contenteditable="true"]')) return;
  e.preventDefault();
  input.focus();
});

empty.addEventListener('click', (e) => {
  const button = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-suggest]');
  if (!button) return;
  input.value = button.dataset.suggest!;
  search(input.value);
});

const plainClick = (e: MouseEvent) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

// Під час пошуку чипи й ліва колонка ведуть до групи результатів цього розділу, а не на його сторінку
document.addEventListener('click', (e) => {
  if (!document.body.classList.contains('is-searching') || !plainClick(e)) return;
  const link = (e.target as HTMLElement).closest<HTMLElement>('[data-nav]:not([data-nav-static])');
  const group = link && document.getElementById(`r-${link.dataset.nav}`);
  if (!group) return;
  e.preventDefault();
  group.scrollIntoView({ block: 'start', behavior: 'instant' });
});

// Результат на цій самій сторінці — не перезавантажуємо її, а виходимо з пошуку й гортаємо до відповіді
results.addEventListener('click', (e) => {
  const link = (e.target as HTMLElement).closest<HTMLAnchorElement>('a.result');
  if (!link || !plainClick(e)) return;
  const url = new URL(link.href);
  if (url.pathname !== location.pathname) return;
  const target = document.getElementById(link.dataset.result!);
  if (!target) return;
  e.preventDefault();
  const query = lastQuery;
  input.value = '';
  search('');
  history.pushState(null, '', `${url.pathname}${url.hash}`);
  highlightAnswer(query, target);
  target.scrollIntoView({ block: 'start', behavior: 'instant' });
});

/* ---------- Якорі: перехід до питання з #hash ---------- */

/** initial — відкрили сторінку за посиланням: стрибаємо одразу, без анімації через усю сторінку */
function openFromHash(initial = false) {
  const id = decodeURIComponent(location.hash.slice(1));
  if (!id) return;
  const target = document.getElementById(id);
  if (!target?.matches('[data-qa], section[data-cat], section.author')) return;
  // Сторінку зараз закривають результати пошуку — виходимо з пошуку, щоб ціль зʼявилася
  if (document.body.classList.contains('is-searching') && content.contains(target)) {
    input.value = '';
    search('');
    requestAnimationFrame(() => target.scrollIntoView({ block: 'start', behavior: 'instant' }));
    return;
  }
  if (initial) requestAnimationFrame(() => target.scrollIntoView({ block: 'start', behavior: 'instant' }));
}

addEventListener('hashchange', () => openFromHash());

/* ---------- Поділитися ---------- */

main.addEventListener('click', async (e) => {
  const button = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-share]');
  if (!button) return;
  const id = button.dataset.share!;
  const url = new URL(location.href);
  url.search = '';
  url.hash = id;
  history.replaceState(null, '', url);

  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ title: button.dataset.title, url: url.href });
    } catch {
      /* користувач закрив меню */
    }
    return;
  }
  try {
    await navigator.clipboard.writeText(url.href);
    const label = button.querySelector('span')!;
    label.textContent = 'Посилання скопійовано';
    button.classList.add('is-done');
    setTimeout(() => {
      label.textContent = 'Поділитися';
      button.classList.remove('is-done');
    }, 2000);
  } catch {
    /* немає доступу до буфера — посилання вже в адресному рядку */
  }
});

/* ---------- Скопіювати промокод (картка у відповіді про eSIM) ---------- */

document.addEventListener('click', async (e) => {
  const button = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-copy]');
  if (!button) return;
  const hint = button.querySelector('.promo-code-hint [aria-live]');
  try {
    await navigator.clipboard.writeText(button.dataset.copy!);
  } catch {
    // Немає доступу до буфера — виділяємо код, щоб скопіювати вручну
    const value = button.querySelector('.promo-code-value');
    if (value) getSelection()?.selectAllChildren(value);
    return;
  }
  button.classList.add('is-done');
  if (hint) hint.textContent = 'скопійовано ✓';
  setTimeout(() => {
    button.classList.remove('is-done');
    if (hint) hint.textContent = 'копіювати';
  }, 2000);
});

/* ---------- Липкий тулбар: згортання пошуку, висота, scrollspy, «нагору» ---------- */

// На телефоні прилиплий тулбар нижчий: пошук згортається в кружечок біля чипів.
// Щоб текст під ним не стрибав, різницю висот компенсуємо нижнім відступом.
let fullHeight = toolbar.offsetHeight;
function syncToolbar() {
  const h = toolbar.offsetHeight;
  if (toolbar.classList.contains('is-stuck')) {
    toolbar.style.marginBottom = `${Math.max(0, fullHeight - h)}px`;
    document.documentElement.style.setProperty('--toolbar-h', `${h}px`);
  } else {
    toolbar.style.marginBottom = '';
    fullHeight = h;
  }
}
new ResizeObserver(syncToolbar).observe(toolbar);

const sentinel = document.querySelector('.toolbar-sentinel');
if (sentinel) {
  new IntersectionObserver(([entry]) => {
    if (!toolbar.classList.contains('is-stuck')) fullHeight = toolbar.offsetHeight;
    toolbar.classList.toggle('is-stuck', !entry.isIntersecting && entry.boundingClientRect.top < 0);
    syncToolbar();
  }).observe(sentinel);
}

const setSearchOpen = (open: boolean) => toolbar.classList.toggle('is-search-open', open);
searchOpen.addEventListener('click', () => {
  setSearchOpen(true);
  input.focus();
});
input.addEventListener('focus', () => setSearchOpen(true));
input.addEventListener('blur', () => {
  if (!input.value) setSearchOpen(false);
});

// Поточний розділ — у видимій частині рядка чипів (телефон)
const currentChip = chipsNav?.querySelector<HTMLElement>('[aria-current="page"]');
if (chipsNav && currentChip) {
  chipsNav.scrollLeft = currentChip.offsetLeft - (chipsNav.clientWidth - currentChip.offsetWidth) / 2;
}

// Питання, яке зараз читають, — для підсвітки в лівій колонці на десктопі
let activeQuestion: string | undefined;
function setActiveQuestion(id: string | undefined) {
  if (id === activeQuestion) return;
  activeQuestion = id;
  for (const link of document.querySelectorAll<HTMLElement>('[data-qnav]')) {
    if (link.dataset.qnav === id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

let ticking = false;
function onScroll() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    if (articles.length && !document.body.classList.contains('is-searching')) {
      const line = toolbar.offsetHeight + 64;
      let question: string | undefined;
      for (const qa of articles) {
        if (qa.getBoundingClientRect().top <= line) question = qa.id;
        else break;
      }
      setActiveQuestion(question);
    }
    toTop.hidden = scrollY < innerHeight * 1.5;
  });
}

addEventListener('scroll', onScroll, { passive: true });
toTop.addEventListener('click', () => scrollTo({ top: 0 }));

/* ---------- Старт ---------- */

const startUrl = new URL(location.href);
const initialQuery = startUrl.searchParams.get('q');
const highlightQuery = startUrl.searchParams.get('hl');

if (initialQuery) {
  input.value = initialQuery;
  search(initialQuery);
} else {
  if (highlightQuery) {
    // Прийшли з пошуку: підсвічуємо запит у відповіді, а з адреси ?hl= прибираємо — щоб нею можна було ділитися
    const id = decodeURIComponent(location.hash.slice(1));
    highlightAnswer(highlightQuery, id ? document.getElementById(id) : null);
    startUrl.searchParams.delete('hl');
    history.replaceState(null, '', startUrl);
  }
  openFromHash(true);
}
onScroll();
