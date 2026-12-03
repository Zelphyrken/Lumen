import {
  Box,
  Triangle,
  Camera,
  Lightbulb,
  Eye,
  EyeOff,
  Plus,
  ChevronRight,
  PanelLeftClose,
} from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { useStore } from "../../application/commands/store";
import { modules } from "../../application/orchestration/calculate";
import { builtin, builtinNames, type Builtin } from "../../domain/geometry/meshes";
import { IconButton } from "../../ui/controls";
import s from "../../ui/Workbench.module.css";
export function Outliner({
  onCollapse,
  onImport,
}: {
  onCollapse: () => void;
  onImport: () => void;
}) {
  const project = useStore((t) => t.project),
    selection = useStore((t) => t.selection),
    commit = useStore((t) => t.commit),
    select = useStore((t) => t.select),
    module = useStore((t) => t.module);
  return (
    <aside
      className={s.sidebar}
      style={{ width: useStore((t) => t.preferences.leftWidth) }}
      aria-label="Scene dan laboratorium"
    >
      <div className={s.sidebarHeader}>
        <span>Scene</span>
        <div>
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <IconButton label="Tambah objek">
                <Plus />
              </IconButton>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content className={s.menu} sideOffset={4}>
                {(Object.keys(builtinNames) as Builtin[]).map((kind) => (
                  <DropdownMenu.Item
                    className={s.menuItem}
                    key={kind}
                    onSelect={() => {
                      const mesh = builtin(kind, crypto.randomUUID());
                      commit((p) => ({ ...p, objects: [...p.objects, mesh] }));
                      select({ kind: "object", objectId: mesh.id, index: 0 });
                    }}
                  >
                    {builtinNames[kind]}
                  </DropdownMenu.Item>
                ))}
                <DropdownMenu.Separator className={s.menuSeparator} />
                <DropdownMenu.Item className={s.menuItem} onSelect={onImport}>
                  Impor OBJ…
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
          <IconButton label="Tutup panel scene" onClick={onCollapse}>
            <PanelLeftClose />
          </IconButton>
        </div>
      </div>
      <div className={s.tree}>
        <div className={s.treeLabel}>
          <ChevronRight size={12} />
          Koleksi scene
        </div>
        {project.objects.map((mesh) => (
          <div
            key={mesh.id}
            className={`${s.treeRow} ${s.treeIndent}`}
            data-selected={selection?.objectId === mesh.id}
          >
            <button onClick={() => select({ kind: "object", objectId: mesh.id, index: 0 })}>
              {mesh.faces.length === 1 ? <Triangle /> : <Box />}
              {mesh.name}
            </button>
            <IconButton
              label={`${mesh.visible ? "Sembunyikan" : "Tampilkan"} ${mesh.name}`}
              onClick={() =>
                commit((p) => ({
                  ...p,
                  objects: p.objects.map((o) =>
                    o.id === mesh.id ? { ...o, visible: !o.visible } : o,
                  ),
                }))
              }
            >
              {mesh.visible ? <Eye /> : <EyeOff />}
            </IconButton>
          </div>
        ))}
        {!project.objects.length && (
          <p className={s.empty}>Scene kosong. Tambahkan objek melalui tombol +.</p>
        )}
        <div className={`${s.treeRow} ${s.treeIndent}`}>
          <button onClick={() => module("M05")}>
            <Camera />
            Learning Camera
          </button>
        </div>
        <div className={`${s.treeRow} ${s.treeIndent}`}>
          <button onClick={() => module("M04")}>
            <Lightbulb />
            Cahaya
          </button>
        </div>
      </div>
      <div className={s.sidebarHeader}>
        <span>Laboratorium Perhitungan</span>
      </div>
      <nav className={s.moduleNav} aria-label="Enam modul laboratorium">
        {modules.map((m, i) => (
          <button
            key={m.info.id}
            className={s.moduleButton}
            aria-pressed={project.activeModule === m.info.id}
            onClick={() => module(m.info.id)}
          >
            <span>{String(i + 1).padStart(2, "0")}</span>
            <strong>{m.info.name}</strong>
            <small>{m.info.subtitle}</small>
          </button>
        ))}
      </nav>
      <div className={s.sidebarFoot}>
        Koordinat dunia · Y-up
        <br />
        Sistem tangan kanan
      </div>
    </aside>
  );
}
