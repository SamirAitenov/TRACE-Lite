import { UndirectedGraph } from "graphology";
import louvain from "graphology-communities-louvain";
import { randomGenerator } from "./forest.ts";
import type { Transfer } from "./engine.ts";
export function communities(rows: Transfer[]) {
  const graph = new UndirectedGraph();
  for (const { s, r } of rows) {
    if (!graph.hasNode(s)) graph.addNode(s);
    if (!graph.hasNode(r)) graph.addNode(r);
    if (!graph.hasEdge(s, r)) graph.addEdge(s, r, { weight: 1 });
    else graph.updateEdgeAttribute(s, r, "weight", (n) => n + 1);
  }
  const { communities: membership, count } = louvain.detailed(graph, {
    rng: randomGenerator(525),
  });
  const groups = Array.from({ length: count }, () => ({
    members: [] as string[],
    rows: [] as Transfer[],
  }));
  const degree = new Map<string, number>();
  graph.forEachNode((id) => groups[membership[id]].members.push(id));
  for (const x of rows)
    if (membership[x.s] === membership[x.r]) {
      groups[membership[x.s]].rows.push(x);
      for (const id of [x.s, x.r]) degree.set(id, (degree.get(id) || 0) + 1);
    }
  for (const g of groups)
    g.members.sort((a, b) => (degree.get(b) || 0) - (degree.get(a) || 0));
  return groups.sort((a, b) => b.rows.length - a.rows.length);
}
