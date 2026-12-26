// Routes of the meals area: {re, page, nav, params, check?, account?}, as in src/router.js.
import {customFoodsPage, customFoodPage, recipesPage, recipePage} from '../pages/foods.js';
import {recipeEditorPage} from '../pages/recipe-editor.js';
import {mealsPage, repeatPage} from '../pages/meals.js';
import {suggestPage, finderPage, searchPage} from '../pages/food-finder.js';

const ID = '([A-Za-z0-9][A-Za-z0-9_.:-]{0,99})';
const route = (path, page, nav) => ({re: new RegExp('^' + path + '$'), page, nav, params: m => ({id: m[1]})});
export const routes = [
  route('/foods/recipes', recipesPage, 'recipes'), route('/foods/recipes/new', recipeEditorPage, 'recipes'),
  route('/foods/recipes/' + ID, recipePage, 'recipes'), route('/foods/recipes/' + ID + '/edit', recipeEditorPage, 'recipes'),
  route('/foods/custom', customFoodsPage, 'custom-foods'), route('/foods/custom/' + ID, customFoodPage, 'custom-foods'),
  route('/foods/meals', mealsPage, 'meals'), route('/foods/repeat', repeatPage, 'repeat'),
  route('/foods/suggest', suggestPage, 'suggest'), route('/foods/finder', finderPage, 'finder'), route('/foods/search', searchPage, 'search')
];
