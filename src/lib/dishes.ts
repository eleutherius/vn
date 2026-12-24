/**
 * Топ-20 страв: картки, які стають на місце маркера <!-- dishes --> у відповіді.
 * Текст — тут, картинки — у src/assets/dishes/<id>.(png|jpg|webp). Нема картинки — картка з заглушкою.
 * Під час білду картинки стискаються у WebP 480 px (метадані, зокрема GPS, при цьому зникають).
 */
import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';

interface Dish {
  /** Він же назва файлу картинки */
  id: string;
  /** Як на вивісці, з діакритикою */
  name: string;
  /** Як читати */
  read: string;
  desc: string;
  /** Регіон і коли їдять */
  tags: string[];
}

interface DishGroup {
  title: string;
  dishes: Dish[];
}

export const DISH_GROUPS: DishGroup[] = [
  {
    title: 'Супи з локшиною',
    dishes: [
      {
        id: 'pho',
        name: 'Phở',
        read: 'фо',
        desc: 'Прозорий бульйон, пласка рисова локшина, яловичина (phở bò) чи курка (phở gà). Зелень, лайм і чилі — окремо, додаєте самі.',
        tags: ['північ', 'сніданок'],
      },
      {
        id: 'bun-bo-hue',
        name: 'Bún bò Huế',
        read: 'бун бо хюе',
        desc: 'Гострий яловичий бульйон з лемонграсом, товста кругла локшина, яловичина й свиняча ніжка. Темні кубики — це свиняча кров.',
        tags: ['Хюе', 'сніданок'],
      },
      {
        id: 'hu-tieu',
        name: 'Hủ tiếu',
        read: 'ху тьеу',
        desc: 'Свинячий бульйон, тонка прозора локшина, свинина, креветки, перепелине яйце. «Khô» — сухий варіант, бульйон окремо.',
        tags: ['південь', 'сніданок'],
      },
      {
        id: 'mi-quang',
        name: 'Mì Quảng',
        read: 'мі куанг',
        desc: 'Широка жовта локшина з ложкою бульйону на дні, креветки, свинина, арахіс і великий рисовий крекер.',
        tags: ['Дананг', 'Хойан'],
      },
      {
        id: 'bun-rieu',
        name: 'Bún riêu',
        read: 'бун рьеу',
        desc: 'Кислуватий томатний суп з крабовим фаршем, тофу й тонкою локшиною.',
        tags: ['скрізь'],
      },
      {
        id: 'cao-lau',
        name: 'Cao lầu',
        read: 'као лау',
        desc: 'Тугувата жовта локшина зі свининою, хрусткими «грінками» й зеленню, майже без бульйону. Справжню готують лише в Хойані.',
        tags: ['Хойан'],
      },
    ],
  },
  {
    title: 'Локшина без бульйону',
    dishes: [
      {
        id: 'bun-cha',
        name: 'Bún chả',
        read: 'бун ча',
        desc: 'Свинячі котлетки й грудинка на грилі в теплому кисло-солодкому соусі. Холодну локшину й зелень макаєте в нього.',
        tags: ['Ханой', 'обід'],
      },
      {
        id: 'bun-thit-nuong',
        name: 'Bún thịt nướng',
        read: 'бун тхіт нионг',
        desc: 'Холодна локшина зі свининою на грилі, зеленню й арахісом, часто зі смаженим ролом. Поливаєте рибним соусом.',
        tags: ['південь'],
      },
      {
        id: 'bun-dau-mam-tom',
        name: 'Bún đậu mắm tôm',
        read: 'бун дау мам том',
        desc: 'Смажений тофу, локшина брикетиками, варена свинина й зелень з креветковою пастою. Паста пахне різко — для сміливих.',
        tags: ['Ханой'],
      },
    ],
  },
  {
    title: 'Рис',
    dishes: [
      {
        id: 'com-tam',
        name: 'Cơm tấm',
        read: 'ком там',
        desc: '«Ламаний рис» зі свинячою відбивною на грилі, часто з яйцем і яєчною запіканкою. Головна страва Сайгона.',
        tags: ['Хошимін', 'будь-коли'],
      },
      {
        id: 'com-ga',
        name: 'Cơm gà',
        read: 'ком га',
        desc: 'Жовтуватий рис, зварений на курячому бульйоні, з шматочками курки, цибулею й зеленню.',
        tags: ['Хойан'],
      },
      {
        id: 'xoi',
        name: 'Xôi',
        read: 'сой',
        desc: 'Клейкий рис з добавками: курка, ковбаска, яйце, смажена цибуля. Дешевий ситний сніданок із собою.',
        tags: ['скрізь', 'сніданок'],
      },
    ],
  },
  {
    title: 'Bánh — з тіста',
    dishes: [
      {
        id: 'banh-mi',
        name: 'Bánh mì',
        read: 'бань мі',
        desc: 'Хрусткий багет з паштетом, мʼясом, маринованими морквою й дайконом, огірком і кінзою.',
        tags: ['скрізь', 'будь-коли'],
      },
      {
        id: 'banh-xeo',
        name: 'Bánh xèo',
        read: 'бань сео',
        desc: 'Хрусткий жовтий млинець з креветками, свининою й паростками. Шматочки загортаєте в салат і макаєте в соус.',
        tags: ['південь', 'центр'],
      },
      {
        id: 'banh-cuon',
        name: 'Bánh cuốn',
        read: 'бань куон',
        desc: 'Тонкі рисові «млинці» на пару з фаршем і грибами, посипані смаженою цибулею, з рибним соусом.',
        tags: ['північ', 'сніданок'],
      },
    ],
  },
  {
    title: 'Закуски',
    dishes: [
      {
        id: 'goi-cuon',
        name: 'Gỏi cuốn',
        read: 'гой куон',
        desc: 'Свіжі, не смажені роли в рисовому папері з креветками, свининою, локшиною й зеленню. Соус — арахісовий.',
        tags: ['південь'],
      },
      {
        id: 'cha-gio',
        name: 'Chả giò',
        read: 'ча йо',
        desc: 'Смажені хрусткі роли з фаршем, грибами й локшиною. На півночі вони називаються nem rán (нем зан).',
        tags: ['скрізь'],
      },
      {
        id: 'bo-la-lot',
        name: 'Bò lá lốt',
        read: 'бо ла лот',
        desc: 'Яловичий фарш, загорнутий у листя лолот і підсмажений на грилі. Посипають арахісом.',
        tags: ['південь'],
      },
    ],
  },
  {
    title: 'На компанію і солодке',
    dishes: [
      {
        id: 'lau',
        name: 'Lẩu',
        read: 'лау',
        desc: 'Казанок з бульйоном на пальнику просто на столі: самі кидаєте мʼясо, морепродукти, овочі й локшину. Беруть на двох і більше.',
        tags: ['скрізь', 'вечеря'],
      },
      {
        id: 'che',
        name: 'Chè',
        read: 'че',
        desc: 'Десерт у склянці чи мисці: боби, желе, фрукти, кокосове молоко й лід. Видів — десятки.',
        tags: ['скрізь', 'десерт'],
      },
    ],
  },
];

export interface DishImage {
  src: string;
  width: number;
  height: number;
}

/** id страви → стиснена картинка */
export type DishImages = Record<string, DishImage>;

const files = import.meta.glob<{ default: ImageMetadata }>('../assets/dishes/*.{png,jpg,jpeg,webp}', { eager: true });

/** Стискає картинки з src/assets/dishes для карток (викликається під час білду) */
export async function loadDishImages(): Promise<DishImages> {
  const images: DishImages = {};
  for (const [path, mod] of Object.entries(files)) {
    const id = path.split('/').pop()!.replace(/\.\w+$/, '');
    const image = await getImage({ src: mod.default, width: 480, format: 'webp', quality: 72 });
    images[id] = {
      src: image.src,
      width: Number(image.attributes.width),
      height: Number(image.attributes.height),
    };
  }
  return images;
}

const MARKER = /<!--\s*dishes\s*-->/g;

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

const PLACEHOLDER =
  '<svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true"><path d="M6 19h28a14 14 0 01-28 0z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M14 13c0-2 2-2 2-4M20 13c0-2 2-2 2-4M26 13c0-2 2-2 2-4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

function dishCard(dish: Dish, image?: DishImage): string {
  const picture = image
    ? `<img class="dish-img" src="${image.src}" width="${image.width}" height="${image.height}" alt="${escape(`${dish.name} — ${dish.desc}`)}" loading="lazy" decoding="async" />`
    : `<span class="dish-img dish-img--empty">${PLACEHOLDER}</span>`;
  const tags = dish.tags.map((t) => `<span>${escape(t)}</span>`).join('');
  return `<li class="dish" id="dish-${dish.id}">
${picture}
<span class="dish-body">
<span class="dish-name" lang="vi">${escape(dish.name)}</span>
<span class="dish-read">${escape(dish.read)}</span>
<span class="dish-desc">${escape(dish.desc)}</span>
<span class="dish-tags">${tags}</span>
</span>
</li>`;
}

export function dishesBlock(images: DishImages = {}): string {
  const groups = DISH_GROUPS.map(
    (g) => `<h3 class="dish-group">${escape(g.title)}</h3>
<ul class="dishes" role="list">
${g.dishes.map((d) => dishCard(d, images[d.id])).join('\n')}
</ul>`,
  ).join('\n');
  const note = Object.keys(images).length
    ? '\n<p class="dishes-note">Ілюстрації згенеровано ШІ: у кафе страва може виглядати трохи інакше.</p>'
    : '';
  return `${groups}${note}`;
}

export function withDishes(html: string, images?: DishImages): string {
  return html.replace(MARKER, () => dishesBlock(images));
}
