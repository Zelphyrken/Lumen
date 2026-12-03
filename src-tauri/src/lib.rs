mod files;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(files::GrantedPaths::default())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            files::open_document,
            files::save_document,
            files::save_export
        ])
        .run(tauri::generate_context!())
        .expect("Lumen gagal memulai runtime desktop");
}
