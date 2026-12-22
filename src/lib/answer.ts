/** HTML відповіді, як його бачить читач: з картками на місці маркерів <!-- promo -->, <!-- converter -->, <!-- install --> */
import { site } from '../site.config';
import { withConverter } from './converter';
import { withInstall } from './install';
import { withPromo } from './promo';
import type { Rates } from './rates';

export function renderAnswer(html: string, rates: Rates): string {
  return withInstall(withConverter(withPromo(html, site.promo), rates, site.ratePresets));
}
