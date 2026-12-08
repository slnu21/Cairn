# 개인정보 처리방침 / Privacy Policy

- **제품 / Product:** Cairn (Windows 데스크톱 앱 · 웹판 cairn.ondolworks.com · 에이전트용 CLI)
- **시행일 / Effective date:** 2026-12-08
- **게시자 / Publisher:** `SlnU`
- **문의 / Contact:** `cairn@ondolworks.com`

---

## 한국어

**Cairn**(이하 "본 앱")은 프로젝트를 업무 템플릿에 따라 계획하는 **오프라인** 계획 도구입니다. 본 앱은 사용자의 개인정보를 **수집하거나 외부로 전송하지 않습니다.**

### 1. 수집하는 정보
본 앱은 어떠한 개인정보도 수집하지 않습니다. 계정 생성이나 로그인이 없으며, 이름·이메일·전화번호·위치 등 개인 식별 정보를 요구하지 않습니다.

### 2. 데이터 저장 (사용자 기기에만)
- 계획 내용(단계·활동·일정·결정·사유·메모·파일 링크)은 사용자가 고른 위치의 **`.cairn` 파일 하나**에 저장됩니다. 데스크톱 앱은 덮어쓰기 사고에 대비해 같은 폴더에 백업 사본(`.bak1`~`.bak3`)을 남깁니다.
- 최근 연 파일 목록(`recent.json`), 사용자가 보관한 템플릿(`templates.json`), 현황판이 마지막으로 읽은 폴더·파일 목록(`dashboard.json`)은 **사용자 기기의 데이터 폴더**(`%APPDATA%\com.slnu21.cairn\`)에만 저장됩니다.
- **Microsoft Store 설치판**은 Windows가 위 폴더를 앱 전용 자리(`%LOCALAPPDATA%\Packages\<앱 패키지>\LocalCache\Roaming\com.slnu21.cairn\`)로 옮겨 저장하며, 앱을 제거하면 함께 삭제됩니다.
- 위 데이터는 사용자 기기를 벗어나지 않으며, 사용자가 직접 지울 수 있습니다.

### 3. 파일 접근
- 본 앱은 사용자가 열거나 저장하겠다고 고른 파일, 현황판에서 고른 폴더 안의 `.cairn` 파일만 읽고 씁니다.
- 열어 둔 파일이 다른 프로그램에서 바뀌었는지 알기 위해, 창으로 돌아올 때와 저장하기 직전에 **그 파일만** 다시 읽어 견줍니다. 폴더를 감시하지 않습니다.
- 활동에 걸어 둔 파일 링크는 사용자가 누를 때만 Windows 기본 프로그램으로 엽니다. 본 앱이 그 파일의 내용을 읽지는 않습니다.

### 4. 감시하지 않습니다
본 앱은 키보드·마우스 입력, 활동 중인 창, 다른 프로그램을 감시하지 않습니다.

### 5. 네트워크 통신
- 데스크톱 앱은 **외부 서버와 통신하지 않습니다.** 업데이트 확인·오류 보고·사용 통계 기능이 없으며, 콘텐츠 보안 정책(CSP)으로 원격 리소스의 로드·전송을 차단합니다.
- Microsoft Store로 설치·업데이트하는 경우 그 과정은 Microsoft가 처리하며, 본 방침의 적용 범위 밖입니다.

### 6. 에이전트 도구 (CLI)
- 함께 제공하는 CLI(`cairn`)와 에이전트 가이드는 사용자의 PC에서만 동작하며, 명령에 적힌 `.cairn` 파일만 읽고 씁니다. 네트워크를 쓰지 않습니다.
- 사용자가 AI 코딩 에이전트(예: Claude Code)에게 CLI를 쓰게 하면, 에이전트가 읽은 계획 내용을 자기 서비스로 보내는지는 **그 에이전트와 서비스 제공자의 정책**을 따르며, 본 방침의 적용 범위 밖입니다.

### 7. 웹판 (cairn.ondolworks.com)
- 웹판은 브라우저 안에서 동작합니다. 계획 내용은 **서버로 보내지 않으며**, 파일은 브라우저를 통해 사용자 기기에 저장됩니다. 최근 파일 목록·보관한 템플릿은 그 브라우저의 저장소(localStorage)에만 남습니다.
- 방문 수만 **쿠키를 쓰지 않는** Cloudflare Web Analytics로 셉니다. 사이트 운영(호스팅·방문 통계)에 관한 처리는 Ondol Works 개인정보 처리방침(https://ondolworks.com/ko/privacy/)을 따릅니다.

### 8. 제3자 구성요소
- 데스크톱 앱은 화면 표시를 위해 Windows의 **Microsoft Edge WebView2 런타임**을 사용합니다. WebView2 자체의 데이터 처리는 Microsoft의 정책을 따릅니다. 본 앱은 WebView2를 통해 사용자 데이터를 외부로 전송하지 않습니다.
- 글꼴은 Windows에 설치된 것을 쓰며 인터넷에서 내려받지 않습니다.
- 데스크톱 앱에는 **분석(analytics)·광고·추적 SDK가 없습니다.**
- 포함된 오픈소스 구성요소의 라이선스 고지는 배포본에 동봉된 THIRD-PARTY-NOTICES를 따릅니다.

### 9. 아동의 개인정보
본 앱은 개인정보를 수집하지 않으므로, 아동을 포함한 어떤 사용자로부터도 개인정보를 수집하지 않습니다.

### 10. 방침의 변경
외부와 통신하거나 위에 적지 않은 파일에 쓰는 기능을 도입할 경우, 본 방침을 사전에 갱신하고 릴리스 노트 또는 스토어 페이지에서 고지합니다.

### 11. 문의
개인정보 관련 문의는 `cairn@ondolworks.com` 로 연락 주시기 바랍니다.

---

## English

**Cairn** (the "App") is an **offline** planning tool that plans projects from work templates. The App does **not collect or transmit** any personal information.

### 1. Information We Collect
The App collects no personal information. There is no account or sign-in, and it never asks for your name, email, phone number, location or any other identifying information.

### 2. Data Storage (On Your Device Only)
- Your plan (phases, activities, schedule, decisions, reasons, notes, file links) is saved in **a single `.cairn` file** at the location you choose. The desktop App keeps backup copies (`.bak1`–`.bak3`) in the same folder to guard against accidental overwrites.
- The recent-files list (`recent.json`), your saved templates (`templates.json`) and the folder or files the dashboard last read (`dashboard.json`) are stored only in the **app data folder on your device** (`%APPDATA%\com.slnu21.cairn\`).
- In the **Microsoft Store version**, Windows redirects that folder to an app-private location (`%LOCALAPPDATA%\Packages\<app package>\LocalCache\Roaming\com.slnu21.cairn\`), which is removed when you uninstall the App.
- This data never leaves your device, and you can delete it yourself.

### 3. File Access
- The App reads and writes only the files you choose to open or save, and the `.cairn` files inside a folder you pick for the dashboard.
- To notice when another program has changed the open file, the App re-reads **that file only** when you return to the window and just before saving. It does not watch folders.
- File links attached to activities are opened with the Windows default program only when you click them. The App does not read the linked files' contents.

### 4. No Monitoring
The App does not monitor keyboard or mouse input, the active window, or other programs.

### 5. Network Communication
- The desktop App **does not communicate with any external server.** It has no update check, crash reporting or usage statistics, and its Content Security Policy blocks loading or sending remote resources.
- Installation and updates through the Microsoft Store are handled by Microsoft and are outside the scope of this policy.

### 6. Agent Tools (CLI)
- The bundled CLI (`cairn`) and agent guide run only on your PC and read or write only the `.cairn` files named in a command. They do not use the network.
- If you let an AI coding agent (e.g. Claude Code) use the CLI, whether that agent sends the plan contents it reads to its own service is governed by **that agent's and its provider's policies**, outside the scope of this policy.

### 7. Web Edition (cairn.ondolworks.com)
- The web edition runs in your browser. Your plan is **never sent to a server**; files are saved to your device through the browser. The recent-files list and saved templates stay only in that browser's storage (localStorage).
- Only visit counts are measured, with **cookieless** Cloudflare Web Analytics. Site operation (hosting and visit statistics) is covered by the Ondol Works privacy policy (https://ondolworks.com/en/privacy/).

### 8. Third-Party Components
- The desktop App uses the **Microsoft Edge WebView2 Runtime** on Windows to draw its interface. WebView2's own data handling follows Microsoft's policies. The App does not send your data anywhere through WebView2.
- Fonts are those installed in Windows; nothing is downloaded from the internet.
- The desktop App contains **no analytics, advertising or tracking SDKs.**
- Licenses of bundled open-source components are listed in THIRD-PARTY-NOTICES included with the distribution.

### 9. Children's Privacy
Because the App collects no personal information, it collects none from anyone, including children.

### 10. Changes to This Policy
If we add any feature that communicates externally or writes to files not described above, we will update this policy in advance and announce it in the release notes or on the Store page.

### 11. Contact
For privacy questions, contact `cairn@ondolworks.com`.
