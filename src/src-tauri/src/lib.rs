//! Cairn 데스크톱 셸.
//!
//! **여기에 계획 로직은 한 줄도 두지 않는다.** 파일 읽기·쓰기·최근 항목만 담당한다.
//! Rust 에 로직이 들어가는 순간 브라우저 모드가 반쪽이 되고 테스트가 두 벌 필요해진다.

use std::fs;
use std::path::{Path, PathBuf};

use tauri::Manager;

/// 백업 세대 수. 단일 파일 포맷의 유일한 약점이 덮어쓰기 사고라 여기만 방어한다.
const BACKUP_GENERATIONS: usize = 3;

fn io_err(what: &str, path: &Path, e: std::io::Error) -> String {
    format!("{}을(를) {}하지 못했다: {}", path.display(), what, e)
}

#[tauri::command]
fn read_text_file(path: String) -> Result<String, String> {
    let p = PathBuf::from(&path);
    fs::read_to_string(&p).map_err(|e| io_err("읽기", &p, e))
}

/// `<파일>.bak1` ~ `.bak3` 으로 밀어낸다. 가장 오래된 것은 버린다.
fn rotate_backups(target: &Path) -> Result<(), String> {
    let bak = |n: usize| -> PathBuf {
        let mut name = target.as_os_str().to_os_string();
        name.push(format!(".bak{n}"));
        PathBuf::from(name)
    };

    let oldest = bak(BACKUP_GENERATIONS);
    if oldest.exists() {
        fs::remove_file(&oldest).map_err(|e| io_err("삭제", &oldest, e))?;
    }
    for n in (1..BACKUP_GENERATIONS).rev() {
        let from = bak(n);
        if from.exists() {
            let to = bak(n + 1);
            fs::rename(&from, &to).map_err(|e| io_err("이동", &from, e))?;
        }
    }
    let first = bak(1);
    fs::copy(target, &first).map_err(|e| io_err("백업", target, e))?;
    Ok(())
}

/// 저장. 임시 파일에 쓴 뒤 교체하므로 쓰는 도중 죽어도 원본이 남는다.
#[tauri::command]
fn write_text_file(path: String, contents: String) -> Result<(), String> {
    let target = PathBuf::from(&path);
    if let Some(dir) = target.parent() {
        if !dir.as_os_str().is_empty() && !dir.exists() {
            fs::create_dir_all(dir).map_err(|e| io_err("생성", dir, e))?;
        }
    }
    if target.exists() {
        rotate_backups(&target)?;
    }

    let mut tmp_name = target.as_os_str().to_os_string();
    tmp_name.push(".tmp");
    let tmp = PathBuf::from(tmp_name);

    fs::write(&tmp, contents).map_err(|e| io_err("쓰기", &tmp, e))?;
    // Windows 의 rename 은 대상이 있으면 실패한다. 원본은 이미 .bak1 로 복사해 뒀다.
    if target.exists() {
        fs::remove_file(&target).map_err(|e| io_err("교체 전 삭제", &target, e))?;
    }
    fs::rename(&tmp, &target).map_err(|e| io_err("교체", &tmp, e))?;
    Ok(())
}

/// 내보낸 파일(PNG)을 쓴다.
///
/// 텍스트 저장과 달리 **백업을 돌리지 않는다.** 내보낸 파일은 원본이 아니라 매번 새로 뽑는
/// 산출물이고, 저장 대화상자가 이미 덮어쓰기를 묻는다. `.bak` 을 남기면 내보내기 한 번에
/// 폴더가 지저분해질 뿐이다.
#[tauri::command]
fn write_binary_file(path: String, contents: Vec<u8>) -> Result<(), String> {
    let target = PathBuf::from(&path);
    if let Some(dir) = target.parent() {
        if !dir.as_os_str().is_empty() && !dir.exists() {
            fs::create_dir_all(dir).map_err(|e| io_err("생성", dir, e))?;
        }
    }
    fs::write(&target, contents).map_err(|e| io_err("쓰기", &target, e))
}

/// 활동에 걸린 파일을 OS 기본 프로그램으로 연다.
///
/// 플러그인(`tauri-plugin-opener`)을 쓰지 않는다 — 이 한 줄 때문에 의존성을 늘릴 이유가 없다.
/// `cmd /C start` 이 아니라 `explorer.exe` 에 인자로 넘기는 이유는 경로에 `&` 같은 문자가
/// 있어도 셸이 해석하지 않기 때문이다.
///
/// **없는 경로는 열기 전에 거절한다.** 링크는 파일이 옮겨지면 깨지고, 그때 조용히
/// 아무 일도 일어나지 않으면 사용자는 앱이 고장 난 줄 안다.
#[tauri::command]
fn open_path(path: String) -> Result<(), String> {
    let p = PathBuf::from(&path);
    if !p.exists() {
        return Err(format!("{}을(를) 찾을 수 없다 — 옮겼거나 지운 것 같다", p.display()));
    }
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer.exe")
            .arg(&p)
            .spawn()
            .map_err(|e| io_err("열기", &p, e))?;
        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
        Err(format!("이 플랫폼에서는 파일 열기를 지원하지 않는다: {}", p.display()))
    }
}

fn recent_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("앱 데이터 폴더를 찾지 못했다: {e}"))?;
    Ok(dir.join("recent.json"))
}

/// 최근 항목은 JSON 문자열 그대로 주고받는다 — 목록 관리(중복 제거·개수 제한)는
/// TypeScript 쪽 순수 함수에 있고 테스트도 거기 붙는다.
#[tauri::command]
fn read_recent(app: tauri::AppHandle) -> Result<String, String> {
    let p = recent_path(&app)?;
    if !p.exists() {
        return Ok("[]".to_string());
    }
    fs::read_to_string(&p).map_err(|e| io_err("읽기", &p, e))
}

#[tauri::command]
fn write_recent(app: tauri::AppHandle, json: String) -> Result<(), String> {
    let p = recent_path(&app)?;
    if let Some(dir) = p.parent() {
        fs::create_dir_all(dir).map_err(|e| io_err("생성", dir, e))?;
    }
    fs::write(&p, json).map_err(|e| io_err("쓰기", &p, e))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            read_text_file,
            write_text_file,
            write_binary_file,
            open_path,
            read_recent,
            write_recent
        ])
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
