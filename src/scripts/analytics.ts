/**
 * Що читають і шукають — події GoatCounter (без cookies). Назви подій:
 *
 *   read-q-<питання>     відповідь пробула в «зоні читання» ≥ 5 с
 *   read-<розділ>        прочитали хоча б одну відповідь розділу (а не просто бачили його зміст)
 *   search-<запит>       пошуковий запит (після паузи в наборі або Enter)
 *   search-miss-<запит>  запит, на який нічого не знайшлося
 *   link-<якір>          прийшли ззовні одразу на #якір (referrer — звідки прийшли)
 *   share-<питання>      натиснули «Поділитися»
 *   nav-<розділ>         клік по чипу, розділу в лівій колонці чи картці розділу на головній
 *   toc-<питання>        клік по питанню в змісті (на головній, у розділі чи в лівій колонці)
 *   result-<питання>     відкрили відповідь із результатів пошуку
 *   converter            скористалися калькулятором валют
 *   converter-rate-<id>  вибрали курс у калькуляторі: market або id готового з site.config.ts
 *   converter-custom     вписали свій курс
 *   pwa-standalone       відкрили встановлений гайд (з іконки на телефоні)
 *   pwa-install-click    натиснули «Встановити гайд»
 *   pwa-installed        гайд встановили
 *
 * Перегляди сторінок рахує сам GoatCounter: кожен розділ — окрема сторінка (/vn/vizy/ …),
 * адресу він бере з <link rel="canonical">, тож ?q= і ?hl= не дроблять статистику.
 * Кожна подія надсилається не більше одного разу за відкриття сторінки.
 * Якщо GoatCounter заблокований (adblock) — усе тихо нічого не робить.
 */

interface GoatCounterVars {
  path: string;
  title?: string;
  referrer?: string;
  event?: boolean;
}

declare global {
  interface Window {
    goatcounter?: { count?: (vars: GoatCounterVars) => void };
  }
}

const READ_QUESTION_MS = 5000;
const SEARCH_IDLE_MS = 1500;
const MAX_QUERY_LENGTH = 40;

/* ---------- Надсилання з чергою, поки count.js ще вантажиться ---------- */

const sent = new Set<string>();
const pending: GoatCounterVars[] = [];

function flush() {
  const count = window.goatcounter?.count;
  if (!count) return;
  for (const vars of pending.splice(0)) count(vars);
}

function track(path: string, title: string, referrer?: string) {
  if (sent.has(path)) return;
  sent.add(path);
  pending.push({ path, title, event: true, ...(referrer ? { referrer } : {}) });
  flush();
}

document.querySelector('script[data-goatcounter]')?.addEventListener('load', flush);
addEventListener('load', flush);

const isSearching = () => document.body.classList.contains('is-searching');
const textOf = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

/* ---------- Читання: елемент у зоні читання достатньо довго ---------- */

// Зона читання — смуга від 25% до 55% висоти екрана: туди потрапляє те, що зараз читають,
// а не те, що просто промайнуло при прокрутці
const READING_ZONE = '-25% 0px -45% 0px';

function watchReading(elements: HTMLElement[], delay: number, onRead: (el: HTMLElement) => void) {
  const timers = new Map<HTMLElement, number>();
  const inZone = new Set<HTMLElement>();

  const start = (el: HTMLElement) => {
    if (timers.has(el) || document.hidden) return;
    timers.set(
      el,
      window.setTimeout(() => {
        timers.delete(el);
        // Під час пошуку на екрані лише вибрані відповіді — це не читання розділу
        if (!isSearching() && inZone.has(el)) onRead(el);
      }, delay),
    );
  };
  const stop = (el: HTMLElement) => {
    clearTimeout(timers.get(el));
    timers.delete(el);
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const el = entry.target as HTMLElement;
        if (entry.isIntersecting) {
          inZone.add(el);
          start(el);
        } else {
          inZone.delete(el);
          stop(el);
        }
      }
    },
    { rootMargin: READING_ZONE },
  );
  for (const el of elements) observer.observe(el);

  // Вкладку сховали — час не йде
  document.addEventListener('visibilitychange', () => {
    for (const el of inZone) (document.hidden ? stop : start)(el);
  });
}

watchReading([...document.querySelectorAll<HTMLElement>('article[data-qa]')], READ_QUESTION_MS, (article) => {
  const section = article.closest<HTMLElement>('section[data-cat]');
  if (section) track(`read-${section.id}`, `Читали розділ: ${textOf(section.querySelector('.cat-title'))}`);
  track(`read-q-${article.id}`, `Читали: ${textOf(article.querySelector('.qa-q'))}`);
});

/* ---------- Пошук ---------- */

// faq.ts повідомляє про кожен пошук: { query, results }
let searchTimer: number | undefined;
let lastSearch = { query: '', results: 0 };

function sendSearch() {
  clearTimeout(searchTimer);
  const query = lastSearch.query.toLowerCase().replace(/\s+/g, ' ').trim().slice(0, MAX_QUERY_LENGTH);
  if (query.length < 2) return;
  track(`search-${query}`, `Пошук: «${query}»`);
  if (lastSearch.results === 0) track(`search-miss-${query}`, `Нічого не знайшли: «${query}»`);
}

document.addEventListener('faq:search', (e) => {
  lastSearch = (e as CustomEvent<{ query: string; results: number }>).detail;
  clearTimeout(searchTimer);
  if (lastSearch.query) searchTimer = window.setTimeout(sendSearch, SEARCH_IDLE_MS);
});
document.getElementById('search-form')?.addEventListener('submit', sendSearch);
// Пішли зі сторінки, не дочекавшись паузи, — запит усе одно рахуємо
addEventListener('pagehide', sendSearch);

/* ---------- Калькулятор валют ---------- */

// converter.ts шле { action: 'use' | 'custom' | 'rate-<id>', label? }
document.addEventListener('faq:converter', (e) => {
  const { action, label } = (e as CustomEvent<{ action: string; label?: string }>).detail;
  track('converter', 'Скористалися калькулятором валют');
  if (action === 'custom') track('converter-custom', 'Калькулятор: свій курс');
  else if (action.startsWith('rate-')) track(`converter-${action}`, `Калькулятор: курс «${label ?? action.slice(5)}»`);
});

/* ---------- Гайд як застосунок (PWA) ---------- */

// pwa.ts шле { action: 'standalone' | 'install-click' | 'installed' }
const PWA_TITLES: Record<string, string> = {
  standalone: 'Відкрили встановлений гайд',
  'install-click': 'Натиснули «Встановити гайд»',
  installed: 'Встановили гайд',
};
document.addEventListener('faq:pwa', (e) => {
  const { action } = (e as CustomEvent<{ action: string }>).detail;
  track(`pwa-${action}`, PWA_TITLES[action] ?? action);
});

/* ---------- Відкрили за посиланням з #якорем ---------- */

// Переходи між сторінками самого гайду (зміст на головній, результати пошуку, «Далі») — не рахуємо:
// їх видно в кліках нижче, а тут лише ті, хто прийшов ззовні з посиланням на конкретне питання
const BASE = import.meta.env.BASE_URL.replace(/\/?$/, '/');
const internal = document.referrer.startsWith(`${location.origin}${BASE}`);
const initialId = decodeURIComponent(location.hash.slice(1));
const initialTarget = initialId && !internal ? document.getElementById(initialId) : null;
if (initialTarget?.matches('[data-qa], section[data-cat], section.author')) {
  const title = textOf(initialTarget.querySelector('.qa-q, h1, h2'));
  track(`link-${initialId}`, `Відкрили за посиланням: ${title}`, document.referrer || undefined);
}

/* ---------- Кліки: поділитися, навігація, зміст ---------- */

document.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-share], [data-nav], [data-result], [data-toc], [data-qnav], .cat-toc a');
  if (!el) return;
  if (el.dataset.share) {
    track(`share-${el.dataset.share}`, `Поділилися: ${el.dataset.title ?? ''}`);
  } else if (el.dataset.nav) {
    track(`nav-${el.dataset.nav}`, `Перейшли до розділу: ${el.dataset.title ?? textOf(el)}`);
  } else if (el.dataset.result) {
    track(`result-${el.dataset.result}`, `Відкрили з пошуку: ${el.dataset.title ?? ''}`);
  } else {
    // Зміст на головній (data-toc), ліва колонка (data-qnav) або зміст розділу (#якір)
    const id = el.dataset.toc ?? el.dataset.qnav ?? decodeURIComponent(el.getAttribute('href')?.slice(1) ?? '');
    const title = el.dataset.title ?? textOf(document.getElementById(id)?.querySelector('.qa-q'));
    if (id) track(`toc-${id}`, `Відкрили зі змісту: ${title}`);
  }
});

export {};
