export type VecInput = [string, string, string];
export interface Mesh {
  id: string;
  name: string;
  visible: boolean;
  vertices: VecInput[];
  faces: [number, number, number][];
  source: "builtin" | "obj";
}
export type Builtin = "triangle" | "cube" | "pyramid" | "octahedron" | "bottle";
export const builtinNames: Record<Builtin, string> = {
  triangle: "Segitiga",
  cube: "Kubus",
  pyramid: "Piramida",
  octahedron: "Oktahedron",
  bottle: "Botol produk",
};
export function builtin(kind: Builtin, id: string): Mesh {
  let vertices: (number | string)[][] = [],
    faces: [number, number, number][] = [];
  if (kind === "triangle") {
    vertices = [
      [0, 0, 0],
      [2, 0, 0],
      [0, 2, 0],
    ];
    faces = [[0, 1, 2]];
  }
  if (kind === "cube") {
    vertices = [
      [-1, -1, -1],
      [1, -1, -1],
      [1, 1, -1],
      [-1, 1, -1],
      [-1, -1, 1],
      [1, -1, 1],
      [1, 1, 1],
      [-1, 1, 1],
    ];
    faces = [
      [0, 2, 1],
      [0, 3, 2],
      [4, 5, 6],
      [4, 6, 7],
      [0, 1, 5],
      [0, 5, 4],
      [3, 7, 6],
      [3, 6, 2],
      [0, 4, 7],
      [0, 7, 3],
      [1, 2, 6],
      [1, 6, 5],
    ];
  }
  if (kind === "pyramid") {
    vertices = [
      [-1, 0, -1],
      [1, 0, -1],
      [1, 0, 1],
      [-1, 0, 1],
      [0, 2, 0],
    ];
    faces = [
      [0, 1, 2],
      [0, 2, 3],
      [0, 4, 1],
      [1, 4, 2],
      [2, 4, 3],
      [3, 4, 0],
    ];
  }
  if (kind === "octahedron") {
    vertices = [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1],
    ];
    faces = [
      [0, 2, 4],
      [4, 2, 1],
      [1, 2, 5],
      [5, 2, 0],
      [4, 3, 0],
      [1, 3, 4],
      [5, 3, 1],
      [0, 3, 5],
    ];
  }
  if (kind === "bottle") {
    const rings = [
      { y: 0, r: 1 },
      { y: 2, r: 1 },
      { y: "5/2", r: "1/2" },
      { y: 3, r: "1/2" },
    ];
    for (const ring of rings)
      for (const [x, z] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ])
        vertices.push([x < 0 ? `-${ring.r}` : ring.r, ring.y, z < 0 ? `-${ring.r}` : ring.r]);
    faces = [
      [0, 1, 2],
      [0, 2, 3],
      [12, 14, 13],
      [12, 15, 14],
    ];
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < 4; i++) {
        const a = r * 4 + i,
          b = r * 4 + ((i + 1) % 4);
        faces.push([a, a + 4, b + 4], [a, b + 4, b]);
      }
  }
  return {
    id,
    name: builtinNames[kind],
    visible: true,
    vertices: vertices.map((p) => p.map(String) as VecInput),
    faces,
    source: "builtin",
  };
}
export function meshEdges(mesh: Mesh): readonly [number, number][] {
  const result = new Map<string, [number, number]>();
  for (const [a, b, c] of mesh.faces)
    for (const [x, y] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const pair: [number, number] = x < y ? [x, y] : [y, x];
      result.set(pair.join("-"), pair);
    }
  return [...result.values()];
}
