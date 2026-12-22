import type { APIRoute } from 'astro';
import { renderAnswer } from '../lib/answer';
import { getFaq, htmlToText } from '../lib/faq';
import { getRates } from '../lib/rates';

/**
 * Індекс для пошуку по всіх розділах: /vn/search.json.
 * Сторінка качає його лише тоді, коли читач почав шукати; service worker тримає його офлайн.
 * c — id розділу (він же адреса сторінки), n — номер питання в розділі, t — питання, x — текст відповіді.
 */
export const GET: APIRoute = async () => {
  const [categories, rates] = await Promise.all([getFaq(), getRates()]);
  const body = {
    chapters: categories.map((c, i) => ({ id: c.id, n: i + 1, t: c.title })),
    items: categories.flatMap((c) =>
      c.questions.map((q, j) => ({
        id: q.id,
        c: c.id,
        n: j + 1,
        t: q.title,
        // Як на сторінці: з текстом карток (промокод, калькулятор), щоб їх теж можна було знайти
        x: htmlToText(renderAnswer(q.html, rates)),
      })),
    ),
  };
  return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });
};
