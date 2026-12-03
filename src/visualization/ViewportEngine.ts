import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { gsap } from "gsap";
import { approximate } from "../domain/arithmetic/exact";
import { compose, applyAffine } from "../domain/transformations/transforms";
import { faceData, lighting } from "../domain/lighting/lighting";
import { vsub, type Vec3 } from "../domain/linear-algebra/operations";
import { sourceVector, type Selection } from "../application/orchestration/calculate";
import type { Preferences, RenderMode } from "../application/commands/store";
import type { Project } from "../domain/project";
import type { LessonResult } from "../domain/calculation/trace";
import { meshEdges } from "../domain/geometry/meshes";
export type ViewPreset =
  | "Front"
  | "Back"
  | "Right"
  | "Left"
  | "Top"
  | "Bottom"
  | "Isometric"
  | "Reset"
  | "Frame"
  | "Learning";
interface Snapshot {
  project: Project;
  result: LessonResult;
  selection: Selection;
  selectionMode: NonNullable<Selection>["kind"];
  preferences: Preferences;
  mode: RenderMode;
  step: number;
  guided: boolean;
  symbol: string | null;
}
type Label = { element: HTMLDivElement; position: THREE.Vector3; priority: number };
const colors = {
  u: 0x55b9ce,
  v: 0xb39ce8,
  normal: 0xe8c06b,
  light: 0xe39a55,
  view: 0xc4a7e7,
  x: 0xe27979,
  y: 0x76c69a,
  z: 0x7ea8e6,
};
const gpuPoint = (v: Vec3) =>
  new THREE.Vector3(...(v.map(approximate) as [number, number, number]));
function disposeTree(group: THREE.Object3D) {
  group.traverse((object) => {
    if (
      object instanceof THREE.Mesh ||
      object instanceof THREE.Line ||
      object instanceof THREE.Points
    ) {
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((m) => m.dispose());
    }
  });
  group.clear();
}
export class ViewportEngine {
  readonly renderer: THREE.WebGLRenderer;
  get orthographic() {
    return this.camera instanceof THREE.OrthographicCamera;
  }
  toggleNavigationProjection() {
    this.returnNavigation();
    this.setProjection(!this.orthographic);
    this.viewChanged(this.orthographic, "Navigation");
  }
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera | THREE.OrthographicCamera;
  private controls: OrbitControls;
  private content = new THREE.Group();
  private guides = new THREE.Group();
  private labels: Label[] = [];
  private resizeObserver: ResizeObserver;
  private animationFrame = 0;
  private lastFrame = 0;
  private gridSpacing = 1;
  private snapshot: Snapshot | null = null;
  private meshes: THREE.Mesh[] = [];
  private raycaster = new THREE.Raycaster();
  private pointerStart = { x: 0, y: 0 };
  private learning = false;
  private navigationPose: {
    position: THREE.Vector3;
    target: THREE.Vector3;
    orthographic: boolean;
  } | null = null;
  private destroyed = false;
  private lost = false;
  private sceneRadius = 5;
  private lightingWorker: Worker | null = null;
  private lightingSource: Project | null = null;
  private lightingCache = new Map<string, Float32Array>();
  private geometryTimeline: gsap.core.Timeline | null = null;
  setPlayback(playing: boolean) {
    if (playing) this.geometryTimeline?.resume();
    else this.geometryTimeline?.pause();
  }
  private prepareLighting(project: Project) {
    if (
      this.lightingSource?.objects === project.objects &&
      this.lightingSource.transforms === project.transforms &&
      this.lightingSource.light === project.light
    )
      return;
    this.lightingWorker?.terminate();
    this.lightingWorker = null;
    this.lightingSource = project;
    this.lightingCache.clear();
    if (!project.objects.some((mesh) => mesh.visible && mesh.faces.length > 2000)) return;
    this.report("Menghitung pencahayaan eksak model. Face yang menunggu hasil ditampilkan netral.");
    const worker = new Worker(
      new URL("../infrastructure/rendering/lighting.worker.ts", import.meta.url),
      { type: "module" },
    );
    this.lightingWorker = worker;
    worker.onmessage = (
      event: MessageEvent<
        | { kind: "progress"; completed: number; total: number }
        | { kind: "result"; outputs: { id: string; values: Float32Array }[] }
        | { kind: "error"; message: string }
      >,
    ) => {
      if (this.destroyed || this.lightingWorker !== worker) return;
      const data = event.data;
      if (data.kind === "progress") {
        this.report(`Pencahayaan eksak: ${data.completed} / ${data.total} face`);
        return;
      }
      worker.terminate();
      this.lightingWorker = null;
      if (data.kind === "error") {
        this.report(`Pencahayaan belum tersedia: ${data.message}`);
        return;
      }
      this.lightingCache = new Map(data.outputs.map((output) => [output.id, output.values]));
      this.report("Pencahayaan eksak model selesai.");
      if (this.snapshot?.mode === "mathematical") this.update(this.snapshot);
    };
    worker.onerror = () => {
      worker.terminate();
      this.lightingWorker = null;
      this.report(
        "Worker pencahayaan gagal. Ganti mode render lalu coba kembali; data project dipertahankan.",
      );
    };
    worker.postMessage(project);
  }
  constructor(
    private host: HTMLDivElement,
    private labelHost: HTMLDivElement,
    private gizmo: HTMLDivElement,
    private onSelect: (value: Selection) => void,
    private report: (message: string) => void,
    private viewChanged: (orthographic: boolean, label: string) => void,
  ) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    this.renderer.setClearColor(0x181a1d, 1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.domElement.setAttribute(
      "aria-label",
      "Viewport 3D Lumen; koordinat dan hasil juga tersedia di inspector",
    );
    this.host.appendChild(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.01, 10000);
    this.camera.position.set(8, 6, 9);
    this.controls = this.makeControls();
    this.controls.target.set(0, 1, 0);
    this.controls.update();
    this.scene.add(new THREE.HemisphereLight(0xdbe6ff, 0x35312b, 2));
    const light = new THREE.DirectionalLight(0xffffff, 2.6);
    light.position.set(4, 8, 6);
    this.scene.add(light, this.content, this.guides);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    const canvas = this.renderer.domElement;
    canvas.addEventListener("pointerdown", this.pointerDown, true);
    canvas.addEventListener("pointerup", this.pointerUp);
    canvas.addEventListener("wheel", this.wheel, { passive: false });
    canvas.addEventListener("webglcontextlost", this.contextLost);
    canvas.addEventListener("webglcontextrestored", this.contextRestored);
    this.resize();
  }
  private makeControls() {
    const controls = new OrbitControls(this.camera, this.renderer.domElement);
    controls.enableZoom = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.18;
    controls.mouseButtons = { LEFT: undefined, MIDDLE: THREE.MOUSE.ROTATE, RIGHT: THREE.MOUSE.PAN };
    controls.minDistance = 0.05;
    controls.maxDistance = 5000;
    controls.addEventListener("change", this.invalidate);
    return controls;
  }
  private resize = () => {
    if (this.destroyed) return;
    const width = Math.max(1, this.host.clientWidth),
      height = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(width, height);
    if (this.camera instanceof THREE.PerspectiveCamera) this.camera.aspect = width / height;
    else {
      const half = 5;
      this.camera.left = (-half * width) / height;
      this.camera.right = (half * width) / height;
      this.camera.top = half;
      this.camera.bottom = -half;
    }
    this.camera.updateProjectionMatrix();
    this.invalidate();
  };
  private invalidate = () => {
    if (!this.animationFrame && !this.destroyed && !this.lost)
      this.animationFrame = requestAnimationFrame(this.frame);
  };
  private frame = (time: number) => {
    this.animationFrame = 0;
    if (this.destroyed || this.lost) return;
    const dt = Math.min((time - this.lastFrame) / 1000 || 1 / 60, 0.1);
    this.lastFrame = time;
    this.controls.dampingFactor = 1 - Math.exp(-dt / 0.09);
    this.controls.update(dt);
    this.updateGrid();
    this.renderer.render(this.scene, this.camera);
    this.placeLabels();
    this.updateGizmo();
  };
  private contextLost = (event: Event) => {
    event.preventDefault();
    this.lost = true;
    cancelAnimationFrame(this.animationFrame);
    this.animationFrame = 0;
    this.report(
      "Konteks GPU terputus. Menunggu pemulihan; data project tetap tersimpan di memori.",
    );
  };
  private contextRestored = () => {
    this.lost = false;
    this.report("Konteks GPU dipulihkan.");
    this.invalidate();
  };
  private wheel = (event: WheelEvent) => {
    event.preventDefault();
    this.returnNavigation();
    gsap.killTweensOf(this.camera.position);
    const delta =
        event.deltaY *
        (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? this.host.clientHeight : 1),
      factor = Math.exp(
        Math.max(-1000, Math.min(1000, delta)) * 0.0008 * (this.snapshot?.preferences.zoom ?? 1),
      );
    if (this.camera instanceof THREE.OrthographicCamera) {
      this.camera.zoom = Math.max(0.005, Math.min(1000, this.camera.zoom / factor));
      this.camera.updateProjectionMatrix();
    } else {
      const offset = this.camera.position.clone().sub(this.controls.target),
        distance = THREE.MathUtils.clamp(
          offset.length() * factor,
          this.controls.minDistance,
          this.controls.maxDistance,
        );
      this.camera.position.copy(this.controls.target).add(offset.setLength(distance));
    }
    this.controls.update();
    this.invalidate();
  };
  private pointerDown = (event: PointerEvent) => {
    this.pointerStart = { x: event.clientX, y: event.clientY };
    if (event.button !== 0 || event.altKey) {
      this.returnNavigation();
      gsap.killTweensOf(this.camera.position);
      gsap.killTweensOf(this.controls.target);
    }
    this.controls.mouseButtons.LEFT = event.altKey ? THREE.MOUSE.ROTATE : undefined;
  };
  private pointerUp = (event: PointerEvent) => {
    if (
      event.button !== 0 ||
      event.altKey ||
      Math.hypot(event.clientX - this.pointerStart.x, event.clientY - this.pointerStart.y) > 5 ||
      !this.snapshot
    )
      return;
    const rect = this.host.getBoundingClientRect(),
      pointer = new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        (-(event.clientY - rect.top) / rect.height) * 2 + 1,
      ),
      mode = this.snapshot.selectionMode;
    this.raycaster.setFromCamera(pointer, this.camera);
    if (mode === "vertex") {
      let closest: Selection = null,
        distance = 11;
      const affine = compose(this.snapshot.project.transforms),
        numeric = this.affineGPU(affine);
      for (const mesh of this.snapshot.project.objects.filter((o) => o.visible))
        for (let index = 0; index < mesh.vertices.length; index++) {
          const vertex = gpuPoint(sourceVector(mesh.vertices[index]));
          vertex.applyMatrix4(numeric);
          const projected = vertex.project(this.camera);
          if (projected.z < -1 || projected.z > 1) continue;
          const d = Math.hypot(
            ((projected.x + 1) * rect.width) / 2 - (event.clientX - rect.left),
            ((1 - projected.y) * rect.height) / 2 - (event.clientY - rect.top),
          );
          if (d < distance) {
            distance = d;
            closest = { kind: "vertex", objectId: mesh.id, index };
          }
        }
      this.onSelect(closest);
      return;
    }
    const hit = this.raycaster.intersectObjects(this.meshes, false)[0];
    if (!hit) {
      this.onSelect(null);
      return;
    }
    const objectId = hit.object.userData.objectId as string;
    if (mode === "edge") {
      const mesh = this.snapshot.project.objects.find((o) => o.id === objectId)!,
        edges = meshEdges(mesh),
        affine = compose(this.snapshot.project.transforms);
      let index = 0,
        best = Infinity;
      edges.forEach(([a, b], i) => {
        const x = gpuPoint(applyAffine(affine, sourceVector(mesh.vertices[a]))),
          y = gpuPoint(applyAffine(affine, sourceVector(mesh.vertices[b])));
        const d = new THREE.Line3(x, y)
          .closestPointToPoint(hit.point, true, new THREE.Vector3())
          .distanceTo(hit.point);
        if (d < best) {
          best = d;
          index = i;
        }
      });
      this.onSelect({ kind: mode, objectId, index });
    } else
      this.onSelect({ kind: mode, objectId, index: mode === "face" ? (hit.faceIndex ?? 0) : 0 });
  };
  private affineGPU(affine: ReturnType<typeof compose>) {
    const a = affine.a.map((r) => r.map(approximate)),
      t = affine.t.map(approximate);
    return new THREE.Matrix4().set(
      a[0][0],
      a[0][1],
      a[0][2],
      t[0],
      a[1][0],
      a[1][1],
      a[1][2],
      t[1],
      a[2][0],
      a[2][1],
      a[2][2],
      t[2],
      0,
      0,
      0,
      1,
    );
  }
  private label(id: string, text: string, position: THREE.Vector3, priority = 2) {
    if (this.labels.length >= 32) return;
    const element = document.createElement("div");
    element.className = "scene-label";
    element.textContent = text;
    element.dataset.id = id;
    this.labelHost.appendChild(element);
    this.labels.push({ element, position, priority });
  }
  private addLine(start: THREE.Vector3, end: THREE.Vector3, color: number, dashed = false) {
    const geometry = new THREE.BufferGeometry().setFromPoints([start, end]),
      material = dashed
        ? new THREE.LineDashedMaterial({ color, dashSize: 0.14, gapSize: 0.1 })
        : new THREE.LineBasicMaterial({ color });
    const line = new THREE.Line(geometry, material);
    if (dashed) line.computeLineDistances();
    this.content.add(line);
  }
  update(snapshot: Snapshot) {
    const previous = this.snapshot;
    this.geometryTimeline?.kill();
    this.geometryTimeline = null;
    this.snapshot = snapshot;
    const { project, result, preferences, selection, step, mode } = snapshot;
    if (mode === "mathematical") this.prepareLighting(project);
    else if (this.lightingWorker) {
      this.lightingWorker.terminate();
      this.lightingWorker = null;
      this.lightingSource = null;
    }
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio, { low: 1, standard: 1.5, high: 2 }[preferences.quality]),
    );
    this.controls.rotateSpeed = preferences.orbit;
    this.controls.panSpeed = preferences.pan;
    this.controls.enableDamping = preferences.smooth && !preferences.reducedMotion;
    disposeTree(this.content);
    this.meshes = [];
    this.labels = [];
    this.labelHost.replaceChildren();
    const affine = compose(project.transforms),
      gpuMatrix = this.affineGPU(affine),
      reveal = !snapshot.guided || step >= result.steps.length - 2;
    const animate =
      project.activeModule === "M02" &&
      snapshot.guided &&
      reveal &&
      previous?.project === project &&
      previous.step < result.steps.length - 2 &&
      step === previous.step + 1 &&
      !preferences.reducedMotion;
    if (animate) this.geometryTimeline = gsap.timeline({ paused: true });
    const visibleTargets = new Set(result.steps.slice(0, step + 1).flatMap((s) => s.targets));
    if (snapshot.symbol) visibleTargets.add(snapshot.symbol);
    for (const mesh of project.objects.filter((o) => o.visible)) {
      const points = mesh.vertices.map((v) => gpuPoint(sourceVector(v))),
        position: number[] = [],
        faceColors: number[] = [];
      for (let faceIndex = 0; faceIndex < mesh.faces.length; faceIndex++) {
        const face = mesh.faces[faceIndex];
        let faceColor = new THREE.Color(0x78a9f0);
        if (mode === "mathematical" && mesh.faces.length > 2000) {
          const intensity = this.lightingCache.get(mesh.id)?.[faceIndex];
          if (intensity !== undefined && intensity >= 0) faceColor.multiplyScalar(intensity);
          else faceColor.setHex(0x565c65);
        }
        if (mode === "mathematical" && mesh.faces.length <= 2000) {
          try {
            const exact = face.map((i) =>
                applyAffine(affine, sourceVector(mesh.vertices[i])),
              ) as unknown as readonly [Vec3, Vec3, Vec3],
              data = faceData(exact),
              light = sourceVector(project.light.value),
              direction = project.light.kind === "point" ? vsub(light, data.center) : light;
            faceColor.multiplyScalar(approximate(lighting(data.normal, direction).intensity));
          } catch {
            faceColor.setHex(0x565c65);
          }
        }
        for (const index of face) {
          position.push(...points[index].toArray());
          faceColors.push(faceColor.r, faceColor.g, faceColor.b);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute("color", new THREE.Float32BufferAttribute(faceColors, 3));
      geometry.computeVertexNormals();
      const material =
        mode === "mathematical"
          ? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
          : new THREE.MeshStandardMaterial({
              color: selection?.objectId === mesh.id ? 0x9ab8d8 : 0x7895b6,
              roughness: 0.85,
              metalness: 0,
              flatShading: true,
              side: THREE.DoubleSide,
              transparent: mode === "transparent",
              opacity: mode === "transparent" ? 0.28 : 1,
              wireframe: mode === "wireframe",
            });
      const object = new THREE.Mesh(geometry, material);
      object.matrixAutoUpdate = false;
      object.matrix.copy(reveal ? gpuMatrix : new THREE.Matrix4());
      object.userData.objectId = mesh.id;
      this.content.add(object);
      this.meshes.push(object);
      const animateObject = animate && mesh.vertices.length <= 2000,
        animatedOverlays: THREE.Object3D[] = [];
      if (animateObject) {
        const attribute = geometry.getAttribute("position") as THREE.BufferAttribute,
          from = Float32Array.from(attribute.array),
          target = Float32Array.from(from),
          position = new THREE.Vector3();
        for (let i = 0; i < target.length; i += 3) {
          position.fromArray(from, i).applyMatrix4(gpuMatrix);
          position.toArray(target, i);
        }
        object.matrix.identity();
        const transition = { progress: 0 };
        const operations = project.transforms.filter((item) => item.enabled),
          rotation =
            operations.length === 1 && operations[0].kind === "rotation" ? operations[0] : null;
        const axis = rotation
          ? new THREE.Vector3(
              rotation.axis === "X" ? 1 : 0,
              rotation.axis === "Y" ? 1 : 0,
              rotation.axis === "Z" ? 1 : 0,
            )
          : null;
        this.geometryTimeline!.to(
          transition,
          {
            progress: 1,
            duration: 0.6,
            ease: "power1.inOut",
            onUpdate: () => {
              for (let i = 0; i < from.length; i += 3) {
                if (rotation && axis && transition.progress < 1) {
                  position
                    .fromArray(from, i)
                    .applyAxisAngle(
                      axis,
                      THREE.MathUtils.degToRad(rotation.angle) * transition.progress,
                    );
                  attribute.setXYZ(i / 3, position.x, position.y, position.z);
                } else {
                  attribute.setXYZ(
                    i / 3,
                    from[i] + (target[i] - from[i]) * transition.progress,
                    from[i + 1] + (target[i + 1] - from[i + 1]) * transition.progress,
                    from[i + 2] + (target[i + 2] - from[i + 2]) * transition.progress,
                  );
                }
              }
              attribute.needsUpdate = true;
              geometry.computeVertexNormals();
              this.invalidate();
            },
            onComplete: () => {
              object.matrix.copy(gpuMatrix);
              attribute.copyArray(from);
              attribute.needsUpdate = true;
              geometry.computeVertexNormals();
              animatedOverlays.forEach((overlay) => (overlay.visible = true));
              this.invalidate();
            },
          },
          0,
        );
      }
      if (preferences.edges && mode !== "wireframe") {
        const edge = new THREE.LineSegments(
          new THREE.EdgesGeometry(geometry),
          new THREE.LineBasicMaterial({ color: 0xc8cdd5, transparent: true, opacity: 0.5 }),
        );
        edge.matrixAutoUpdate = false;
        edge.matrix = object.matrix;
        if (animateObject) {
          edge.visible = false;
          animatedOverlays.push(edge);
        }
        this.content.add(edge);
      }
      if (preferences.original && project.transforms.some((t) => t.enabled) && reveal) {
        const ghost = new THREE.LineSegments(
          new THREE.EdgesGeometry(geometry),
          new THREE.LineDashedMaterial({
            color: 0x929aa6,
            dashSize: 0.14,
            gapSize: 0.08,
            transparent: true,
            opacity: 0.6,
          }),
        );
        ghost.computeLineDistances();
        this.content.add(ghost);
      }
      if (preferences.vertices || snapshot.selectionMode === "vertex") {
        const pointGeometry = new THREE.BufferGeometry().setFromPoints(
          points.map((p) => p.clone().applyMatrix4(object.matrix)),
        );
        this.content.add(
          new THREE.Points(
            pointGeometry,
            new THREE.PointsMaterial({ size: 5, sizeAttenuation: false, color: 0xc8cdd5 }),
          ),
        );
      }
      if (preferences.vertexLabels && preferences.labels)
        points
          .slice(0, 20)
          .forEach((point, index) =>
            this.label(
              `${mesh.id}.P${index + 1}`,
              `${mesh.name} · P${index + 1}`,
              point.clone().applyMatrix4(reveal ? gpuMatrix : object.matrix),
              2,
            ),
          );
      if (
        selection?.objectId === mesh.id &&
        selection.kind === "face" &&
        mesh.faces[selection.index]
      ) {
        const selectedPoints = mesh.faces[selection.index].map((i) =>
          points[i].clone().applyMatrix4(object.matrix),
        );
        const selectedGeometry = new THREE.BufferGeometry().setFromPoints([
          ...selectedPoints,
          selectedPoints[0],
        ]);
        this.content.add(
          new THREE.Line(
            selectedGeometry,
            new THREE.LineBasicMaterial({ color: 0xe7ad5a, depthTest: false }),
          ),
        );
        selectedPoints.forEach((p, i) =>
          this.label(
            `mesh.P${mesh.faces[selection.index][i] + 1}`,
            `P${mesh.faces[selection.index][i] + 1}`,
            p,
            0,
          ),
        );
      }
      if (
        selection?.objectId === mesh.id &&
        selection.kind === "vertex" &&
        points[selection.index]
      ) {
        const point = points[selection.index].clone().applyMatrix4(object.matrix),
          marker = new THREE.Mesh(
            new THREE.SphereGeometry(0.07, 12, 8),
            new THREE.MeshBasicMaterial({ color: 0xe7ad5a, depthTest: false }),
          );
        marker.position.copy(point);
        this.content.add(marker);
        this.label("selected", `P${selection.index + 1} · terpilih`, point, 0);
      }
    }
    for (const point of result.visual.points) {
      if ((point.id === "result" || point.id === "projection") && !reveal) continue;
      if (point.id === "E" || point.id === "G") continue;
      const p = gpuPoint(point.value),
        marker = new THREE.Mesh(
          new THREE.SphereGeometry(0.045, 10, 8),
          new THREE.MeshBasicMaterial({ color: point.id === "result" ? 0x78a9f0 : 0xe7ad5a }),
        );
      marker.position.copy(p);
      this.content.add(marker);
      if (preferences.labels)
        this.label(point.id, point.label ?? point.id, p, point.id === snapshot.symbol ? 0 : 1);
    }
    if (result.visual.triangle) {
      const g = new THREE.BufferGeometry().setFromPoints(result.visual.triangle.map(gpuPoint));
      g.computeVertexNormals();
      this.content.add(
        new THREE.Mesh(
          g,
          new THREE.MeshBasicMaterial({
            color: 0x7498c4,
            transparent: true,
            opacity: 0.24,
            side: THREE.DoubleSide,
          }),
        ),
      );
    }
    if (preferences.vectors)
      for (const arrow of result.visual.arrows) {
        if (
          (arrow.id === "n" && !preferences.normal) ||
          (arrow.id === "unit" && !preferences.unit) ||
          (["f", "r", "uc", "b", "relative"].includes(arrow.id) && !preferences.basis) ||
          (arrow.id === "l" && !preferences.light)
        )
          continue;
        if (snapshot.guided && !visibleTargets.has(arrow.id)) continue;
        const from = gpuPoint(arrow.from),
          to = gpuPoint(arrow.to),
          direction = to.clone().sub(from),
          length = direction.length();
        if (length <= 1e-12) continue;
        const helper = new THREE.ArrowHelper(
          direction.normalize(),
          from,
          length,
          colors[arrow.role],
          Math.min(0.22, length / 4),
          Math.min(0.1, length / 7),
        );
        if (snapshot.symbol === arrow.id) helper.setColor(0xe7ad5a);
        this.content.add(helper);
        if (preferences.labels) this.label(arrow.id, arrow.label, to, 1);
      }
    if (preferences.camera && (project.activeModule === "M05" || project.activeModule === "M06")) {
      const eye = gpuPoint(result.visual.camera?.eye ?? sourceVector(project.camera.eye)),
        target = gpuPoint(result.visual.camera?.target ?? sourceVector(project.camera.target)),
        helper = new THREE.PerspectiveCamera(45, 1, 0.5, 3);
      helper.position.copy(eye);
      helper.up.copy(gpuPoint(result.visual.camera?.up ?? sourceVector(project.camera.up)));
      helper.lookAt(target);
      helper.updateMatrixWorld();
      const cameraHelper = new THREE.CameraHelper(helper);
      this.content.add(cameraHelper);
      if (preferences.labels) {
        this.label(
          "E",
          result.visual.camera ? "O · kamera proyeksi" : "E · learning camera",
          eye,
          1,
        );
        this.label("G", "G · target", target, 1);
      }
    }
    if (preferences.projection && result.visual.projection && reveal) {
      for (const ray of result.visual.rays ?? [])
        this.addLine(gpuPoint(ray.from), gpuPoint(ray.to), 0xe8c06b, true);
      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(10, 10),
        new THREE.MeshBasicMaterial({
          color: 0x8795aa,
          transparent: true,
          opacity: 0.1,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      const pose = result.visual.projectionPlane;
      if (pose) {
        // makeBasis needs a proper rotation even for the educational camera's determinant −1 convention.
        const right = gpuPoint(pose.right),
          up = gpuPoint(pose.up),
          normal = new THREE.Vector3().crossVectors(right, up);
        plane.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, normal));
        plane.position.copy(gpuPoint(pose.origin));
      }
      this.content.add(plane);
    }
    if (
      preferences.vectors &&
      preferences.components &&
      result.visual.componentPath &&
      (!snapshot.guided || step >= 2)
    ) {
      const useInput =
        project.activeModule === "M02" && (!reveal || snapshot.symbol?.startsWith("x."));
      const path = useInput
        ? (result.visual.inputComponentPath ?? result.visual.componentPath)
        : result.visual.componentPath;
      const reference =
        snapshot.symbol ?? result.steps[step]?.operands.find((operand) => operand.startsWith("x."));
      const selectedComponent = reference?.startsWith("a.")
        ? Number(reference.split(".")[useInput ? 2 : 1])
        : reference?.startsWith("x.")
          ? Number(reference.split(".")[1])
          : -1;
      for (let i = 0; i < path.length - 1; i++)
        this.addLine(
          gpuPoint(path[i]),
          gpuPoint(path[i + 1]),
          selectedComponent === i ? 0xe7ad5a : [0xe27979, 0x76c69a, 0x7ea8e6][i],
          true,
        );
    }
    this.geometryTimeline?.play();
    const bounds = new THREE.Box3().setFromObject(this.content),
      sphere = bounds.getBoundingSphere(new THREE.Sphere());
    this.sceneRadius = Number.isFinite(sphere.radius) && sphere.radius > 0 ? sphere.radius : 1;
    this.controls.minDistance = this.sceneRadius * 0.01;
    this.controls.maxDistance = this.sceneRadius * 1000;
    this.rebuildGuides();
    this.invalidate();
  }
  private rebuildGuides() {
    disposeTree(this.guides);
    const preferences = this.snapshot?.preferences;
    if (!preferences) return;
    if (preferences.grid) {
      const grid = new THREE.GridHelper(this.gridSpacing * 40, 40, 0x3b3f45, 0x292c31);
      this.guides.add(grid);
    }
    if (preferences.gridXY) {
      const grid = new THREE.GridHelper(this.gridSpacing * 40, 40, 0x3b3f45, 0x292c31);
      grid.rotation.x = Math.PI / 2;
      this.guides.add(grid);
    }
    if (preferences.gridYZ) {
      const grid = new THREE.GridHelper(this.gridSpacing * 40, 40, 0x3b3f45, 0x292c31);
      grid.rotation.z = Math.PI / 2;
      this.guides.add(grid);
    }
    if (preferences.axes) {
      const size = this.gridSpacing * 20;
      for (const [axis, color] of [
        ["X", 0xe27979],
        ["Y", 0x76c69a],
        ["Z", 0x7ea8e6],
      ] as const) {
        const end = new THREE.Vector3(
            axis === "X" ? size : 0,
            axis === "Y" ? size : 0,
            axis === "Z" ? size : 0,
          ),
          line = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), end]),
            new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.7 }),
          ),
          negative = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), end.clone().negate()]),
            new THREE.LineDashedMaterial({
              color,
              dashSize: this.gridSpacing * 0.2,
              gapSize: this.gridSpacing * 0.13,
              transparent: true,
              opacity: 0.45,
            }),
          );
        negative.computeLineDistances();
        this.guides.add(line, negative);
      }
    }
  }
  private updateGrid() {
    const distance =
        this.camera.position.distanceTo(this.controls.target) /
        (this.camera instanceof THREE.OrthographicCamera ? this.camera.zoom : 1),
      desired = distance / 12;
    if (desired / this.gridSpacing > 1.8 || desired / this.gridSpacing < 0.45) {
      const power = 10 ** Math.floor(Math.log10(Math.max(desired, 0.000001))),
        ratio = desired / power;
      this.gridSpacing = power * (ratio > 5 ? 5 : ratio > 2 ? 2 : 1);
      this.rebuildGuides();
    }
  }
  private placeLabels() {
    const rects: { x: number; y: number; width: number; height: number }[] = [],
      width = this.host.clientWidth,
      height = this.host.clientHeight;
    for (const label of [...this.labels].sort((a, b) => a.priority - b.priority)) {
      const projected = label.position.clone().project(this.camera),
        x = ((projected.x + 1) * width) / 2 + 8,
        y = ((1 - projected.y) * height) / 2 - 20,
        w = label.element.offsetWidth || 50,
        h = 22;
      let hidden =
        projected.z < -1 ||
        projected.z > 1 ||
        x < 0 ||
        x + w > width ||
        y < 0 ||
        y + h > height ||
        rects.some((r) => x < r.x + r.width && x + w > r.x && y < r.y + r.height && y + h > r.y);
      if (!hidden) {
        this.raycaster.setFromCamera(new THREE.Vector2(projected.x, projected.y), this.camera);
        const hit = this.raycaster.intersectObjects(this.meshes, false)[0];
        if (hit && hit.distance < this.camera.position.distanceTo(label.position) - 0.08)
          hidden = true;
      }
      label.element.style.display = hidden ? "none" : "block";
      label.element.style.transform = `translate(${x}px, ${y}px)`;
      if (!hidden) rects.push({ x, y, width: w, height: h });
    }
  }
  private updateGizmo() {
    const inverse = this.camera.quaternion.clone().invert();
    for (const button of this.gizmo.querySelectorAll<HTMLButtonElement>("[data-axis]")) {
      const axis = button.dataset.axis!,
        direction = new THREE.Vector3(
          axis.includes("X") ? 1 : 0,
          axis.includes("Y") ? 1 : 0,
          axis.includes("Z") ? 1 : 0,
        )
          .multiplyScalar(axis.startsWith("-") ? -1 : 1)
          .applyQuaternion(inverse);
      button.style.transform = `translate(${direction.x * 28}px, ${-direction.y * 28}px)`;
      button.style.zIndex = String(Math.round((direction.z + 1) * 10));
      button.style.opacity = direction.z < 0 ? "0.65" : "1";
    }
  }
  setProjection(orthographic: boolean) {
    if (this.camera instanceof THREE.OrthographicCamera === orthographic) return;
    const position = this.camera.position.clone(),
      target = this.controls.target.clone(),
      oldDistance = position.distanceTo(target);
    this.controls.dispose();
    this.camera = orthographic
      ? new THREE.OrthographicCamera(-5, 5, 5, -5, 0.01, 10000)
      : new THREE.PerspectiveCamera(42, 1, 0.01, 10000);
    this.camera.position.copy(position);
    if (this.camera instanceof THREE.OrthographicCamera)
      this.camera.zoom =
        10 / (2 * Math.max(0.01, oldDistance) * Math.tan(THREE.MathUtils.degToRad(21)));
    this.controls = this.makeControls();
    this.controls.target.copy(target);
    this.resize();
    this.controls.update();
    this.invalidate();
  }
  private returnNavigation() {
    if (!this.learning || !this.navigationPose) return;
    this.learning = false;
    const pose = this.navigationPose;
    this.setProjection(pose.orthographic);
    this.camera.position.copy(pose.position);
    this.controls.target.copy(pose.target);
    this.camera.up.set(0, 1, 0);
    this.controls.update();
    this.viewChanged(this.orthographic, "Navigation");
    this.report("Kembali ke navigation view. Input learning camera tetap sama.");
  }
  view(preset: ViewPreset) {
    if (!this.snapshot) return;
    if (preset === "Learning") {
      const p = this.snapshot.project,
        eye = gpuPoint(this.snapshot.result.visual.camera?.eye ?? sourceVector(p.camera.eye)),
        target = gpuPoint(
          this.snapshot.result.visual.camera?.target ?? sourceVector(p.camera.target),
        ),
        up = gpuPoint(this.snapshot.result.visual.camera?.up ?? sourceVector(p.camera.up));
      if (
        eye.distanceTo(target) === 0 ||
        new THREE.Vector3().crossVectors(target.clone().sub(eye), up).length() === 0
      ) {
        this.report("Learning camera tidak valid. Perbaiki posisi, target, atau reference up.");
        return;
      }
      if (!this.learning)
        this.navigationPose = {
          position: this.camera.position.clone(),
          target: this.controls.target.clone(),
          orthographic: this.camera instanceof THREE.OrthographicCamera,
        };
      this.learning = true;
      this.setProjection(p.projection.kind === "orthographic");
      this.camera.up.copy(up);
      this.camera.position.copy(eye);
      this.controls.target.copy(target);
      this.controls.update();
      this.invalidate();
      return;
    }
    this.returnNavigation();
    this.camera.up.set(0, 1, 0);
    if (preset === "Isometric") this.setProjection(true);
    const orientations: Partial<Record<ViewPreset, number[]>> = {
      Front: [0, 0, 1],
      Back: [0, 0, -1],
      Right: [1, 0, 0],
      Left: [-1, 0, 0],
      Top: [0, 1, 0.00001],
      Bottom: [0, -1, 0.00001],
      Isometric: [1, 1, 1],
      Reset: [1, 0.75, 1],
    };
    let target = this.controls.target.clone(),
      distance = this.camera.position.distanceTo(target);
    if (preset === "Frame" || preset === "Reset") {
      const bounds = new THREE.Box3().setFromObject(this.content);
      if (!bounds.isEmpty()) {
        target = bounds.getCenter(new THREE.Vector3());
        distance = Math.max(1, bounds.getBoundingSphere(new THREE.Sphere()).radius) * 3;
      }
      if (this.snapshot.selection?.kind === "vertex") {
        const mesh = this.snapshot.project.objects.find(
          (o) => o.id === this.snapshot!.selection!.objectId,
        );
        if (mesh) {
          target = gpuPoint(
            applyAffine(
              compose(this.snapshot.project.transforms),
              sourceVector(mesh.vertices[this.snapshot.selection.index]),
            ),
          );
          distance = 3;
        }
      }
      if (this.camera instanceof THREE.OrthographicCamera) {
        this.camera.zoom = 10 / (distance * 0.75);
        this.camera.updateProjectionMatrix();
      }
    }
    if (preset === "Frame" && this.snapshot.selection) {
      const selected = this.snapshot.selection,
        mesh = this.snapshot.project.objects.find((o) => o.id === selected.objectId);
      if (mesh) {
        const indices =
          selected.kind === "vertex"
            ? [selected.index]
            : selected.kind === "face"
              ? mesh.faces[selected.index]
              : selected.kind === "edge"
                ? meshEdges(mesh)[selected.index]
                : mesh.vertices.map((_, i) => i);
        if (indices) {
          const affine = compose(this.snapshot.project.transforms),
            bounds = new THREE.Box3().setFromPoints(
              indices.map((i) => gpuPoint(applyAffine(affine, sourceVector(mesh.vertices[i])))),
            );
          target = bounds.getCenter(new THREE.Vector3());
          distance = Math.max(0.5, bounds.getBoundingSphere(new THREE.Sphere()).radius) * 3;
          if (this.camera instanceof THREE.OrthographicCamera) {
            this.camera.zoom = 10 / (distance * 0.75);
            this.camera.updateProjectionMatrix();
          }
        }
      }
    }
    const direction = orientations[preset]
        ? new THREE.Vector3(...(orientations[preset] as [number, number, number])).normalize()
        : this.camera.position.clone().sub(this.controls.target).normalize(),
      position = target.clone().addScaledVector(direction, distance);
    gsap.killTweensOf(this.camera.position);
    gsap.killTweensOf(this.controls.target);
    const duration = this.snapshot.preferences.reducedMotion ? 0 : 0.28;
    gsap.to(this.camera.position, {
      x: position.x,
      y: position.y,
      z: position.z,
      duration,
      ease: "power2.inOut",
      onUpdate: this.invalidate,
    });
    gsap.to(this.controls.target, {
      x: target.x,
      y: target.y,
      z: target.z,
      duration,
      onUpdate: this.invalidate,
    });
    this.invalidate();
  }
  exportCanvas(includeOverlays = true, scale = 1, transparent = false): HTMLCanvasElement {
    const canvas = document.createElement("canvas"),
      width = this.host.clientWidth,
      height = this.host.clientHeight;
    canvas.width = width * scale;
    canvas.height = height * scale;
    const context = canvas.getContext("2d")!;
    const hidden: THREE.Object3D[] = [];
    if (!includeOverlays) {
      for (const child of this.content.children)
        if (!this.meshes.includes(child as THREE.Mesh)) {
          hidden.push(child);
          child.visible = false;
        }
      this.guides.visible = false;
    }
    this.renderer.setClearAlpha(transparent ? 0 : 1);
    this.renderer.setSize(width * scale, height * scale, false);
    this.renderer.render(this.scene, this.camera);
    context.drawImage(this.renderer.domElement, 0, 0, canvas.width, canvas.height);
    if (includeOverlays) {
      context.scale(scale, scale);
      context.font = "12px Inter, sans-serif";
      context.fillStyle = "#e6e8ec";
      for (const label of this.labels)
        if (label.element.style.display !== "none") {
          const p = label.position.clone().project(this.camera);
          context.fillText(
            label.element.textContent ?? "",
            ((p.x + 1) * width) / 2 + 8,
            ((1 - p.y) * height) / 2 - 6,
          );
        }
    }
    hidden.forEach((o) => (o.visible = true));
    this.guides.visible = true;
    this.renderer.setClearAlpha(1);
    this.renderer.setSize(width, height);
    this.invalidate();
    return canvas;
  }
  dispose() {
    this.geometryTimeline?.kill();
    this.lightingWorker?.terminate();
    this.destroyed = true;
    cancelAnimationFrame(this.animationFrame);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    gsap.killTweensOf(this.camera.position);
    gsap.killTweensOf(this.controls.target);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener("pointerdown", this.pointerDown, true);
    canvas.removeEventListener("pointerup", this.pointerUp);
    canvas.removeEventListener("wheel", this.wheel);
    canvas.removeEventListener("webglcontextlost", this.contextLost);
    canvas.removeEventListener("webglcontextrestored", this.contextRestored);
    disposeTree(this.content);
    disposeTree(this.guides);
    this.scene.clear();
    this.renderer.dispose();
    canvas.remove();
    this.labelHost.replaceChildren();
  }
}
