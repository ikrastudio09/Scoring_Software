// Tournament awards: one definition shared by the server (validation, publication), the admin
// console (selection) and the viewer (champions showcase). Category-aware: `categories` limits an
// award to the listed category keys; omitted = every category.
//
// Recipients are always chosen by an administrator. Statistics are shown only to help the choice;
// nothing here (or anywhere) picks a winner automatically.

export const AWARDS = Object.freeze([
  Object.freeze({ key: 'winner', type: 'team', title: 'Champions', label: 'Winner' }),
  Object.freeze({ key: 'runnerUp', type: 'team', title: 'Runner-up', label: 'Runner-up' }),
  Object.freeze({ key: 'manOfTheSeries', type: 'player', title: 'Man of the Series', label: 'Man of the Series', highlight: 'allround' }),
  Object.freeze({ key: 'bestBatsman', type: 'player', title: 'Best Batsman', label: 'Best Batsman', highlight: 'batting' }),
  Object.freeze({ key: 'bestBowler', type: 'player', title: 'Best Bowler', label: 'Best Bowler', highlight: 'bowling' }),
  Object.freeze({ key: 'risingStar', type: 'player', title: 'Rising Star', label: 'Rising Star', highlight: 'allround', categories: Object.freeze(['mens']) }),
]);

export const AWARD_KEYS = Object.freeze(AWARDS.map((a) => a.key));

/** The awards that apply to a category (by key: 'mens' | 'ladies' | 'kids'), in display order. */
export const awardsFor = (categoryKey) => AWARDS.filter((a) => !a.categories || a.categories.includes(categoryKey));

/** Tournament-room socket event sent when a category's published awards change (publish, re-publish, unpublish). */
export const AWARDS_EVENT = 'AWARDS_UPDATED';
