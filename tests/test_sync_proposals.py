"""Behavioral checks for PR discovery, lifecycle updates and safe index writes."""
import base64
import hashlib
import json
from io import BytesIO
from pathlib import Path
import unittest
from unittest.mock import patch

from scripts import sync_proposals as sync

ROOT = Path(__file__).resolve().parents[1]


def response(value):
    body = BytesIO(json.dumps(value).encode())
    body.status = 200
    body.headers = {}
    return body


def encoded(text, sha="file-sha"):
    return {"type": "file", "encoding": "base64", "size": len(text.encode()),
            "content": base64.b64encode(text.encode()).decode(), "sha": sha}


def pr(number=42, kind="Task", **overrides):
    result = {"number": number, "title": f"[{kind} Proposal] [Travel & commuting] Airport pickup",
              "body": "", "labels": [], "user": {"login": "contributor"},
              "state": "open", "draft": False, "created_at": "2026-11-15T12:01:02Z",
              "merged_at": None, "requested_reviewers": [], "requested_teams": []}
    result.update(overrides)
    return result


def review(state, number, user="reviewer"):
    return {"id": number, "state": state, "submitted_at": f"2026-11-15T13:{number:02}:00Z",
            "user": {"login": user}}


class FakeAPI:
    repository = "example/benchmark"

    def __init__(self, proposal, text, reviews=()):
        self.pr = proposal
        self.text = text
        self.reviews = reviews
        self.kind = sync.track(proposal)
        self.path = f"proposals/{self.kind}/airport-pickup.md"
        self.calls = []

    def pages(self, path, **params):
        self.calls.append((path, params))
        if path.endswith("/pulls"):
            return [self.pr, pr(99, title="Fix a typo")]
        if path.endswith("/files"):
            return [{"filename": self.path, "status": "added"}]
        if path.endswith("/reviews"):
            return self.reviews
        if path.endswith("/comments"):
            return []
        raise AssertionError(path)

    def request(self, path):
        self.calls.append(path)
        if path.endswith(f"/pulls/{self.pr['number']}"):
            return self.pr
        raise AssertionError(path)

    def contents(self, path, ref):
        self.calls.append((path, ref))
        if path != self.path:
            raise AssertionError(path)
        return encoded(self.text)


class ProposalSyncTests(unittest.TestCase):
    def test_owner_proposal_is_not_external_reviewer_backlog(self):
        api = FakeAPI(pr(user={"login": "DavidZWZ", "id": 57624585}), self.task)
        records = sync.collect(api, self.domains, "main")
        self.assertEqual(records[0]["review"], "Owner review; no external reviewer required")
        self.assertIn("0 awaiting initial review", sync.render(records, api.repository))
        api.pr["user"]["id"] = 17
        self.assertEqual(sync.collect(api, self.domains, "main")[0]["review"], "Awaiting review")

    def setUp(self):
        self.domains = sync.domains_from_readme((ROOT / "README.md").read_text())
        template = (ROOT / "proposals/templates/task-proposal.md").read_text()
        self.task = template.replace("`[Fill in: a concise task title]`", "Airport pickup")
        self.task = self.task.replace("`[Fill in: one domain from the table below]`", "Travel & commuting")
        self.task = self.task.replace("`[Fill in: other relevant domains, or None]`", "Money & insurance")
        self.task = self.task.replace(
            "`[Fill in: 1–2 sentences on why the right action depends on this person's history, boundaries or relationships rather than the surface request alone]`",
            "Resolve a changed arrival time against the user's mobility needs.",
        )

    def test_real_templates_and_domains_are_readable(self):
        self.assertEqual(len(self.domains), 15)
        self.assertEqual(sync.field(self.task, "Primary domain"), "Travel & commuting")
        self.assertTrue(sync.answer(self.task, "What makes this distinct and personal").startswith("Resolve"))
        legacy = "## 4. What makes this distinct and personal\n\n**✍️ Your answer (required):** Legacy summary.\n\nDetails."
        self.assertEqual(sync.answer(legacy, "What makes this distinct and personal"), "Legacy summary.")
        example = (ROOT / "proposals/task/lena-spring-gathering.md").read_text()
        self.assertTrue(sync.answer(example, "What makes this distinct and personal").startswith("When an earlier cutoff"))
        empty = (ROOT / "proposals/templates/task-proposal.md").read_text()
        self.assertEqual(sync.field(empty, "Short task title"), "")
        self.assertEqual(sync.answer(empty, "What makes this distinct and personal"), "")
        with self.assertRaises(ValueError):
            sync.domains_from_readme("Missing domain section")

    def test_tracks_from_title_label_and_checkbox(self):
        self.assertEqual(sync.track(pr()), "task")
        self.assertEqual(sync.track(pr(title="Calendar", labels=[{"name": "track:environment"}])), "environment")
        self.assertEqual(sync.track(pr(title="New proposal", body="- [x] Task Track\n- [ ] Environment Track")), "task")
        self.assertIsNone(sync.track(pr(title="Fix docs")))

    def test_comments_do_not_clear_change_requests(self):
        reviews = [review("CHANGES_REQUESTED", 1), review("COMMENTED", 2)]
        self.assertEqual(sync.review_state(reviews, pr()), ("Changes requested (1)", True))
        reviews.append(review("APPROVED", 3))
        self.assertEqual(sync.review_state(reviews, pr()), ("Approved (1)", False))
        reviews.append(review("DISMISSED", 4))
        self.assertEqual(sync.review_state(reviews, pr()), ("Commented", False))

    def test_review_requests_and_multiple_reviewers(self):
        self.assertEqual(sync.review_state([], pr(requested_teams=[{"slug": "reviewers"}]))[0], "Review requested")
        reviews = [review("APPROVED", 1), review("CHANGES_REQUESTED", 2, "second"),
                   review("APPROVED", 3, "contributor")]
        self.assertEqual(sync.review_state(reviews, pr()), ("Changes requested (1)", True))

    def test_lifecycle_and_acceptance_are_distinct(self):
        proposal = pr(labels=[{"name": "plan-approved"}])
        self.assertEqual(sync.progress(proposal, False), "Plan approved")
        self.assertEqual(sync.progress(pr(), True), "Changes requested")
        self.assertEqual(sync.progress(proposal, True), "Plan approved")
        proposal["labels"].append({"name": "in-progress"})
        self.assertEqual(sync.progress(proposal, False), "Implementation")
        self.assertEqual(sync.progress(proposal, True), "Implementation")
        proposal["labels"].append({"name": "validation"})
        self.assertEqual(sync.progress(proposal, False), "Validation")
        self.assertEqual(sync.progress(proposal, True), "Validation")
        proposal["draft"] = True
        self.assertEqual(sync.progress(proposal, False), "Draft")
        proposal["state"] = "closed"
        self.assertEqual(sync.progress(proposal, False), "Closed")
        proposal["merged_at"] = "2026-11-16T18:00:00Z"
        self.assertEqual(sync.progress(proposal, True), "Accepted")

    def test_collects_unmerged_file_through_base_pull_ref(self):
        api = FakeAPI(pr(), self.task, [review("APPROVED", 1)])
        records = sync.collect(api, self.domains, "main")
        self.assertEqual(len(records), 1)
        item = records[0]
        self.assertEqual(item["title"], "Airport pickup")
        self.assertEqual(item["primary"], "Travel & commuting")
        self.assertEqual(item["secondary"], "Money & insurance")
        self.assertEqual(item["status"], "Design review")
        self.assertEqual(item["review"], "Approved (1)")
        self.assertIn((api.path, "refs/pull/42/head"), api.calls)
        output = sync.render(records, api.repository)
        self.assertIn("2026-11-15 12:01:02", output)
        self.assertIn("https://github.com/example/benchmark/pull/42", output)
        self.assertEqual(output, sync.render(records, api.repository))

    def test_environment_summary_uses_app_and_connections(self):
        template = (ROOT / "proposals/templates/environment-proposal.md").read_text()
        replacements = {
            "app or website name and reference URL": "Calendar https://example.com",
            "one domain from the table below": "Work & business",
            "the workflows you plan to build and their value": "Schedule and reschedule meetings.",
            "personal apps and what could be read or updated, or None / TBD": "Mail: read invitations",
            "services and potential shared workflows, or None / TBD": "Travel: check arrival times",
        }
        for placeholder, value in replacements.items():
            template = template.replace(f"`[Fill in: {placeholder}]`", value)
        records = sync.collect(FakeAPI(pr(kind="Environment"), template), self.domains, "main")
        self.assertEqual(records[0]["primary"], "Work & business")
        self.assertIn("Mail: read invitations", records[0]["synopsis"])
        self.assertIn("Travel: check arrival times", records[0]["synopsis"])
        self.assertEqual(records[0]["title"], "Calendar https://example.com")

    def test_closed_and_merged_records_remain_visible(self):
        for merged, state in [(None, "Closed"), ("2026-11-16T18:00:00Z", "Accepted")]:
            api = FakeAPI(pr(state="closed", merged_at=merged), self.task)
            item = sync.collect(api, self.domains, "main")[0]
            self.assertEqual(item["status"], state)
            self.assertEqual(item["merged_at"], merged)

    def test_invalid_domain_and_missing_proposal_are_visible(self):
        api = FakeAPI(pr(), self.task.replace("Travel & commuting", "Unknown domain"))
        self.assertEqual(sync.collect(api, self.domains, "main")[0]["primary"], "Needs a valid primary domain")
        with patch.object(api, "contents", return_value=None):
            item = sync.collect(api, self.domains, "main")[0]
        self.assertEqual(item["issue"], "Proposal file is unavailable")
        self.assertEqual(item["primary"], "Travel & commuting")  # Title fallback.

    def test_merged_file_falls_back_to_merge_commit(self):
        api = FakeAPI(pr(merged_at="2026-11-16T18:00:00Z", merge_commit_sha="abc123"), self.task)
        with patch.object(api, "contents", side_effect=[None, encoded(self.task)]) as read:
            text, path, issue = sync.proposal_text(api, api.pr, "task")
        self.assertEqual(text, self.task)
        self.assertEqual(issue, "")
        self.assertEqual(read.call_args_list[1].args, (path, "abc123"))

    def test_api_failure_aborts_instead_of_silently_dropping_proposals(self):
        api = FakeAPI(pr(), self.task)
        with patch.object(api, "contents", side_effect=sync.APIError(403, "Rate limit")):
            with self.assertRaises(sync.APIError):
                sync.collect(api, self.domains, "main")

    def test_unsafe_markup_and_multiline_text_cannot_add_table_rows(self):
        api = FakeAPI(pr(), self.task)
        records = sync.collect(api, self.domains, "main")
        records[0]["synopsis"] = '<script>alert(1)</script> | evil\n| [click](javascript:bad) ![img](https://bad)'
        rendered = sync.render(records, api.repository)
        self.assertNotIn("<script>", rendered)
        self.assertIn("&lt;script&gt;", rendered)
        self.assertIn(r"\| evil", rendered)
        self.assertIn(r"\[click\]", rendered)
        self.assertNotIn("\n| [click]", rendered)

    def test_contents_only_treats_not_found_as_absence(self):
        api = sync.GitHub("example/benchmark", None)
        with patch.object(api, "request", side_effect=sync.APIError(404, "Missing")):
            self.assertIsNone(api.contents("file.md", "main"))
        with patch.object(api, "request", side_effect=sync.APIError(500, "Unavailable")):
            with self.assertRaises(sync.APIError):
                api.contents("file.md", "main")

    def test_pagination_fetches_every_page(self):
        api = sync.GitHub("example/benchmark", None)
        with patch.object(api, "request", side_effect=[list(range(100)), [100]]) as request:
            self.assertEqual(list(api.pages("/repos/example/benchmark/pulls", state="all")), list(range(101)))
        self.assertIn("page=2", request.call_args_list[1].args[0])

    def test_publish_is_idempotent_and_updates_only_index(self):
        api = sync.GitHub("example/benchmark", None)
        with patch.object(api, "contents", return_value=encoded("current")), patch.object(api, "request") as request:
            self.assertFalse(sync.publish(api, sync.INDEX_BRANCH, "current"))
            request.assert_not_called()
            self.assertTrue(sync.publish(api, sync.INDEX_BRANCH, "changed"))
            endpoint, method, data = request.call_args.args
            self.assertEqual(endpoint, "/repos/example/benchmark/contents/proposals/proposal-list.md")
            self.assertEqual(method, "PUT")
            self.assertEqual(data["branch"], sync.INDEX_BRANCH)
            self.assertEqual(data["sha"], "file-sha")
            self.assertEqual(base64.b64decode(data["content"]).decode(), "changed")

    def test_publish_retries_conflict_with_fresh_file_sha(self):
        api = sync.GitHub("example/benchmark", None)
        with patch.object(api, "contents", side_effect=[encoded("old", "a"), encoded("other", "b")]), \
                patch.object(api, "request", side_effect=[sync.APIError(409, "Conflict"), {}]) as request:
            self.assertTrue(sync.publish(api, sync.INDEX_BRANCH, "new"))
        self.assertEqual(request.call_args.args[2]["sha"], "b")

    def test_generated_index_cannot_write_main(self):
        api = sync.GitHub("example/benchmark", None)
        with patch.object(api, "request") as request:
            with self.assertRaises(ValueError):
                sync.publish(api, "main", "generated data")
            request.assert_not_called()

    def test_index_branch_bootstrap_only_creates_dedicated_ref(self):
        api = sync.GitHub("example/benchmark", None)
        with patch.object(api, "request", side_effect=[sync.APIError(404, "Missing"), {"object": {"sha": "base"}}, {}]) as request:
            sync.ensure_index_branch(api, "main")
        self.assertEqual(request.call_args.args[2], {"ref": "refs/heads/proposal-index", "sha": "base"})

    def test_empty_field_does_not_capture_the_next_line(self):
        text = ("- **Primary domain (required):**\n"
                "- **Secondary domains (optional):**\n\n"
                "### Domain names\n")
        self.assertEqual(sync.field(text, "Primary domain"), "")
        self.assertEqual(sync.field(text, "Secondary domains"), "")
        filled = "  * **Primary domain (required):**   Travel & commuting  \n"
        self.assertEqual(sync.field(filled, "Primary domain"), "Travel & commuting")
        api = FakeAPI(pr(), self.task.replace("Money & insurance", ""))
        self.assertEqual(sync.collect(api, self.domains, "main")[0]["secondary"], "")

    def test_one_unreadable_proposal_is_flagged_without_aborting_the_index(self):
        api = FakeAPI(pr(), self.task)
        with patch.object(api, "contents", side_effect=ValueError("Expected a regular file")):
            item = sync.collect(api, self.domains, "main")[0]
        self.assertIn("regular Markdown file", item["issue"])
        self.assertEqual(item["primary"], "Travel & commuting")  # Title fallback.
        many = [{"filename": f"assets/{n}.png", "status": "added"} for n in range(3000)]
        with patch.object(api, "pages", side_effect=lambda path, **_: many if path.endswith("/files") else []):
            text, path, issue = sync.proposal_text(api, api.pr, "task")
        self.assertEqual((text, path), ("", ""))
        self.assertIn("too many files", issue)
        self.assertIn("Metadata: " + sync.escape_cell(item["issue"]), sync.render([item], api.repository))

    def test_long_cells_end_on_a_whole_word_and_never_inside_a_link(self):
        text = "A portal modelled on Regulations.gov (https://www.regulations.gov/docket) with comments"
        cut = sync.escape_cell(text, 45)
        self.assertEqual(cut, "A portal modelled on Regulations.gov…")
        self.assertNotIn("http", cut)
        self.assertEqual(sync.escape_cell("word " * 10, 23), "word word word word…")
        self.assertEqual(sync.escape_cell("abcde fghij", 11), "abcde fghij")
        self.assertEqual(sync.escape_cell("x" * 30, 10), "x" * 9 + "…")
        self.assertLessEqual(len(sync.escape_cell("word " * 100)), 240)

    def test_bare_links_keep_underscores_while_text_is_still_escaped(self):
        cell = sync.escape_cell("Zotero https://www.zotero.org/support/collections_and_tags uses snake_case | x")
        self.assertIn("https://www.zotero.org/support/collections_and_tags", cell)
        self.assertIn(r"snake\_case", cell)
        self.assertIn(r"\| x", cell)
        hostile = sync.escape_cell("https://bad.example/a|b[c]*d`e!f")
        self.assertEqual(hostile, r"https://bad.example/a\|b\[c\]\*d\`e\!f")

    def test_oversized_proposal_is_not_parsed(self):
        api = FakeAPI(pr(), "x" * (sync.MAX_PROPOSAL_BYTES + 1))
        text, _, issue = sync.proposal_text(api, api.pr, "task")
        self.assertEqual(text, "")
        self.assertIn("200 KB", issue)

    def test_workload_counts_only_pending_open_non_draft_requests(self):
        api = FakeAPI(pr(requested_reviewers=[{"login": "linfeng-du"}]), self.task)
        active = sync.collect(api, self.domains, "main")[0]
        records = [active, {**active, "number": 43, "status": "Draft"},
                   {**active, "number": 44, "status": "Accepted"},
                   {**active, "number": 45, "status": "Closed"},
                   {**active, "number": 46, "reviewers": [], "review": "Approved (1)"},
                   {**active, "number": 47, "reviewers": [], "review": "Awaiting review"}]
        rendered = sync.render(records, api.repository)
        self.assertIn("3 open non-draft proposals · 1 awaiting initial review · 1 drafts", rendered)
        line = next(x for x in rendered.splitlines() if x.startswith("| Task | [linfeng-du]"))
        self.assertTrue(line.endswith("| 1 |"), line)

    def test_departing_reviewer_remains_in_pr_history_but_not_active_pool_workload(self):
        api = FakeAPI(pr(requested_reviewers=[{"login": "haolun-wu"}]), self.task,
                      [review("APPROVED", 1, "haolun-wu")])
        records = sync.collect(api, self.domains, "main")
        self.assertEqual(records[0]["reviewers"], ["haolun-wu"])
        self.assertEqual(records[0]["review"], "Approved (1)")
        rendered = sync.render(records, api.repository)
        self.assertIn("@haolun-wu", rendered)
        self.assertNotIn("| Task | [haolun-wu]", rendered)
        line = next(x for x in rendered.splitlines() if x.startswith("| Task | [linfeng-du]"))
        self.assertTrue(line.endswith("| 0 |"), line)

    def test_exhausted_quota_is_reported_as_a_rate_limit(self):
        from email.message import Message
        from io import BytesIO
        from urllib.error import HTTPError
        api = sync.GitHub("example/benchmark", None)
        headers = Message()
        headers["x-ratelimit-remaining"] = "0"
        headers["x-ratelimit-reset"] = "1795305600"
        limited = HTTPError("https://api.github.com/x", 403, "Forbidden", headers, BytesIO(b"{}"))
        with patch.object(sync, "urlopen", side_effect=limited), patch.object(sync.time, "sleep"):
            with self.assertRaises(sync.RateLimited) as caught:
                api.request("/repos/example/benchmark")
        self.assertEqual(caught.exception.reset, 1795305600)
        denied = HTTPError("https://api.github.com/x", 403, "Forbidden", Message(), BytesIO(b"{}"))
        with patch.object(sync, "urlopen", side_effect=denied):
            with self.assertRaises(sync.APIError) as caught:
                api.request("/repos/example/benchmark")
        self.assertNotIsInstance(caught.exception, sync.RateLimited)

    def test_rate_limit_notice_reports_incomplete_work_with_the_reset_time(self):
        from contextlib import redirect_stdout
        from io import StringIO
        out = StringIO()
        with redirect_stdout(out):
            sync.rate_limit_notice("Proposal sync", sync.RateLimited(403, "limited", 1795305600))
        self.assertTrue(out.getvalue().startswith("::error title=GitHub API rate limit::Proposal sync is incomplete"))
        self.assertIn("00:00 UTC", out.getvalue())

    def test_cache_reuses_unchanged_proposals_and_refreshes_changed_ones(self):
        live = pr(head={"sha": "h1"}, updated_at="2026-11-21T10:00:00Z")
        api = FakeAPI(live, self.task)
        cache = {}
        first = sync.collect(api, self.domains, "main", cache, now=1000)
        self.assertEqual(list(cache), ["42"])
        api.calls.clear()
        self.assertEqual(sync.collect(api, self.domains, "main", cache, now=2000), first)
        self.assertFalse([c for c in api.calls if "/pulls/42/" in str(c) or isinstance(c, tuple) and c[0] == api.path])
        live["updated_at"] = "2026-11-21T11:00:00Z"
        api.calls.clear()
        sync.collect(api, self.domains, "main", cache, now=3000)
        self.assertTrue(any("/pulls/42/files" in str(c) for c in api.calls))
        api.calls.clear()
        sync.collect(api, self.domains, "main", cache, now=3000 + sync.OPEN_REFRESH_SECONDS)
        self.assertTrue(any("/pulls/42/files" in str(c) for c in api.calls), "open PRs are re-read after the refresh window")
        live["state"] = "closed"
        live["updated_at"] = "2026-11-21T12:00:00Z"
        sync.collect(api, self.domains, "main", cache, now=10_000)
        api.calls.clear()
        sync.collect(api, self.domains, "main", cache, now=10_000 + 10 * sync.OPEN_REFRESH_SECONDS)
        self.assertFalse(any("/pulls/42/files" in str(c) for c in api.calls), "closed, unchanged PRs stay cached")

    def test_listing_without_update_time_is_never_served_from_cache(self):
        api = FakeAPI(pr(), self.task)
        cache = {"42": {"key": None, "fetched": 0, "record": {"number": 42}}}
        records = sync.collect(api, self.domains, "main", cache, now=1)
        self.assertEqual(records[0]["primary"], "Travel & commuting")
        self.assertEqual(cache["42"]["record"], {"number": 42})

    def test_cache_is_discarded_when_code_or_policy_changes(self):
        api = sync.GitHub("example/benchmark", None)
        stored = sync.cache_content({"42": {"key": ["t", "h"], "fetched": 1, "record": {}}}, "old")
        with patch.object(api, "contents", return_value=encoded(stored)):
            self.assertEqual(sync.load_cache(api, "new"), {})
            self.assertIn("42", sync.load_cache(api, "old"))
        with patch.object(api, "contents", return_value=encoded("not json")):
            self.assertEqual(sync.load_cache(api, "old"), {})
        with patch.object(api, "contents", return_value=None):
            self.assertEqual(sync.load_cache(api, "old"), {})
        self.assertEqual(len(sync.cache_fingerprint()), 64)

    def test_large_cache_uses_pinned_blob_and_large_outputs_need_no_second_download(self):
        api = sync.GitHub("example/benchmark", None)
        records = {"42": {"title": "é" * 180_000}}
        content = sync.cache_content(records, "current")
        self.assertGreater(len(content.encode()), 1024 * 1024)
        sha = sync.git_blob_sha(content.encode())
        metadata = {"encoding": "none", "content": "", "sha": sha, "size": len(content.encode()),
                    "git_url": "https://other.invalid/blob"}
        with patch.object(api, "contents", return_value=metadata), \
                patch.object(api, "request", return_value=encoded(content, sha)) as request:
            self.assertEqual(sync.load_cache(api, "current"), records)
            request.assert_called_once_with(f"/repos/example/benchmark/git/blobs/{sha}")
            request.reset_mock()
            for path in (sync.CACHE_PATH, sync.INDEX_PATH):
                self.assertFalse(sync.publish(api, sync.INDEX_BRANCH, content, path))
            request.assert_not_called()
            self.assertTrue(sync.publish(api, sync.INDEX_BRANCH, content + " ", sync.CACHE_PATH))
            self.assertEqual(request.call_count, 1)
            endpoint, method, data = request.call_args.args
            self.assertEqual((endpoint, method), ("/repos/example/benchmark/contents/" + sync.CACHE_PATH, "PUT"))
            self.assertEqual(data["sha"], sha)
            self.assertEqual(base64.b64decode(data["content"]), (content + " ").encode())

    def test_large_index_comparison_counts_utf8_bytes_and_rechecks_conflicts(self):
        api = sync.GitHub("example/benchmark", None)
        raw = ("💡" * 300_000).encode()
        sha = hashlib.sha1(b"blob 1200000\0" + raw, usedforsecurity=False).hexdigest()
        latest = {"encoding": "none", "sha": sha, "size": len(raw)}
        with patch.object(api, "contents", side_effect=[{**latest, "sha": "0" * 40}, latest]), \
                patch.object(api, "request", side_effect=sync.APIError(409, "Conflict")) as request:
            self.assertFalse(sync.publish(api, sync.INDEX_BRANCH, raw.decode()))
            self.assertEqual(request.call_count, 1)

    def test_unreadable_large_cache_does_not_trigger_full_rebuild_or_follow_external_urls(self):
        api = sync.GitHub("example/benchmark", None)
        metadata = {"encoding": "none", "size": 2_000_000, "sha": "0" * 40}
        with patch.object(api, "contents") as contents, patch.object(api, "request") as request:
            for invalid in ({"sha": "../other"}, {"size": sync.MAX_CACHE_BYTES + 1}):
                contents.return_value = {**metadata, **invalid}
                with self.assertRaises(ValueError):
                    sync.load_cache(api, "current")
            request.assert_not_called()
            contents.return_value = metadata
            request.return_value = encoded("{}")
            with self.assertRaises(ValueError):
                sync.load_cache(api, "current")
            request.side_effect = sync.RateLimited(403, "quota exhausted")
            with self.assertRaises(sync.RateLimited):
                sync.load_cache(api, "current")
            request.reset_mock()
            with patch.object(api, "pages", return_value=[{"filename": "proposals/task/example.md"}]):
                self.assertIn("200 KB", sync.proposal_text(api, pr(), "task")[2])
            request.assert_not_called()

    def test_cold_publication_checkpoints_incompatible_cache_and_never_publishes_partial_list(self):
        api = sync.GitHub("example/benchmark", None)
        proposals = [pr(n, head={"sha": str(n)}, updated_at="t") for n in (1, 2)]
        stored = {sync.CACHE_PATH: sync.cache_content({"1": {"key": ["t", "1"], "record": {}}}, "old"),
                  sync.INDEX_PATH: "previous complete index"}
        writes = []

        def request(path, method="GET", data=None):
            if path.endswith(api.repository):
                return {"default_branch": "main"}
            if "/git/ref/" in path:
                return {}
            if "/pulls?" in path:
                return proposals
            if "/files?" in path:
                return [{"filename": "proposals/task/pickup.md", "status": "added"}]
            if "/reviews?" in path:
                return []
            key = path.split("/contents/")[1].split("?")[0]
            if method == "PUT":
                self.assertEqual(data["branch"], sync.INDEX_BRANCH)
                stored[key] = base64.b64decode(data["content"]).decode()
                writes.append(key)
                return {}
            return encoded(stored[key] if key in stored else self.task)

        def respond(req, timeout):
            path = req.full_url.split("api.github.com")[1]
            data = json.loads(req.data) if req.data else None
            return response(request(path, req.method, data))

        # Three setup reads, one listing, three reads per row, plus the write reserve.
        with patch.object(sync, "urlopen", side_effect=respond), patch.object(sync.time, "sleep"), \
                patch.object(sync, "SYNC_REST_LIMIT", sync.PUBLISH_RESERVE + 7), \
                patch.object(sync.sys, "argv", ["sync", "--repository", api.repository, "--publish"]):
            with self.assertRaisesRegex(sync.RefreshDeferred, "Index unchanged"):
                sync.main()
            self.assertEqual(writes, [sync.CACHE_PATH])
            self.assertEqual(stored[sync.INDEX_PATH], "previous complete index")
            self.assertEqual(set(json.loads(stored[sync.CACHE_PATH])["records"]), {"1"})
            sync.main()
            self.assertEqual(set(json.loads(stored[sync.CACHE_PATH])["records"]), {"1", "2"})
            self.assertIn("[#1]", stored[sync.INDEX_PATH])
            self.assertIn("[#2]", stored[sync.INDEX_PATH])

    def test_changed_heads_precede_expired_cache_and_oldest_audit_resumes(self):
        api = sync.GitHub("example/benchmark", None)
        pulls = [pr(n, head={"sha": str(n)}, updated_at="t") for n in (1, 2, 3)]
        cache = {str(p["number"]): {"fetched": 10 - p["number"], "key": sync.cache_key(p),
                                  "record": {"number": p["number"], "created_at": p["created_at"]}} for p in pulls}
        pulls[2]["head"]["sha"] = "changed"
        now = sync.OPEN_REFRESH_SECONDS + 10
        for n in (3, 2, 1):
            responses = [pulls, [{"filename": "proposals/task/pickup.md"}], encoded(self.task), []]
            api.rest_remaining = len(responses)
            with patch.object(sync, "urlopen", side_effect=[response(r) for r in responses]) as request:
                records = sync.collect(api, self.domains, "main", cache, now=now)
            self.assertEqual(request.call_count, len(responses))
            self.assertEqual([r["number"] for r in records], [3, 2, 1])
            self.assertEqual(cache[str(n)]["fetched"], now)

    def test_low_shared_quota_stops_publication_before_reading_or_writing_the_index(self):
        repo = response({"default_branch": "main"})
        repo.headers["x-ratelimit-remaining"] = str(sync.OTHER_JOBS_RESERVE)
        with patch.object(sync, "urlopen", return_value=repo) as request, \
                patch.object(sync.sys, "argv", ["sync", "--repository", "example/benchmark", "--publish"]):
            with self.assertRaisesRegex(sync.RefreshDeferred, "protect shared API quota"):
                sync.main()
            request.assert_called_once()
            self.assertEqual(request.call_args.args[0].method, "GET")

    def test_concurrent_quota_consumption_stops_sync_without_attempting_a_checkpoint(self):
        replies = [response({"default_branch": "main"}), response({}), response(encoded("{}"))]
        for item, remaining in zip(replies, [400, 205, 200]):
            item.headers["x-ratelimit-remaining"] = str(remaining)
        with patch.object(sync, "urlopen", side_effect=replies) as request, \
                patch.object(sync.sys, "argv", ["sync", "--repository", "example/benchmark", "--publish"]):
            with self.assertRaisesRegex(sync.RefreshDeferred, "without a checkpoint"):
                sync.main()
            self.assertEqual([call.args[0].method for call in request.call_args_list], ["GET"] * 3)

    def test_rest_budget_counts_retries_but_not_graphql_or_unrelated_workflows(self):
        api = sync.GitHub("example/benchmark", None)
        api.rest_remaining = 1
        with patch.object(sync, "urlopen", side_effect=[response({}), TimeoutError()]) as request, \
                patch.object(sync.time, "sleep"):
            api.request("/graphql", "POST", {"query": sync.REVIEW_QUERY})
            self.assertEqual(api.rest_remaining, 1)
            with self.assertRaises(sync.RefreshDeferred):
                api.request("/repos/example/benchmark")
            self.assertEqual(request.call_count, 2)
            self.assertIsNone(sync.GitHub("example/benchmark", None).rest_remaining)

    def test_cache_is_written_only_to_the_index_branch(self):
        api = sync.GitHub("example/benchmark", None)
        with self.assertRaises(ValueError):
            sync.publish(api, "main", "{}", sync.CACHE_PATH, "Update proposal cache")

if __name__ == "__main__":
    unittest.main()
