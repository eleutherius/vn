/**
 * HTML відповіді, як його бачить читач: з картками на місці маркерів
 * <!-- promo -->, <!-- converter -->, <!-- install -->, <!-- dishes --> і <!-- coffee -->
 */
import { site } from '../site.config';
import { type CardImages, withCards } from './cards';
import { withConverter } from './converter';
import { withInstall } from './install';
import { withPromo } from './promo';
import type { Rates } from './rates';

export function renderAnswer(html: string, rates: Rates, cardImages?: CardImages): string {
  return withCards(withInstall(withConverter(withPromo(html, site.promo), rates, site.ratePresets)), cardImages);
}
