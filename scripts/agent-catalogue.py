#!/usr/bin/env python3
"""Fleet agent catalogue: every MCP tool and A2A skill with its authority level.

Agentic Standard v2 (AS-1, AS-3, AS-6) and the Agentic coordination model. The registry
(docs/architecture/agent-catalogue.json) is built OFFLINE from sources that each repo already
pins in CI, so no cluster is needed:

  * MCP tools   - the repo's internal/adapters/inbound/mcp/testdata/tool_registry.golden
                  (TSV: name, readOnly, destructive[, authority]) or .golden.json
                  (the tools/list payload; authority is _meta["com.warehouse/authority"]).
  * MCP surface - git grep counts of AddResource / AddResourceTemplate / AddPrompt.
  * A2A skills  - docs/architecture/a2a-agents.json (tag "authority:L<n>"; the card registry is
                  refreshed from live cards by a2a-cards.py --write), overlaid by the tags each context
                  declares on develop: internal/adapters/inbound/a2a/testdata/agent_card.golden.json when
                  pinned, else the a2a.AgentSkill literals of its Card() source. Develop wins for the level
                  and the kind (read/write tag); a skill only on develop is added.

The edge policy (docs/architecture/agent-edge-policy.json) is derived from the graph: per MCP server the public
path and the toolSelector.include of its Agent Router MCPRoute (the routes with confirmation none).

The capability graph (docs/architecture/agent-capability-graph.json) is derived from the registry:
one route per tool and skill with its intent (action, resource), owning context, authority level
and the confirmation it requires, plus the intents owned by more than one context.

usage:
  agent-catalogue.py --refresh [ROOT] [--fetch]  rebuild the registry, the page and the graph from
                                        ROOT/<repo> (origin/develop; --fetch runs git fetch in each
                                        repo first)
  agent-catalogue.py --render           rewrite the page, the graph and the edge policy from the committed
                                        registry (no repository reads)
  agent-catalogue.py --check-page       registry, page, graph and edge policy agree, page is MDX-safe (docs CI)
  agent-catalogue.py --check-authority  exit 1 unless every tool/skill declares a level and every
                                        MCP server has a resource and a prompt (rollout gate)
  agent-catalogue.py --report           print the adoption summary

ROOT defaults to $WAREHOUSE_ROOT or the parent of this repository. Stdlib only.
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
REGISTRY = HERE / "docs/architecture/agent-catalogue.json"
PAGE = HERE / "docs/architecture/agent-catalogue.md"
GRAPH = HERE / "docs/architecture/agent-capability-graph.json"
# Edge policy (Agentic coordination model, phase 3): the tools each MCP server exposes through the Agent Router.
EDGE = HERE / "docs/architecture/agent-edge-policy.json"
EDGE_PATH_PREFIX = "/api/mcp/"
A2A_REGISTRY = HERE / "docs/architecture/a2a-agents.json"
MCP_DIR = "internal/adapters/inbound/mcp"
GOLDENS = (f"{MCP_DIR}/testdata/tool_registry.golden.json", f"{MCP_DIR}/testdata/tool_registry.golden")
A2A_DIR = "internal/adapters/inbound/a2a"
CARD_GOLDEN = f"{A2A_DIR}/testdata/agent_card.golden.json"
META_KEY = "com.warehouse/authority"
LEVELS = ("L1", "L2", "L3", "L4")
BRANCHES = ("origin/develop", "origin/main")
# MCP-only servers (no A2A card) that still belong in the catalogue: the orchestrating agent, and the two
# test-support simulators whose MCP surface is deliberate (payment-provider-simulator ADR 0007, equipment-emulator ADR 0008).
EXTRA_CONTEXTS = ("warehouse-ops-agent", "payment-provider-simulator", "equipment-emulator")
# Agentic coordination model: the one agent that pursues a goal across contexts, the hop limit of a goal,
# and the gate a caller applies before a call, by authority level (AS-1).
SUPERVISOR = "warehouse-ops-agent"
MAX_HOPS = 2
CONFIRMATION_EDGE_OK = "none"  # the only confirmation the edge admits
CONFIRMATION = {"L1": "none", "L2": "none", "L3": "human", "L4": "envelope"}


def git(repo: Path, *args: str) -> str | None:
    p = subprocess.run(["git", "-C", str(repo), *args], capture_output=True, text=True)
    return p.stdout if p.returncode == 0 else None


def branch_of(repo: Path) -> str | None:
    for b in BRANCHES:
        if git(repo, "rev-parse", "-q", "--verify", b) is not None:
            return b
    return None


def parse_tsv(text: str) -> list[dict]:
    tools = []
    for line in text.splitlines():
        cols = line.split("\t")
        if len(cols) < 3 or not cols[0].strip() or cols[0].lstrip().startswith("#"):
            continue
        auth = cols[3].strip() if len(cols) > 3 and cols[3].strip() in LEVELS else None
        tools.append({"name": cols[0].strip(), "readOnly": cols[1] == "true", "destructive": cols[2] == "true", "authority": auth})
    return tools


def parse_json(text: str) -> list[dict]:
    data = json.loads(text)
    if isinstance(data, dict):  # {"tools": [...]} or a whole JSON-RPC tools/list response
        data = data.get("tools", (data.get("result") or {}).get("tools", []))
    tools = []
    for t in data:
        ann = t.get("annotations") or {}
        auth = (t.get("_meta") or {}).get(META_KEY)
        tools.append({
            "name": t["name"],
            "readOnly": bool(ann.get("readOnlyHint")),
            "destructive": bool(ann.get("destructiveHint")),
            "authority": auth if auth in LEVELS else None,
        })
    return tools


def mcp_entry(repo: Path, branch: str) -> dict | None:
    tools = None
    for g in GOLDENS:
        text = git(repo, "show", f"{branch}:{g}")
        if text is not None:
            tools = parse_json(text) if g.endswith(".json") else parse_tsv(text)
            break
    exists = git(repo, "ls-tree", "-r", "--name-only", branch, MCP_DIR + "/")
    if tools is None and not exists:
        return None
    count = lambda pat: len((git(repo, "grep", "-hE", pat, branch, "--", MCP_DIR, ":!*_test.go") or "").splitlines())
    return {
        "tools": sorted(tools, key=lambda t: t["name"]) if tools is not None else None,
        "resources": count(r"\.AddResource(Template)?\("),
        "prompts": count(r"\.AddPrompt\("),
    }


def authority_of(tags: list[str]) -> str | None:
    return next((t.split(":", 1)[1] for t in tags if t.startswith("authority:") and t.split(":", 1)[1] in LEVELS), None)


def kind_of(tags: list[str], default: str = "read") -> str:
    return "write" if "write" in tags else "read" if "read" in tags else default


def skills_from_card(text: str) -> dict[str, list[str]]:
    """Skill id -> tags of an Agent Card JSON (the agent_card.golden.json a context pins)."""
    return {s["id"]: list(s.get("tags") or []) for s in json.loads(text).get("skills", []) if s.get("id")}


GO_CONST = re.compile(r'^\s*(?:const\s+)?([A-Za-z_]\w*)\s*(?:string\s*)?=\s*"([^"\\]*)"', re.M)
GO_SKILL_ID = re.compile(r'^\s*ID:\s*("[^"\\]*"|[A-Za-z_][\w.]*)\s*,', re.M)
GO_TAGS = re.compile(r'^\s*Tags:\s*\[\]string\{([^}]*)\}', re.M)


def go_value(expr: str, consts: dict[str, str]) -> str | None:
    expr = expr.strip()
    if expr.startswith('"') and expr.endswith('"') and len(expr) >= 2:
        return expr[1:-1]
    return consts.get(expr.split(".")[-1])


def skills_from_go(text: str) -> dict[str, list[str]]:
    """Skill id -> tags of the a2a.AgentSkill literals in a context's Card() source. An ID and its Tags are fields
    of the same literal: the Tags that follow an ID before the next ID belong to it. Identifiers resolve through
    the package's string constants (skillFlowStatus, authorityL1Tag); an unresolvable tag is dropped."""
    consts = dict(GO_CONST.findall(text))
    ids = list(GO_SKILL_ID.finditer(text))
    out: dict[str, list[str]] = {}
    for i, m in enumerate(ids):
        sid = go_value(m.group(1), consts)
        end = ids[i + 1].start() if i + 1 < len(ids) else len(text)
        tm = GO_TAGS.search(text, m.end(), end)
        if sid and tm:
            vals = (go_value(e, consts) for e in tm.group(1).split(",") if e.strip())
            out[sid] = [v for v in vals if v is not None]
    return out


def repo_skill_tags(repo: Path, branch: str) -> dict[str, list[str]] | None:
    """The A2A skills a context declares on `branch`: its pinned card golden when present, else its Card() source."""
    card = git(repo, "show", f"{branch}:{CARD_GOLDEN}")
    if card is not None:
        return skills_from_card(card)
    files = (git(repo, "ls-tree", "-r", "--name-only", branch, A2A_DIR + "/") or "").split()
    src = [f for f in files if f.endswith(".go") and not f.endswith("_test.go") and "/testdata/" not in f]
    if not src:
        return None
    return skills_from_go("\n".join(git(repo, "show", f"{branch}:{f}") or "" for f in src)) or None


def a2a_entry(a2a: dict | None, develop: dict[str, list[str]] | None = None) -> dict | None:
    """The A2A skills of a context: the card index (a2a-agents.json, live cards) overlaid by the tags the context
    declares on develop, which win for level and kind; skills only on develop are added after, sorted by id."""
    if not a2a:
        return None
    dev: dict[str, list[str]] = develop or {}
    skills = []
    for s in a2a.get("skills", []):
        tags = dev.get(s["id"], s.get("tags", []))
        skills.append({"id": s["id"], "kind": kind_of(tags, s.get("kind", "read")) if s["id"] in dev else s.get("kind", "read"),
                       "authority": authority_of(tags)})
    known = {s["id"] for s in skills}
    for sid in sorted(set(dev) - known):
        skills.append({"id": sid, "kind": kind_of(dev[sid]), "authority": authority_of(dev[sid])})
    return {"skills": skills}


def load_a2a() -> dict:
    return json.loads(A2A_REGISTRY.read_text()).get("agents", {})


def build_registry(root: Path) -> dict:
    a2a = load_a2a()
    names = sorted(set(a2a) | set(EXTRA_CONTEXTS))
    reg: dict = {"contexts": {}}
    for n in names:
        repo = root / n
        mcp, develop = None, None
        if (repo / ".git").exists() or (repo / ".git").is_file():
            b = branch_of(repo)
            mcp = mcp_entry(repo, b) if b else None
            develop = repo_skill_tags(repo, b) if b and n in a2a else None
        reg["contexts"][n] = {"mcp": mcp, "a2a": a2a_entry(a2a.get(n), develop)}
    return reg


def load_registry() -> dict:
    return json.loads(REGISTRY.read_text())


def level_counts(items: list[dict]) -> str:
    c = {l: sum(1 for i in items if i.get("authority") == l) for l in LEVELS}
    parts = [f"{l} {n}" for l, n in c.items() if n]
    return ", ".join(parts) if parts else "none declared"


def stats(reg: dict) -> dict:
    s = {"contexts": 0, "mcp_servers": 0, "tools": 0, "tools_declared": 0, "skills": 0, "skills_declared": 0, "complete_surface": 0}
    for c in reg["contexts"].values():
        s["contexts"] += 1
        m, a = c.get("mcp"), c.get("a2a")
        if m:
            s["mcp_servers"] += 1
            tools = m["tools"] or []
            s["tools"] += len(tools)
            s["tools_declared"] += sum(1 for t in tools if t["authority"])
            if m["resources"] and m["prompts"]:
                s["complete_surface"] += 1
        if a:
            s["skills"] += len(a["skills"])
            s["skills_declared"] += sum(1 for k in a["skills"] if k["authority"])
    return s


def split_intent(name: str) -> tuple[str, str]:
    """(action, resource) of a tool or skill name: the fleet names them verb first, so the first word is the action."""
    action, _, resource = name.partition("_")
    return action, resource


def confirmation_of(level: str | None) -> str:
    """The gate a caller applies before the call, by authority level (AS-1); unclassified when the level is missing."""
    return CONFIRMATION.get(level or "", "unclassified")


def build_graph(reg: dict) -> dict:
    """The routing table of the Agentic coordination model: one route per tool and skill, derived from the registry."""
    routes = []
    for n, c in sorted(reg["contexts"].items()):
        m, a = c.get("mcp"), c.get("a2a")
        for t in (m["tools"] or []) if m else []:
            action, resource = split_intent(t["name"])
            routes.append({"context": n, "surface": "mcp", "name": t["name"], "action": action, "resource": resource,
                           "authority": t["authority"], "changesState": not t["readOnly"], "confirmation": confirmation_of(t["authority"])})
        for k in (a["skills"] if a else []):
            action, resource = split_intent(k["id"])
            routes.append({"context": n, "surface": "a2a", "name": k["id"], "action": action, "resource": resource,
                           "authority": k["authority"], "changesState": k["kind"] == "write", "confirmation": confirmation_of(k["authority"])})
    routes.sort(key=lambda r: (r["action"], r["resource"], r["context"], r["surface"]))
    owners: dict[tuple[str, str], set[str]] = {}
    for r in routes:
        owners.setdefault((r["action"], r["resource"]), set()).add(r["context"])
    ambiguous = [{"action": a, "resource": r, "contexts": sorted(cs)} for (a, r), cs in sorted(owners.items()) if len(cs) > 1]
    return {"version": 1, "supervisor": SUPERVISOR, "maxHops": MAX_HOPS, "unmatchedIntent": "reject", "routes": routes, "ambiguous": ambiguous}


def build_edge_policy(g: dict) -> dict:
    """What the Agent Router edge exposes of each MCP server: the routes that need no confirmation (L1, L2).
    An MCPRoute per context (aigateway.envoyproxy.io/v1alpha1, chart ai-gateway-crds-helm 1.3.0) carries the
    public path and a toolSelector.include of exactly these names; everything else, L3 and L4, is not exposed.
    A server with no exposed tool gets an empty include, which exposes nothing."""
    routes: dict[str, list[str]] = {}
    for r in g["routes"]:
        if r["surface"] != "mcp":
            continue
        if r["confirmation"] == CONFIRMATION_EDGE_OK:
            routes.setdefault(r["context"], []).append(r["name"])
    for ctx in sorted({r["context"] for r in g["routes"] if r["surface"] == "mcp"}):
        routes.setdefault(ctx, [])
    return {"version": 1, "generatedFrom": "agent-capability-graph.json", "mechanism": "MCPRoute toolSelector.include",
            "routes": {c: {"path": EDGE_PATH_PREFIX + c, "include": sorted(names)} for c, names in sorted(routes.items())}}


def graph_stats(g: dict) -> dict:
    routes = g["routes"]
    return {"routes": len(routes), "declared": sum(1 for r in routes if r["authority"]),
            "changes_state": sum(1 for r in routes if r["changesState"]), "ambiguous": len(g["ambiguous"])}


def render(reg: dict) -> str:
    s = stats(reg)
    graph = build_graph(reg)
    g = graph_stats(graph)
    out = [
        "---",
        "title: Agent catalogue",
        "sidebar_label: Agent catalogue",
        'description: "Every MCP tool and A2A skill in the fleet with its authority level (L1 inform to L4 act within an envelope), which MCP servers offer resources and prompts, and the capability graph that resolves an intent to its owning context. Generated from the repositories pinned tool registries and the A2A card index."',
        "---",
        "",
        "# Agent catalogue",
        "",
        "{/* GENERATED by scripts/agent-catalogue.py from agent-catalogue.json. Do not edit by hand:",
        "    run scripts/agent-catalogue.py --refresh (or --render), then commit the files. */}",
        "",
        "The Agentic Standard v2 asks every MCP tool and A2A skill to declare an authority level, and every MCP",
        "server to offer tools, at least one resource and at least one prompt. This page tracks adoption.",
        "",
        "| Level | Meaning |",
        "|---|---|",
        "| L1 | inform: reads facts, changes nothing |",
        "| L2 | recommend: returns a proposal, changes nothing |",
        "| L3 | act on approval: changes state behind a human confirmation |",
        "| L4 | act within an envelope enforced by the owning domain, granted by an ADR |",
        "",
        "## Adoption",
        "",
        "| Measure | Declared | Total |",
        "|---|---|---|",
        f"| MCP tools with an authority level | {s['tools_declared']} | {s['tools']} |",
        f"| A2A skills with an authority level | {s['skills_declared']} | {s['skills']} |",
        f"| MCP servers with a resource and a prompt | {s['complete_surface']} | {s['mcp_servers']} |",
        "",
        "## By context",
        "",
        "| Context | MCP tools | MCP levels | Resources | Prompts | A2A skills | A2A levels |",
        "|---|---|---|---|---|---|---|",
    ]
    for n, c in sorted(reg["contexts"].items()):
        m, a = c.get("mcp"), c.get("a2a")
        if m:
            tools = m["tools"]
            mt = str(len(tools)) if tools is not None else "no pinned registry"
            ml = level_counts(tools) if tools is not None else "unknown"
            mr, mp = str(m["resources"]), str(m["prompts"])
        else:
            mt, ml, mr, mp = "no MCP server", "-", "-", "-"
        if a:
            at, al = str(len(a["skills"])), level_counts(a["skills"])
        else:
            at, al = "no A2A agent", "-"
        out.append(f"| `{n}` | {mt} | {ml} | {mr} | {mp} | {at} | {al} |")
    out += ["", "## Tools that change state", "",
            "Write tools are L3 unless the owning context's ADR grants L4.", "",
            "| Context | Tool | Level |", "|---|---|---|"]
    rows = 0
    for n, c in sorted(reg["contexts"].items()):
        m = c.get("mcp")
        for t in (m["tools"] or []) if m else []:
            if not t["readOnly"]:
                out.append(f"| `{n}` | `{t['name']}` | {t['authority'] or 'not declared'} |")
                rows += 1
    if not rows:
        out.append("| - | - | - |")
    out += ["", "## Capability graph", "",
            "The Agentic coordination model resolves an intent, an action and a resource, against `agent-capability-graph.json`,",
            "generated with this page from the same registry: one route per tool and skill with its owning context, surface,",
            "authority level and the confirmation it requires. An intent with no route is rejected, never forwarded.", "",
            "| Measure | Count |", "|---|---|",
            f"| Routes (tools and skills) | {g['routes']} |",
            f"| Routes with an authority level | {g['declared']} |",
            f"| Routes that change state | {g['changes_state']} |",
            f"| Intents owned by more than one context | {g['ambiguous']} |", "",
            "An intent owned by several contexts is resolved only when the goal names the owning context.", "",
            "| Action | Resource | Contexts |", "|---|---|---|"]
    if graph["ambiguous"]:
        for a in graph["ambiguous"]:
            out.append(f"| `{a['action']}` | `{a['resource']}` | {', '.join('`' + c + '`' for c in a['contexts'])} |")
    else:
        out.append("| - | - | - |")
    edge = build_edge_policy(graph)
    exposed = sum(len(v["include"]) for v in edge["routes"].values())
    out += ["", "## Edge exposure", "",
            "The Agent Router exposes of each MCP server only the routes that need no confirmation: `agent-edge-policy.json`,",
            "generated with this page, holds the public path and the `toolSelector.include` list of one MCPRoute per context.",
            "L3 and L4 tools and the unclassified ones are not exposed at the edge; inside the cluster nothing changes.", "",
            "| Measure | Count |", "|---|---|",
            f"| MCP routes exposed at the edge (confirmation none) | {exposed} |",
            f"| MCP routes withheld at the edge (L3, L4, unclassified) | {sum(1 for r in graph['routes'] if r['surface'] == 'mcp') - exposed} |",
            f"| MCP servers with an MCPRoute | {len(edge['routes'])} |", "",
            "A documented intent until the MCPRoutes are applied and the conformance probe proves an L3 tool refused at the edge.", ""]
    return "\n".join(out) + "\n"


def mdx_problems(text: str) -> list[str]:
    bad = []
    if "<!--" in text:
        bad.append("HTML comment; use a braces comment")
    body = re.sub(r"`[^`]*`", "", text)
    body = re.sub(r"\{/\*.*?\*/\}", "", body, flags=re.S)
    for m in re.finditer(r"[<{]", body):
        bad.append(f"bare {m.group(0)!r} outside a code span")
        break
    return bad


def write_outputs(reg: dict) -> dict:
    PAGE.write_text(render(reg))
    GRAPH.write_text(json.dumps(build_graph(reg), indent=2) + "\n")
    EDGE.write_text(json.dumps(build_edge_policy(build_graph(reg)), indent=2) + "\n")
    return stats(reg)


def cmd_refresh(root: Path) -> int:
    reg = build_registry(root)
    REGISTRY.write_text(json.dumps(reg, indent=2) + "\n")
    s = write_outputs(reg)
    print(f"wrote {REGISTRY.name}, {PAGE.name} and {GRAPH.name}: {s['tools_declared']}/{s['tools']} tools, "
          f"{s['skills_declared']}/{s['skills']} skills declared; {s['complete_surface']}/{s['mcp_servers']} servers with resource+prompt")
    return 0


def cmd_render() -> int:
    s = write_outputs(load_registry())
    print(f"wrote {PAGE.name} and {GRAPH.name} from {REGISTRY.name}: {s['tools']} tools, {s['skills']} skills")
    return 0


def cmd_check_page() -> int:
    reg = load_registry()
    want = render(reg)
    have = PAGE.read_text() if PAGE.exists() else ""
    probs = mdx_problems(have)
    if have != want:
        probs.append(f"page differs from the registry: run scripts/agent-catalogue.py --render and commit {PAGE.name}")
    want_graph = json.dumps(build_graph(reg), indent=2) + "\n"
    have_graph = GRAPH.read_text() if GRAPH.exists() else ""
    if have_graph != want_graph:
        probs.append(f"capability graph differs from the registry: run scripts/agent-catalogue.py --render and commit {GRAPH.name}")
    want_edge = json.dumps(build_edge_policy(build_graph(reg)), indent=2) + "\n"
    have_edge = EDGE.read_text() if EDGE.exists() else ""
    if have_edge != want_edge:
        probs.append(f"edge policy differs from the registry: run scripts/agent-catalogue.py --render and commit {EDGE.name}")
    if probs:
        print("agent catalogue check FAILED:\n  " + "\n  ".join(probs))
        return 1
    print("agent catalogue page, capability graph and edge policy match the registry")
    return 0


def cmd_check_authority() -> int:
    reg = load_registry()
    miss = []
    for n, c in sorted(reg["contexts"].items()):
        m, a = c.get("mcp"), c.get("a2a")
        if m:
            if m["tools"] is None:
                miss.append(f"{n}: MCP server has no pinned tool registry golden, so its tools cannot be catalogued")
            for t in m["tools"] or []:
                if not t["authority"]:
                    miss.append(f"{n}: MCP tool {t['name']} has no authority level")
                elif not t["readOnly"] and t["authority"] in ("L1", "L2"):
                    miss.append(f"{n}: write tool {t['name']} is {t['authority']} (must be L3 or L4)")
            if not (m["resources"] and m["prompts"]):
                miss.append(f"{n}: MCP server lacks a resource or a prompt (resources={m['resources']}, prompts={m['prompts']})")
        if a:
            for k in a["skills"]:
                if not k["authority"]:
                    miss.append(f"{n}: A2A skill {k['id']} has no authority tag")
                elif k["kind"] == "write" and k["authority"] in ("L1", "L2"):
                    miss.append(f"{n}: write skill {k['id']} is {k['authority']} (must be L3 or L4)")
    if miss:
        print(f"{len(miss)} authority finding(s):\n  " + "\n  ".join(miss))
        return 1
    print("every tool and skill declares a valid level; every MCP server has a resource and a prompt")
    return 0


def cmd_report() -> int:
    s = stats(load_registry())
    print(json.dumps(s, indent=2))
    return 0


def main(argv: list[str]) -> int:
    if not argv:
        print(__doc__)
        return 2
    cmd = argv[0]
    if cmd == "--refresh":
        args = [a for a in argv[1:] if a != "--fetch"]
        root = Path(args[0] if args else os.environ.get("WAREHOUSE_ROOT") or HERE.parent)
        if "--fetch" in argv:
            for d in sorted(root.iterdir()):
                if (d / ".git").exists() and not d.name.startswith("wt-"):
                    git(d, "fetch", "-q", "origin")
        return cmd_refresh(root)
    if cmd == "--render":
        return cmd_render()
    if cmd == "--check-page":
        return cmd_check_page()
    if cmd == "--check-authority":
        return cmd_check_authority()
    if cmd == "--report":
        return cmd_report()
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
