/**
 * Disjoint-Set (Union-Find) data structure with path compression and union by rank.
 * Used to collapse connected banana-plug terminals into equipotential electrical nets.
 */
export class UnionFind {
  constructor(elements = []) {
    this.parent = new Map();
    this.rank = new Map();
    for (const el of elements) {
      this.add(el);
    }
  }

  add(x) {
    if (!this.parent.has(x)) {
      this.parent.set(x, x);
      this.rank.set(x, 0);
    }
  }

  find(x) {
    if (!this.parent.has(x)) {
      this.add(x);
      return x;
    }
    let root = x;
    while (this.parent.get(root) !== root) {
      root = this.parent.get(root);
    }
    // Path compression
    let curr = x;
    while (curr !== root) {
      const next = this.parent.get(curr);
      this.parent.set(curr, root);
      curr = next;
    }
    return root;
  }

  union(a, b) {
    const rootA = this.find(a);
    const rootB = this.find(b);
    if (rootA === rootB) return false;

    const rankA = this.rank.get(rootA);
    const rankB = this.rank.get(rootB);

    if (rankA < rankB) {
      this.parent.set(rootA, rootB);
    } else if (rankA > rankB) {
      this.parent.set(rootB, rootA);
    } else {
      this.parent.set(rootB, rootA);
      this.rank.set(rootA, rankA + 1);
    }
    return true;
  }

  connected(a, b) {
    if (!this.parent.has(a) || !this.parent.has(b)) return false;
    return this.find(a) === this.find(b);
  }

  /**
   * Returns a map of rootNetId -> array of member terminal IDs
   */
  getNets() {
    const nets = new Map();
    for (const key of this.parent.keys()) {
      const root = this.find(key);
      if (!nets.has(root)) nets.set(root, []);
      nets.get(root).push(key);
    }
    return nets;
  }
}
