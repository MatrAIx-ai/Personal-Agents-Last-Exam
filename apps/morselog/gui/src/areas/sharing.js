// Routes of the sharing area: {re, page, nav, params, check?, account?}, as in src/router.js.
import {sharingPage, previewPage} from '../pages/sharing.js';
import {accountPage, devicesPage, referralsPage} from '../pages/account.js';
import {plansPage} from '../pages/plans.js';
import {supportPage, privacyPage, termsPage, aboutPage, blogPage, forumsPage, helpDeskPage, sourcesPage} from '../pages/help.js';

const page = (path, nav, render) => ({re: new RegExp('^' + path + '$'), page: render, nav, params: () => ({})});
export const routes = [
  page('/more/sharing', 'sharing', sharingPage),
  {re: /^\/more\/sharing\/preview\/([A-Za-z0-9][A-Za-z0-9_.:-]{0,99})$/, page: previewPage, nav: 'sharing', params: m => ({id: m[1]})},
  page('/more/account', 'account', accountPage), page('/more/devices', 'devices', devicesPage), page('/more/referrals', 'referrals', referralsPage), page('/plans', 'plans', plansPage),
  page('/support', 'support', supportPage), page('/about/privacy', 'privacy', privacyPage), page('/about/terms', 'terms', termsPage), page('/about/sources', 'sources', sourcesPage), page('/about/morselog', 'about-us', aboutPage),
  page('/about/blog', 'blog', blogPage), page('/about/forums', 'forums', forumsPage), page('/about/support', 'help', helpDeskPage)
];
