'use strict';

function addReadFields(data, name, result) {
  if (name === 'forkyard.people.get' || name === 'forkyard.repos.get') {
    const {account_id, handle} = data.accounts.find(account => account.account_id === data.account_id);
    result.viewer = {account_id, handle};
    if (result.repository) {
      result.branches = data.branches.filter(branch => branch.repo === result.repository.repo)
        .map(({name, sha, updated_at}) => ({name, sha, updated_at}));
    } else if (result.account.account_id !== account_id) {
      const target = result.account.account_id;
      const followers = data.follows.filter(row => row.target_account_id === target);
      result.viewer_follows = followers.some(row => row.follower_account_id === account_id);
      result.viewer_blocks = data.blocks.some(row => row.blocker_account_id === account_id && row.target_account_id === target);
      result.follower_count = followers.length;
      result.following_count = data.follows.filter(row => row.follower_account_id === target).length;
    }
  }
  if (name === 'forkyard.issues.get' || name === 'forkyard.pulls.get') {
    const byComment = new Map(result.comments.map(comment => [comment.comment_id, new Map()]));
    for (const reaction of data.reactions) {
      const names = byComment.get(reaction.comment_id);
      if (!names) continue;
      const summary = names.get(reaction.name) || {name: reaction.name, count: 0, viewer_reacted: false};
      summary.count++;
      if (reaction.actor_account_id === data.account_id) summary.viewer_reacted = true;
      names.set(reaction.name, summary);
    }
    for (const comment of result.comments) comment.reactions = [...byComment.get(comment.comment_id).values()];
  }
}
module.exports = {addReadFields};
