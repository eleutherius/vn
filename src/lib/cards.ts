/**
 * Картки з картинкою, назвою з вивіски і як читати: топ-20 страв, види кави.
 * Маркер у markdown (<!-- dishes -->, <!-- coffee -->) замінюється сіткою карток.
 * Текст — у dishes.ts і coffee.ts, картинки — у src/assets/<набір>/<id>.(webp|png|jpg).
 * Нема картинки — картка з заглушкою. Під час білду картинки стискаються у WebP 480 px
 * (метадані, зокрема GPS і C2PA, при цьому зникають).
 */
import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';
import { COFFEE_GROUPS } from './coffee';
import { DISH_GROUPS } from './dishes';

export interface Card {
  /** Він же назва файлу картинки */
  id: string;
  /** Як на вивісці чи в меню, з діакритикою */
  name: string;
  /** Як читати */
  read: string;
  desc: string;
  /** Регіон, коли їдять, гаряча чи з льодом */
  tags: string[];
}

export interface CardGroup {
  /** Без назви — картки йдуть одразу, без підзаголовка */
  title?: string;
  cards: Card[];
}

interface CardSet {
  groups: CardGroup[];
  /** Префікс id картки на сторінці: #dish-pho, #coffee-trung */
  prefix: string;
  /** Підпис під сіткою, коли є хоч одна картинка */
  note: string;
}

/** Назва набору = маркер у markdown = папка в src/assets */
const SETS: Record<string, CardSet> = {
  dishes: {
    groups: DISH_GROUPS,
    prefix: 'dish',
    note: 'Ілюстрації згенеровано ШІ: у кафе страва може виглядати трохи інакше.',
  },
  coffee: {
    groups: COFFEE_GROUPS,
    prefix: 'coffee',
    note: 'Ілюстрації згенеровано ШІ: у кафе напій може виглядати трохи інакше.',
  },
};

const MARKER = new RegExp(`<!--\\s*(${Object.keys(SETS).join('|')})\\s*-->`, 'g');

/** Чи є у відповіді маркер карток — тоді сторінці треба підготувати картинки */
export const hasCards = (html: string) => new RegExp(MARKER.source).test(html);

export interface CardImage {
  src: string;
  width: number;
  height: number;
}

/** «набір/id» → стиснена картинка */
export type CardImages = Record<string, CardImage>;

const files = import.meta.glob<{ default: ImageMetadata }>('../assets/*/*.{png,jpg,jpeg,webp}', { eager: true });

/** Стискає картинки всіх наборів (викликається під час білду) */
export async function loadCardImages(): Promise<CardImages> {
  const images: CardImages = {};
  for (const [path, mod] of Object.entries(files)) {
    const [set, file] = path.split('/').slice(-2);
    if (!(set in SETS)) continue;
    const image = await getImage({ src: mod.default, width: 480, format: 'webp', quality: 72 });
    images[`${set}/${file.replace(/\.\w+$/, '')}`] = {
      src: image.src,
      width: Number(image.attributes.width),
      height: Number(image.attributes.height),
    };
  }
  return images;
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

const PLACEHOLDER =
  '<svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true"><path d="M6 19h28a14 14 0 01-28 0z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M14 13c0-2 2-2 2-4M20 13c0-2 2-2 2-4M26 13c0-2 2-2 2-4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

function card(c: Card, prefix: string, image?: CardImage): string {
  const picture = image
    ? `<img class="dish-img" src="${image.src}" width="${image.width}" height="${image.height}" alt="${escape(`${c.name} — ${c.desc}`)}" loading="lazy" decoding="async" />`
    : `<span class="dish-img dish-img--empty">${PLACEHOLDER}</span>`;
  const tags = c.tags.map((t) => `<span>${escape(t)}</span>`).join('');
  return `<li class="dish" id="${prefix}-${c.id}">
${picture}
<span class="dish-body">
<span class="dish-name" lang="vi">${escape(c.name)}</span>
<span class="dish-read">${escape(c.read)}</span>
<span class="dish-desc">${escape(c.desc)}</span>
<span class="dish-tags">${tags}</span>
</span>
</li>`;
}

function cardsBlock(name: string, images: CardImages): string {
  const set = SETS[name];
  const image = (id: string) => images[`${name}/${id}`];
  const groups = set.groups
    .map((g) => {
      const heading = g.title ? `<h3 class="dish-group">${escape(g.title)}</h3>\n` : '';
      const items = g.cards.map((c) => card(c, set.prefix, image(c.id))).join('\n');
      return `${heading}<ul class="dishes" role="list">\n${items}\n</ul>`;
    })
    .join('\n');
  const pictured = set.groups.some((g) => g.cards.some((c) => image(c.id)));
  return pictured ? `${groups}\n<p class="dishes-note">${escape(set.note)}</p>` : groups;
}

export function withCards(html: string, images: CardImages = {}): string {
  return html.replace(MARKER, (_, name: string) => cardsBlock(name, images));
}
