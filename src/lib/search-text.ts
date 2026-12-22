/**
 * Пошук українською без бібліотек: нормалізація (регістр, діакритика, апострофи),
 * грубий стемінг закінчень, стоп-слова і транслітерація кирилиці в латиницю.
 * Спільне для пошуку (scripts/faq.ts) і підсвітки знайденого на сторінці розділу.
 */

/* ---------- Нормалізація та «стемінг» для української ---------- */

const APOSTROPHES = /['’ʼ`‘]/g;

/** Нижній регістр, без діакритики (phở → pho, й → и, ї → і), без апострофів, ґ → г */
export function norm(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(APOSTROPHES, '')
    .replace(/ґ/g, 'г')
    .replace(/đ/g, 'd');
}

/** Те саме, але з картою індексів назад в оригінальний рядок — для підсвітки */
export function normWithMap(text: string): { out: string; map: number[] } {
  let out = '';
  const map: number[] = [];
  for (let i = 0; i < text.length; i++) {
    for (const ch of norm(text[i])) {
      out += ch;
      map.push(i);
    }
  }
  return { out, map };
}

export const WORD = /[\p{L}\p{N}]+/gu;
export const tokenize = (text: string) => norm(text).match(WORD) ?? [];

// Закінчення вже в нормалізованому вигляді (й → и, ї → і). Довші — першими.
const ENDINGS = [
  'ами', 'ями', 'ові', 'еві', 'ого', 'ому', 'ими', 'іми',
  'еи', 'ои', 'ах', 'ях', 'ам', 'ям', 'ом', 'ем', 'ою', 'ею', 'ів', 'іх', 'ии', 'іи',
  'а', 'я', 'у', 'ю', 'і', 'и', 'о', 'е', 'ь',
];

function stem(token: string): string {
  if (token.length <= 3 || /\d/.test(token)) return token;
  for (const ending of ENDINGS) {
    if (token.endsWith(ending) && token.length - ending.length >= 3) {
      return token.slice(0, -ending.length);
    }
  }
  return token;
}

const STOP_WORDS = new Set([
  'як', 'що', 'чи', 'в', 'у', 'на', 'і', 'и', 'та', 'до', 'з', 'із', 'зі', 'по', 'це', 'а',
  'для', 'де', 'про', 'або', 'якии', 'яка', 'яке', 'які', 'мені', 'мене', 'є',
]);

// «Розмовна» транслітерація для запитів кирилицею про латинські назви: телеграм → telegr(am), граб → grab
const LATIN: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', є: 'ye', ж: 'zh', з: 'z', и: 'i', і: 'i',
  к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f',
  х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'yu', я: 'ya',
};
const toLatin = (s: string) => [...s].map((ch) => LATIN[ch] ?? ch).join('');

/** Для кожного слова запиту — варіанти основи; слово знайдено, якщо збігся хоч один варіант */
export function queryStems(query: string): string[][] {
  const tokens = tokenize(query);
  const meaningful = tokens.filter((t) => !STOP_WORDS.has(t) && t.length > 1);
  const stems = [...new Set((meaningful.length ? meaningful : tokens).map(stem))];
  return stems.map((s) => {
    const latin = toLatin(s);
    return latin !== s && latin.length > 2 ? [s, latin] : [s];
  });
}

/**
 * Слово документа підходить під основу запиту, якщо починається з неї і не надто довше:
 * «віз» → «віза», «візу», «візовий», але не «візьміть».
 */
export const wordMatches = (word: string, s: string) =>
  word.startsWith(s) && word.length - s.length <= Math.max(3, s.length + 1);
export const hits = (tokens: string[], s: string) => tokens.some((t) => wordMatches(t, s));
