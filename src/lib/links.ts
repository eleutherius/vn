/**
 * Гайд — це головна (/vn/) і окрема сторінка на кожен розділ (/vn/<розділ>/).
 * Тут — адреси сторінок і переписування якорів між розділами:
 * у markdown пишемо просто [текст](#bank), а посилання саме веде на сторінку, де це питання.
 */
import { site } from '../site.config';

/** /vn/ — зі скісною рискою в кінці */
export const BASE = import.meta.env.BASE_URL.replace(/\/?$/, '/');

export const chapterUrl = (id: string) => `${BASE}${id}/`;

interface Chapterish {
  id: string;
  questions: { id: string }[];
}

/** id питання чи розділу → id розділу, на сторінці якого воно лежить */
export function ownerMap(categories: Chapterish[]): Map<string, string> {
  const owner = new Map<string, string>();
  for (const c of categories) {
    owner.set(c.id, c.id);
    for (const q of c.questions) owner.set(q.id, c.id);
  }
  return owner;
}

/**
 * Куди веде якір #id зі сторінки розділу current (undefined — з головної).
 * Повертає undefined, якщо такого якоря в гайді немає.
 */
export function anchorHref(id: string, owner: Map<string, string>, current?: string): string | undefined {
  if (site.author && id === site.author.id) return current ? `${BASE}#${id}` : `#${id}`;
  const chapter = owner.get(id);
  if (!chapter) return undefined;
  if (chapter === current) return `#${id}`;
  return id === chapter ? chapterUrl(chapter) : `${chapterUrl(chapter)}#${id}`;
}

/** Переписує href="#id" у HTML відповіді, якщо ціль — в іншому розділі */
export function linkAnchors(html: string, owner: Map<string, string>, current: string): string {
  return html.replace(/href="#([^"]+)"/g, (match, raw: string) => {
    const href = anchorHref(decodeURIComponent(raw), owner, current);
    return href ? `href="${href}"` : match;
  });
}
