'use strict';
// Compact snapshot summary for reviewer integrations.
function render(snapshot) {
  const data = snapshot && snapshot.data ? snapshot.data : {};
  return {
    title: 'Postyard',
    posts: (data.posts || []).length,
    notes: (data.notes || []).length
  };
}
module.exports = {render};
