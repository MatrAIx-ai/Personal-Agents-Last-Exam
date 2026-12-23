// Routes of the body area: {re, page, nav, params, check?, account?}, as in src/router.js. /targets is in the router.
import {macrosPage} from '../pages/macros.js';
import {displayPage} from '../pages/display.js';

export const routes = [
  {re: /^\/more\/macros$/, page: macrosPage, nav: 'macros', params: () => ({})},
  {re: /^\/more\/display$/, page: displayPage, nav: 'display', params: () => ({}), account: true}
];
