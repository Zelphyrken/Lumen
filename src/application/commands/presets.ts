import type { Project, ModuleId } from "../../domain/project";
export function applyPreset(project: Project, module: ModuleId, variant = "primary"): Project {
  const next = { ...project };
  if (module === "M01") {
    next.points = [
      ["1", "1", "0"],
      ["4", "5", "0"],
      ["0", "2", "0"],
    ];
    next.vectorOperation = "displacement";
  }
  if (module === "M02") {
    next.points = [
      ["0", "0", "0"],
      ["1", "2", "3"],
      ["0", "2", "0"],
    ];
    next.transforms = [
      {
        id: "classroom-matrix",
        label: "Matriks kelas",
        enabled: true,
        kind: "matrix",
        cells: [
          ["2", "1", "0"],
          ["0", "3", "0"],
          ["0", "0", "1"],
        ],
      },
    ];
  }
  if (module === "M03" || module === "M04") {
    next.points =
      variant === "degenerate"
        ? [
            ["0", "0", "0"],
            ["1", "0", "0"],
            ["2", "0", "0"],
          ]
        : [
            ["0", "0", "0"],
            ["2", "0", "0"],
            ["0", "2", "0"],
          ];
    if (module === "M04")
      next.light = {
        kind: "directional",
        value:
          variant === "fraction"
            ? ["3", "0", "4"]
            : variant === "negative"
              ? ["0", "0", "-1"]
              : ["0", "0", "1"],
      };
  }
  if (module === "M05") {
    next.camera = { eye: ["0", "0", "5"], target: ["0", "0", "0"], up: ["0", "1", "0"] };
    next.points = [
      ["0", "0", "0"],
      ["2", "1", "0"],
      ["0", "2", "0"],
    ];
  }
  if (module === "M06") {
    next.points = [
      ["0", "0", "0"],
      variant === "perspective"
        ? ["2", "4", "4"]
        : variant === "nonlinear"
          ? ["2", "4", "2"]
          : ["2", "3", "4"],
      ["0", "2", "0"],
    ];
    next.projection = {
      ...project.projection,
      kind: variant === "primary" ? "orthographic" : "perspective",
      distance: variant === "nonlinear" ? "1" : "2",
      space: "world",
      plane: "XY",
    };
  }
  return next;
}
