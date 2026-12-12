#!/usr/bin/env python3
"""Unit tests for agent-catalogue.py (stdlib unittest)."""
import importlib.util
import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("ac", Path(__file__).with_name("agent-catalogue.py"))
ac = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ac)


class Parse(unittest.TestCase):
    def test_tsv_with_and_without_authority(self):
        t = ac.parse_tsv("assign_labor\tfalse\ttrue\tL3\nget_x\ttrue\tfalse\n")
        self.assertEqual(t[0], {"name": "assign_labor", "readOnly": False, "destructive": True, "authority": "L3"})
        self.assertIsNone(t[1]["authority"])

    def test_tsv_rejects_unknown_level(self):
        self.assertIsNone(ac.parse_tsv("a\ttrue\tfalse\tL9\n")[0]["authority"])

    def test_json_meta_authority(self):
        raw = json.dumps([{"name": "a", "annotations": {"readOnlyHint": True}, "_meta": {ac.META_KEY: "L1"}},
                          {"name": "b", "annotations": {"destructiveHint": True}}])
        t = ac.parse_json(raw)
        self.assertEqual((t[0]["readOnly"], t[0]["authority"]), (True, "L1"))
        self.assertEqual((t[1]["readOnly"], t[1]["destructive"], t[1]["authority"]), (False, True, None))

    def test_a2a_authority_from_tags(self):
        e = ac.a2a_entry({"skills": [{"id": "s", "kind": "write", "tags": ["write", "authority:L3"]}, {"id": "r", "tags": []}]})
        self.assertEqual([k["authority"] for k in e["skills"]], ["L3", None])


def reg(tools, res=1, prm=1, skills=None):
    return {"contexts": {"c": {"mcp": {"tools": tools, "resources": res, "prompts": prm},
                               "a2a": {"skills": skills or []}}}}


def tool(name, read_only=True, authority: str | None = "L1"):
    return {"name": name, "readOnly": read_only, "destructive": not read_only, "authority": authority}


def skill(id_, kind="read", authority="L1"):
    return {"id": id_, "kind": kind, "authority": authority}


def ctx(tools=None, skills=None):
    return {"mcp": {"tools": tools, "resources": 1, "prompts": 1} if tools is not None else None,
            "a2a": {"skills": skills} if skills is not None else None}


class Gates(unittest.TestCase):
    def check(self, r):
        ac.REGISTRY = Path(self.id() + ".json")
        ac.REGISTRY.write_text(json.dumps(r))
        try:
            return ac.cmd_check_authority()
        finally:
            ac.REGISTRY.unlink()

    def test_clean(self):
        t = [{"name": "w", "readOnly": False, "destructive": True, "authority": "L3"}]
        self.assertEqual(self.check(reg(t)), 0)

    def test_missing_level_fails(self):
        t = [{"name": "w", "readOnly": True, "destructive": False, "authority": None}]
        self.assertEqual(self.check(reg(t)), 1)

    def test_write_tool_at_l1_fails(self):
        t = [{"name": "w", "readOnly": False, "destructive": False, "authority": "L1"}]
        self.assertEqual(self.check(reg(t)), 1)

    def test_missing_prompt_fails(self):
        t = [{"name": "w", "readOnly": True, "destructive": False, "authority": "L1"}]
        self.assertEqual(self.check(reg(t, prm=0)), 1)

    def test_write_skill_at_l2_fails(self):
        t = [{"name": "w", "readOnly": True, "destructive": False, "authority": "L1"}]
        self.assertEqual(self.check(reg(t, skills=[{"id": "s", "kind": "write", "authority": "L2"}])), 1)

    def test_unpinned_registry_fails(self):
        self.assertEqual(self.check(reg(None)), 1)


class Graph(unittest.TestCase):
    def two_contexts(self):
        return {"contexts": {
            "b": ctx([tool("get_product")]),
            "a": ctx([tool("get_product", authority=None)],
                     [skill("assign_labor", "write", "L3"), skill("get_product")]),
        }}

    def test_split_intent(self):
        self.assertEqual(ac.split_intent("request_move"), ("request", "move"))
        self.assertEqual(ac.split_intent("apply_reschedule_plan"), ("apply", "reschedule_plan"))
        self.assertEqual(ac.split_intent("poll"), ("poll", ""))

    def test_confirmation_by_level(self):
        self.assertEqual([ac.confirmation_of(l) for l in ("L1", "L2", "L3", "L4", None)],
                         ["none", "none", "human", "envelope", "unclassified"])

    def test_routes_carry_the_route_fields(self):
        g = ac.build_graph(self.two_contexts())
        self.assertEqual((g["version"], g["supervisor"], g["maxHops"], g["unmatchedIntent"]), (1, "warehouse-ops-agent", 2, "reject"))
        write = next(r for r in g["routes"] if r["name"] == "assign_labor")
        self.assertEqual(write, {"context": "a", "surface": "a2a", "name": "assign_labor", "action": "assign", "resource": "labor",
                                 "authority": "L3", "changesState": True, "confirmation": "human"})
        unclassified = next(r for r in g["routes"] if r["context"] == "a" and r["surface"] == "mcp")
        self.assertEqual((unclassified["authority"], unclassified["confirmation"], unclassified["changesState"]), (None, "unclassified", False))
        read = next(r for r in g["routes"] if r["context"] == "b")
        self.assertEqual((read["confirmation"], read["changesState"]), ("none", False))

    def test_routes_are_sorted_and_stable(self):
        g = ac.build_graph(self.two_contexts())
        keys = [(r["action"], r["resource"], r["context"], r["surface"]) for r in g["routes"]]
        self.assertEqual(keys, sorted(keys))
        self.assertEqual(g, ac.build_graph(self.two_contexts()))

    def test_ambiguous_intent_lists_every_owner(self):
        g = ac.build_graph(self.two_contexts())
        self.assertEqual(g["ambiguous"], [{"action": "get", "resource": "product", "contexts": ["a", "b"]}])
        alone = ac.build_graph({"contexts": {"a": ctx([tool("get_product")]), "b": ctx([tool("list_waves")])}})
        self.assertEqual(alone["ambiguous"], [])

    def test_graph_stats(self):
        s = ac.graph_stats(ac.build_graph(self.two_contexts()))
        self.assertEqual(s, {"routes": 4, "declared": 3, "changes_state": 1, "ambiguous": 1})

    def test_no_surfaces_yield_an_empty_graph(self):
        g = ac.build_graph({"contexts": {"a": {"mcp": None, "a2a": None}, "b": ctx(None, [])}})
        self.assertEqual((g["routes"], g["ambiguous"]), ([], []))


class EdgePolicy(unittest.TestCase):
    def test_only_the_unconfirmed_mcp_routes_are_exposed(self):
        g = ac.build_graph(Graph().two_contexts())
        e = ac.build_edge_policy(g)
        self.assertEqual(e["mechanism"], "MCPRoute toolSelector.include")
        self.assertEqual(e["routes"]["b"], {"path": "/api/mcp/b", "include": ["get_product"]})
        # a: an unclassified MCP tool and an L3 write; its L1 route is an A2A skill, which the edge never carries
        self.assertEqual(e["routes"]["a"], {"path": "/api/mcp/a", "include": []})
        only_hidden = ac.build_graph({"contexts": {"w": ctx([tool("assign_labor", read_only=False, authority="L3")])}})
        self.assertEqual(ac.build_edge_policy(only_hidden)["routes"], {"w": {"path": "/api/mcp/w", "include": []}})

    def test_render_counts_exposed_and_withheld(self):
        text = ac.render(Graph().two_contexts())
        self.assertEqual(ac.mdx_problems(text), [])
        self.assertIn("| MCP routes exposed at the edge (confirmation none) | 1 |", text)
        self.assertIn("| MCP routes withheld at the edge (L3, L4, unclassified) | 1 |", text)  # the unclassified MCP tool


class Page(unittest.TestCase):
    def test_render_is_mdx_safe_and_stable(self):
        r = reg([{"name": "w", "readOnly": False, "destructive": True, "authority": "L3"}])
        text = ac.render(r)
        self.assertEqual(ac.mdx_problems(text), [])
        self.assertEqual(text, ac.render(r))
        self.assertIn("| `c` | `w` | L3 |", text)

    def test_render_has_the_graph_section(self):
        text = ac.render(Graph().two_contexts())
        self.assertEqual(ac.mdx_problems(text), [])
        self.assertIn("| Routes (tools and skills) | 4 |", text)
        self.assertIn("| Intents owned by more than one context | 1 |", text)
        self.assertIn("| `get` | `product` | `a`, `b` |", text)
        empty = ac.render({"contexts": {"a": {"mcp": None, "a2a": None}}})
        self.assertIn("| Intents owned by more than one context | 0 |", empty)
        self.assertEqual(ac.mdx_problems(empty), [])

    def test_mdx_problems_detects_comment_and_brace(self):
        self.assertTrue(ac.mdx_problems("<!-- x -->"))
        self.assertTrue(ac.mdx_problems("see {id} here"))
        self.assertEqual(ac.mdx_problems("see `{id}` here"), [])


class Outputs(unittest.TestCase):
    """The committed page and graph must both equal what the registry renders (docs CI `--check-page`)."""

    def test_check_page_covers_page_and_graph(self):
        base = Path(self.id().replace(".", "_"))
        r = reg([{"name": "w", "readOnly": True, "destructive": False, "authority": "L1"}])
        ac.REGISTRY, ac.PAGE, ac.GRAPH = base.with_name(base.name + ".json"), base.with_name(base.name + ".md"), base.with_name(base.name + "-graph.json")
        ac.EDGE = base.with_name(base.name + "-edge.json")
        self.addCleanup(lambda: ac.EDGE.unlink(missing_ok=True))
        try:
            ac.REGISTRY.write_text(json.dumps(r))
            self.assertEqual(ac.cmd_check_page(), 1)  # page and graph missing
            ac.cmd_render()
            self.assertEqual(ac.cmd_check_page(), 0)
            ac.GRAPH.write_text(json.dumps(ac.build_graph(r), indent=2).replace('"maxHops": 2', '"maxHops": 3') + "\n")
            self.assertEqual(ac.cmd_check_page(), 1)  # graph drifted from the registry
            ac.PAGE.write_text(ac.PAGE.read_text() + "\n")
            self.assertEqual(ac.cmd_check_page(), 1)  # page drifted too
            ac.PAGE.write_text(ac.render(r))
            ac.EDGE.write_text(json.dumps(ac.build_edge_policy(ac.build_graph(r)), indent=2).replace('"version": 1', '"version": 2') + "\n")
            self.assertEqual(ac.cmd_check_page(), 1)  # edge policy drifted
        finally:
            for p in (ac.REGISTRY, ac.PAGE, ac.GRAPH):
                p.unlink(missing_ok=True)


FIXTURES = Path(__file__).with_name("testdata") / "agent-catalogue"


def fixture_repo(test: unittest.TestCase, files: dict[str, str]) -> Path:
    """A throwaway git repo whose origin/develop holds `files` (repo path -> fixture name), as --refresh reads it."""
    d = Path(tempfile.mkdtemp(prefix="ac-fixture-"))
    test.addCleanup(shutil.rmtree, d, True)
    run = lambda *a: subprocess.run(["git", "-C", str(d), *a], check=True, capture_output=True)
    run("init", "-q")
    for dest, src in files.items():
        p = d / dest
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text((FIXTURES / src).read_text())
    run("add", "-A")
    run("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", "fixture")
    run("update-ref", "refs/remotes/origin/develop", "HEAD")
    return d


TESTDATA = f"{ac.MCP_DIR}/testdata"
A2A_DIR = "internal/adapters/inbound/a2a"
A2A_TESTDATA = f"{A2A_DIR}/testdata"


class Goldens(unittest.TestCase):
    """Every tool registry golden format in the fleet, read from origin/develop (JSON preferred, TSV fallback)."""

    def names(self, entry):
        return {t["name"]: t["authority"] for t in entry["tools"]}

    def test_json_tools_list_dump(self):
        repo = fixture_repo(self, {f"{TESTDATA}/tool_registry.golden.json": "tool_registry.golden.json"})
        e = ac.mcp_entry(repo, "origin/develop")
        self.assertEqual(self.names(e), {"apply_thing": "L3", "get_thing": "L1"})
        self.assertFalse(next(t for t in e["tools"] if t["name"] == "apply_thing")["readOnly"])

    def test_tsv_with_header_comment(self):
        repo = fixture_repo(self, {f"{TESTDATA}/tool_registry.golden": "tool_registry.golden"})
        e = ac.mcp_entry(repo, "origin/develop")
        self.assertEqual(self.names(e), {"get_backlog_telemetry": "L3", "peek_backlog_telemetry": "L1",
                                         "peek_rebalance_recommendation": "L2"})

    def test_json_preferred_when_both_exist(self):
        repo = fixture_repo(self, {f"{TESTDATA}/tool_registry.golden.json": "tool_registry.golden.json",
                                   f"{TESTDATA}/tool_registry.golden": "tool_registry.golden"})
        self.assertEqual(set(self.names(ac.mcp_entry(repo, "origin/develop"))), {"apply_thing", "get_thing"})

    def test_json_rpc_response_dump(self):
        repo = fixture_repo(self, {f"{TESTDATA}/tool_registry.golden.json": "tool_registry.rpc.golden.json"})
        self.assertEqual(self.names(ac.mcp_entry(repo, "origin/develop")), {"peek_thing": "L2"})


class A2ASource(unittest.TestCase):
    """A2A skill authority (tag authority:L<n>) read from the context's develop card, overlaying the card index."""

    def test_skills_from_card_golden(self):
        tags = ac.skills_from_card((FIXTURES / "agent_card.golden.json").read_text())
        self.assertEqual(tags["move_thing"], ["thing", "write", "authority:L3"])

    def test_skills_from_go_source_resolves_constants(self):
        tags = ac.skills_from_go((FIXTURES / "a2a_server.go.txt").read_text())
        self.assertEqual(tags, {"flow_status": ["wes", "telemetry", "write", "authority:L3"],
                                "release_next_work": ["wes", "release", "write", "authority:L3"],
                                "peek_thing": ["wes", "read", "authority:L1"]})

    def test_card_golden_preferred_over_go_source(self):
        repo = fixture_repo(self, {f"{A2A_TESTDATA}/agent_card.golden.json": "agent_card.golden.json",
                                   f"{A2A_DIR}/server.go": "a2a_server.go.txt"})
        self.assertEqual(set(ac.repo_skill_tags(repo, "origin/develop")), {"thing_status", "move_thing"})

    def test_go_source_when_no_card_golden(self):
        repo = fixture_repo(self, {f"{A2A_DIR}/server.go": "a2a_server.go.txt"})
        self.assertIn("flow_status", ac.repo_skill_tags(repo, "origin/develop"))

    def test_no_a2a_adapter_yields_none(self):
        repo = fixture_repo(self, {f"{TESTDATA}/tool_registry.golden": "tool_registry.golden"})
        self.assertIsNone(ac.repo_skill_tags(repo, "origin/develop"))

    def test_develop_tags_overlay_the_card_index(self):
        indexed = {"skills": [{"id": "flow_status", "kind": "read", "tags": ["read"]},
                              {"id": "gone_skill", "kind": "read", "tags": ["read", "authority:L1"]}]}
        develop = ac.skills_from_go((FIXTURES / "a2a_server.go.txt").read_text())
        e = ac.a2a_entry(indexed, develop)
        self.assertEqual(e["skills"], [
            {"id": "flow_status", "kind": "write", "authority": "L3"},     # develop wins: level and kind
            {"id": "gone_skill", "kind": "read", "authority": "L1"},       # not on develop: the index keeps it
            {"id": "peek_thing", "kind": "read", "authority": "L1"},       # only on develop: added, sorted
            {"id": "release_next_work", "kind": "write", "authority": "L3"},
        ])
        self.assertEqual(ac.a2a_entry(indexed)["skills"][0], {"id": "flow_status", "kind": "read", "authority": None})


if __name__ == "__main__":
    unittest.main()
