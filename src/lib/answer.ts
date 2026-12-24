/**
 * HTML відповіді, як його бачить читач: з картками на місці маркерів
 * <!-- promo -->, <!-- converter -->, <!-- install --> і <!-- dishes -->
 */
import { site } from '../site.config';
import { withConverter } from './converter';
import { type DishImages, withDishes } from './dishes';
import { withInstall } from './install';
import { withPromo } from './promo';
import type { Rates } from './rates';

export function renderAnswer(html: string, rates: Rates, dishImages?: DishImages): string {
  return withDishes(withInstall(withConverter(withPromo(html, site.promo), rates, site.ratePresets)), dishImages);
}
