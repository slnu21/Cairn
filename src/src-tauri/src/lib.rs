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

/// 폴더 안에서 확장자가 맞는 **파일**만 이름순으로 나열한다(현황판). 하위 폴더는 들어가지 않는다 —
/// "이 폴더의 프로젝트들"이지 색인이 아니다. `.cairn.bak1` 은 확장자가 `bak1` 이라 알아서 빠진다.
///
/// 내용은 열어 보지 않는다. 무엇이 프로젝트 파일인지는 TypeScript 쪽 `parseDoc` 이 판정하고,
/// 못 여는 파일은 현황판이 한 줄로 말한다 — 여기서 걸러 버리면 그 사실이 조용히 사라진다.
#[tauri::command]
fn list_files(dir: String, extension: String) -> Result<Vec<String>, String> {
    let d = PathBuf::from(&dir);
    if !d.is_dir() {
        return Err(format!("{}은(는) 폴더가 아니다", d.display()));
    }
    let wanted = extension.trim_start_matches('.').to_lowercase();
    let mut out: Vec<(String, String)> = Vec::new();
    for entry in fs::read_dir(&d).map_err(|e| io_err("읽기", &d, e))? {
        let entry = entry.map_err(|e| io_err("읽기", &d, e))?;
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let ext = path
            .extension()
            .and_then(|e| e.to_str())
            .map(|e| e.to_lowercase())
            .unwrap_or_default();
        if ext != wanted {
            continue;
        }
        let name = entry.file_name().to_string_lossy().to_lowercase();
        out.push((name, path.to_string_lossy().into_owned()));
    }
    // 이름순 — 탐색기와 같은 순서여야 "왜 이 순서지"가 없다. 정렬은 화면이 다시 한다
    out.sort();
    Ok(out.into_iter().map(|(_, p)| p).collect())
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

/// 앱 데이터 폴더의 파일 하나. 이름은 `recent.json`·`templates.json` 처럼 **파일명만** 받는다 —
/// 경로 구분자나 `..` 가 섞이면 폴더 밖으로 나가므로 거절한다.
fn app_data_path(app: &tauri::AppHandle, name: &str) -> Result<PathBuf, String> {
    let ok = !name.is_empty()
        && name.len() <= 64
        && name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-' || c == '_')
        && !name.starts_with('.');
    if !ok {
        return Err(format!("앱 데이터 파일 이름이 잘못됐다: {name}"));
    }
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("앱 데이터 폴더를 찾지 못했다: {e}"))?;
    Ok(dir.join(name))
}

/// 앱 데이터는 JSON 문자열 그대로 주고받는다 — 목록 관리(중복 제거·개수 제한·검증)는
/// TypeScript 쪽 순수 함수에 있고 테스트도 거기 붙는다. 없는 파일은 `None`.
#[tauri::command]
fn read_app_data(app: tauri::AppHandle, name: String) -> Result<Option<String>, String> {
    let p = app_data_path(&app, &name)?;
    if !p.exists() {
        return Ok(None);
    }
    fs::read_to_string(&p).map(Some).map_err(|e| io_err("읽기", &p, e))
}

#[tauri::command]
fn write_app_data(app: tauri::AppHandle, name: String, contents: String) -> Result<(), String> {
    let p = app_data_path(&app, &name)?;
    if let Some(dir) = p.parent() {
        fs::create_dir_all(dir).map_err(|e| io_err("생성", dir, e))?;
    }
    fs::write(&p, contents).map_err(|e| io_err("쓰기", &p, e))
}

/// 실행 인자(실행 파일 자신은 뺀다). 탐색기에서 `.cairn` 을 더블클릭하면 경로가 여기로 온다.
/// **고르지 않고 그대로 넘긴다** — 어느 인자를 열지는 TypeScript 의 `io/lifecycle.pickLaunchFile` 이 정하고
/// 테스트도 거기 붙는다.
#[tauri::command]
fn launch_args() -> Vec<String> {
    std::env::args().skip(1).collect()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            read_text_file,
            list_files,
            write_text_file,
            write_binary_file,
            open_path,
            read_app_data,
            write_app_data,
            launch_args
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
