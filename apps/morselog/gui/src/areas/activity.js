// Routes of the activity area: {re, page, nav, params, check?, account?}, as in src/router.js.
import {fastingPage} from '../pages/fasting.js';

export const routes = [{re: /^\/more\/fasting$/, page: fastingPage, nav: 'fasting', params: () => ({})}];
