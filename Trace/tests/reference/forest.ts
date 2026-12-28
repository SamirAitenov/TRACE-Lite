import type { Transfer } from "./engine";

export function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b),
    n = sorted.length;
  return n ? (sorted[n >> 1] + sorted[(n - 1) >> 1]) / 2 : 0;
}
type Tree = {
  size: number;
  split?: { axis: number; value: number; left: Tree; right: Tree };
};
export function randomGenerator(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function isolationForest(rows: Transfer[]) {
  if (rows.length < 32) return;
  const random = randomGenerator(9517);
  const points = rows.map((x) => [
    Math.log1p(x.a),
    Math.log1p(x.age),
    Math.log1p(x.ratio),
    x.frequency,
    Math.log1p(x.partners),
    Math.sin((x.t * Math.PI) / 720),
    Math.cos((x.t * Math.PI) / 720),
  ]);
  const size = Math.min(128, points.length),
    height = Math.ceil(Math.log2(size));
  const costs = [0, 0];
  for (let i = 2; i <= size; i++) costs.push(costs[i - 1] + 2 / i);
  function grow(sample: number[][], depth: number): Tree {
    const size = sample.length;
    if (size < 2 || depth >= height) return { size };
    const axes = sample[0].map((_, i) => i);
    while (axes.length) {
      const axis = axes.splice(Math.floor(random() * axes.length), 1)[0];
      const vals = sample.map((x) => x[axis]),
        min = Math.min(...vals),
        max = Math.max(...vals);
      if (max === min) continue;
      const value = min + (max - min) * random();
      return {
        size,
        split: {
          axis,
          value,
          left: grow(
            sample.filter((x) => x[axis] <= value),
            depth + 1,
          ),
          right: grow(
            sample.filter((x) => x[axis] > value),
            depth + 1,
          ),
        },
      };
    }
    return { size };
  }
  const sample = points.slice(),
    trees = Array.from({ length: 64 }, () => {
      for (let i = 0; i < size; i++) {
        const j = i + Math.floor(random() * (points.length - i));
        [sample[i], sample[j]] = [sample[j], sample[i]];
      }
      return grow(sample.slice(0, size), 0);
    });
  points.forEach((point, i) => {
    let path = 0;
    for (let node of trees) {
      while (node.split) {
        const { axis, value, left, right } = node.split;
        node = point[axis] <= value ? left : right;
        path++;
      }
      path += costs[node.size];
    }
    rows[i].ml = Math.round(100 * 2 ** (-path / trees.length / costs[size]));
  });
}
