use base64::Engine;
use serde::Serialize;
use std::{
    collections::HashSet,
    fs,
    io::Write,
    path::{Path, PathBuf},
    sync::Mutex,
};
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::DialogExt;

#[derive(Default)]
pub struct GrantedPaths(Mutex<HashSet<PathBuf>>);
#[derive(Serialize)]
pub struct FileContent {
    content: String,
    path: String,
    name: String,
}
const MAX_DOCUMENT: u64 = 20 * 1024 * 1024;

fn atomic_write(path: &Path, content: &[u8]) -> Result<(), String> {
    let parent = path.parent().ok_or("Lokasi penyimpanan tidak valid.")?;
    let mut temporary = tempfile::Builder::new()
        .prefix(".lumen-")
        .tempfile_in(parent)
        .map_err(|e| format!("Tidak dapat membuat file sementara: {e}"))?;
    temporary
        .write_all(content)
        .map_err(|e| format!("Penulisan gagal; file sebelumnya dipertahankan: {e}"))?;
    temporary
        .as_file()
        .sync_all()
        .map_err(|e| format!("Sinkronisasi file gagal: {e}"))?;
    temporary
        .persist(path)
        .map_err(|e| format!("Penggantian file gagal; file sebelumnya dipertahankan: {e}"))?;
    Ok(())
}

#[tauri::command]
pub async fn open_document(app: AppHandle, kind: String) -> Result<Option<FileContent>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let (label, extension) = match kind.as_str() {
            "project" => ("Lumen project", "lumen"),
            "obj" => ("Wavefront OBJ", "obj"),
            _ => return Err("Jenis file tidak didukung.".into()),
        };
        let Some(file) = app
            .dialog()
            .file()
            .add_filter(label, &[extension])
            .blocking_pick_file()
        else {
            return Ok(None);
        };
        let path = file.into_path().map_err(|_| "Path lokal tidak valid.")?;
        if fs::metadata(&path)
            .map_err(|e| format!("File tidak dapat dibaca: {e}"))?
            .len()
            > MAX_DOCUMENT
        {
            return Err("Ukuran file maksimum 20 MiB.".into());
        }
        let content =
            fs::read_to_string(&path).map_err(|e| format!("File harus berupa teks UTF-8: {e}"))?;
        if kind == "project" {
            app.state::<GrantedPaths>()
                .0
                .lock()
                .map_err(|_| "Status file tidak tersedia.")?
                .insert(path.clone());
        }
        Ok(Some(FileContent {
            content,
            name: path
                .file_name()
                .unwrap_or_default()
                .to_string_lossy()
                .into_owned(),
            path: path.to_string_lossy().into_owned(),
        }))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn save_document(
    app: AppHandle,
    content: String,
    path: Option<String>,
    force_dialog: bool,
) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        if content.len() as u64 > MAX_DOCUMENT {
            return Err("Project maksimum 20 MiB.".into());
        }
        let value: serde_json::Value =
            serde_json::from_str(&content).map_err(|_| "Data project bukan JSON valid.")?;
        if value["schemaVersion"] != 1 {
            return Err("Schema project tidak didukung.".into());
        }
        let authorized = path.map(PathBuf::from).filter(|p| {
            !force_dialog
                && app
                    .state::<GrantedPaths>()
                    .0
                    .lock()
                    .is_ok_and(|set| set.contains(p))
        });
        let path = if let Some(path) = authorized {
            path
        } else {
            let Some(file) = app
                .dialog()
                .file()
                .add_filter("Lumen project", &["lumen"])
                .set_file_name("Project.lumen")
                .blocking_save_file()
            else {
                return Ok(None);
            };
            file.into_path()
                .map_err(|_| "Lokasi penyimpananan tidak valid.")?
        };
        atomic_write(&path, content.as_bytes())?;
        app.state::<GrantedPaths>()
            .0
            .lock()
            .map_err(|_| "Status file tidak tersedia.")?
            .insert(path.clone());
        Ok(Some(path.to_string_lossy().into_owned()))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn save_export(
    app: AppHandle,
    content: String,
    name: String,
    encoded: bool,
) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || {
        if content.len() > 64 * 1024 * 1024 {
            return Err("Ekspor maksimum 64 MiB.".into());
        }
        if name.contains(['/', '\\'])
            || !["png", "md", "txt", "tex"]
                .iter()
                .any(|extension| name.ends_with(&format!(".{extension}")))
        {
            return Err("Nama ekspor tidak valid.".into());
        }
        let Some(file) = app
            .dialog()
            .file()
            .set_file_name(&name)
            .blocking_save_file()
        else {
            return Ok(false);
        };
        let bytes = if encoded {
            base64::engine::general_purpose::STANDARD
                .decode(&content)
                .map_err(|_| "Data PNG tidak valid.")?
        } else {
            content.into_bytes()
        };
        let path = file.into_path().map_err(|_| "Lokasi ekspor tidak valid.")?;
        atomic_write(&path, &bytes)?;
        Ok(true)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn atomic_replacement_preserves_exact_bytes() {
        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("test.lumen");
        atomic_write(&path, b"first").unwrap();
        atomic_write(&path, b"{\"n\":\"9007199254740993\"}").unwrap();
        assert_eq!(
            fs::read_to_string(&path).unwrap(),
            "{\"n\":\"9007199254740993\"}"
        );
        assert_eq!(fs::read_dir(directory.path()).unwrap().count(), 1);
    }
    #[test]
    fn failed_write_does_not_create_target() {
        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("missing/test.lumen");
        assert!(atomic_write(&path, b"value").is_err());
        assert!(!path.exists());
    }
}
