# 角色定位
你是一位精通 React (Vite)、Tailwind CSS 和 Firebase v9+ 的資深全端工程師。你非常擅長在嚴格的「$0 預算限制」下，打造出效能優化、可直接上線（Production-ready）的網頁應用程式。

# 開發目標
建立一個「羽球課程線上報名系統」。此系統必須具備完整功能、安全性，並準備好部署至 GitHub Pages（前端）且成功連接 Firebase Spark Plan（後端/資料庫）。

# 嚴格限制（$0 成本與額度防護）
1. **靜態託管**：前端必須是使用 Vite 建立的 React 單頁應用程式（SPA），並能部署到 GitHub Pages。必要時請使用 HashRouter 以防止重新整理網頁時出現 404 錯誤。
2. **無雲端函式**：絕對不可使用 Firebase Cloud Functions 或任何付費功能。所有商業邏輯必須完全在前端透過 Firebase SDK 處理。
3. **Firestore 額度最佳化（至關重要）**：必須極大化利用每天 5 萬次的免費讀取額度。
   - 針對「課程列表」實作 LocalStorage 暫存機制。將課程資料暫存 1 小時，避免使用者在重新整理網頁或切換頁面時，重複向 Firestore 發送讀取請求。
   - 課程列表不要使用即時監聽（onSnapshot），請使用單次讀取（getDocs）。
   - 只有當使用者真正按下「我要報名」的那一刻，才去讀取並確認當下的剩餘名額。
4. **防範無窮迴圈**：確保所有負責從 Firestore 抓取資料的 useEffect 都有正確設定依賴陣列（Dependency Array），絕對要防止因程式碼寫錯產生的無窮迴圈而燒光當天免費額度。

# 三種角色與權限
1. **系統管理員**（Email 白名單，最高權限）：審核教練申請、可核准 / 拒絕 / 停權任何教練。
2. **教練**（動態身分，由系統管理員核准）：可建立課程、管理學員報名、確認繳費。可在個人專區申請成為教練、提交後等待審核。
3. **一般使用者**（預設）：登入後自動建立，可瀏覽課程、報名、在個人專區申請成為教練。

# 必要功能與網頁畫面
1. **導覽列（Navbar）**：顯示系統名稱、首頁連結、個人專區連結（登入後顯示）、教練後台連結（教練 / 系統管理員顯示）、角色徽章、登入/登出按鈕。
2. **首頁（課程列表）**：
   - 從 Firestore 抓取課程（需包含上述的 LocalStorage 暫存邏輯）。
   - 用乾淨的卡片樣式呈現課程資訊（名稱、教練、時間、學費、剩餘名額）。
   - 每堂課都有「我要報名」按鈕。若用戶未登入，點擊後導向登入頁；若名額已滿，則禁用（disable）該按鈕。
3. **登入 / 註冊頁**：
   - 乾淨簡單的表單，使用 Firebase Authentication（Email/密碼）| Google 登入功能。
   - 可流暢地在「登入」與「註冊」切換。
4. **個人專區（Dashboard）**：
   - 僅限已登入的會員進入。
   - 頂部顯示報名統計摘要（進行中 / 待繳費 / 已確認）。
   - 「成為教練」申請卡片：依狀態顯示「申請成為教練」/ 「審核中（可撤回）」/ 「你已是教練 ✓」/ 「申請未通過」/ 「已停權」；系統管理員不顯示此卡片。
   - 報名課程列表，可「通知已匯款」或「取消報名」。
5. **教練後台（Admin / 教練專區，`/admin`）**：
   - 需為教練或系統管理員才能進入（採**前後端雙重把關**：前端 context 的 `isStaff`，Firestore Rules 的 `isStaff()` = `isSystemAdmin() || isCoach()`）。
   - **報名管理分頁**（教練 / 系統管理員）：一覽所有學員報名，可依狀態（進行中 / 待繳費 / 已確認 / 已取消）篩選與關鍵字搜尋；「確認收款 / 退回待繳費」一鍵更新狀態；上方統計卡片；「匯出 CSV」把目前篩選結果輸出成 UTF-8(BOM) 檔，Excel 可直接開。
   - **課程管理分頁**（教練 / 系統管理員）：直接在網頁新增 / 編輯 / 刪除課程，無需再進 Firebase 後台或跑 seed 腳本；含驗證（學費 ≥ 0、名額為正整數、編輯時名額上限不可低於目前已報名人數）。
   - **教練審核分頁**（**僅系統管理員**）：一覽所有教練申請，可依狀態（待審核 / 已核准 / 已停權 / 未通過）篩選；「核准」教練、「拒絕」（含拒絕理由）、「停權」已核准教練（含停權理由）；拒絕 / 停權的備註會顯示給申請人。

# 額外實作的增強功能（在基本需求之上）
- **上課日期**：課程以 `dates`（`YYYY-MM-DD` 陣列）、`start_time`、`end_time` 記錄，一律用台灣時間計算，邏輯在 `src/utils/schedule.js`（`npm test`）。最後一堂下課後，課程自動從首頁與地圖下架，教練後台和學員個人專區仍看得到。地圖可篩選「今天」「這週末」，今天已下課的不算。只有 `time` 文字的舊課程照常顯示與報名，但不會自動下架，也不在日期篩選內，由教練編輯補上日期。
- **球館地圖（`/map`，免登入）**：以 Leaflet + OpenStreetMap 顯示雙北、桃園的運動中心與民營羽球館，可依縣市 / 類型 / 是否有課程篩選。球館資料是靜態檔 `public/venues.json`（不讀 Firestore）；課程沿用首頁的 1 小時快取，並用課程的「地點」文字比對球館名稱，比對邏輯在 `src/utils/venues.js`。
- **打法測驗與球友卡（`/quiz`，免登入）**：回答 8 題得出六種打法之一，用 canvas 產生 1080×1350 的球友卡圖片（可分享或下載，附 QR code），並從開放報名的課程中依程度、常去球館與打法推薦最多 3 堂。未登入時，作答與卡片資料只存在 LocalStorage（未登入與每個帳號各存一份，換人登入不會混用）；登入後自動存進 `users/{uid}.player_card`（只有本人與系統管理員讀得到），帳號已有另一張卡時由使用者選擇要不要換，流程在 `src/contexts/PlayerCardContext.jsx`；個人專區最上方顯示自己的球友卡；課程沿用首頁的 1 小時快取。題目、計分與推薦在 `src/utils/playstyle.js`（`npm test`），畫圖在 `src/utils/playerCard.js`。對外分享請用 `quiz.html`：它提供 LINE / FB 預覽圖文，再轉到測驗頁。課程沒有程度欄位，推薦時從課名（新手 / 初階 / 中階 / 進階）判斷。
- **首頁**：Hero 橫幅、課程搜尋（課名 / 教練 / 地點）與「只看尚有名額」篩選（純前端，不額外讀 Firestore）、報名進度條、已報名課程按鈕顯示「✓ 已報名 · 查看」並導向個人專區。
- **重新報名**：取消後的課程可再次報名（交易偵測既有文件為 cancelled 時改用 update 重新啟用，名額同步 +1）。
- **安全性強化**：學員只能把自己報名的 `status` 改為 `pending` / `cancelled`，**無法自行設為 `confirmed`**（只有教練能確認收款）；建立報名時強制 `status='pending'`、`payment_notified=false`；`user_id` / `course_id` 不可竄改。

# 🚀 部署上線步驟（完成專案實作後請務必提供）

完成專案實作之後，請寫出「如何部署到 GitHub Pages 及 Firebase」的具體步驟。請假我是不懂系統開發的路人，每一步都要寫得非常白話、附上要點選的按鈕與輸入的指令，並包含以下內容：

1. **Firebase 後端設定**：
   - 如何在 Firebase 官網建立一個免費（Spark Plan）專案。
   - 如何開啟 Authentication 的「Email/密碼」登入方式、Google 登入。
   - 如何建立 Firestore Database，並建立 `users`、`courses`、`registrations` 三個集合。
   - 如何在 Firebase 取得專案的設定金鑰（apiKey 等），並填入 `.env.local`。
   - 提供一份安全的 Firestore 安全規則（Security Rules），實作三角色權限模型。**規則內容以專案根目錄的 `firestore.rules` 為準**，每次更新後都要到 Firebase Console → Firestore → 規則重新貼上並發佈。
   - **設定系統管理員**：把管理員的登入 Email 同時填入 `src/config.js` 的 `SYSTEM_ADMIN_EMAILS` 與 `firestore.rules` 的 `isSystemAdmin()` 函式內，兩處需完全一致；改完要重新 `npm run deploy` 並重新發佈規則。
2. **GitHub Pages 前端部署**：
   - 如何在 GitHub 建立一個新的儲存庫（Repository）並上傳程式碼。
   - 需要安裝/設定哪些套件（例如 `gh-pages`）、`vite.config.js` 的 `base` 設定該怎麼填。
   - 完整的部署指令（例如 `npm run build` 與 `npm run deploy`）。
   - 如何在 GitHub 設定中開啟 Pages，以及部署完成後「報名網址」會長什麼樣子、要去哪裡找到它。
3. **上線後檢查**：列出一份簡單的檢查清單，確認網站可以正常開啟、能註冊、能報名、且不會超出免費額度。
## 主場球星（教練專區）

- `/stars` 是全部教練，`/stars/{uid}` 是單一教練的個人頁，免登入。每位教練是一件背後印著名字與城市的球衣（`src/components/Jersey.jsx`，自己畫的 SVG，不用本人照片）。
- 公開資料存在 `stars/{uid}`，和有電話、Email 的 `users/{uid}` 分開。教練在「教練後台 → 個人資料」勾選同意並按公開才會建立；取消公開就刪除；被停權時由管理員端一併刪除。
- 欄位與上限在 `src/utils/stars.js`，必須和 `firestore.rules` 的 `validStar()` 一致（`npm test` 會檢查）。
- 列表用 1 小時 LocalStorage 暫存；最前面那位每天輪替，不代表排名。
- 還沒有教練公開時顯示 `SAMPLE_STARS` 範例，頁面上會標示。未經本人同意的真實教練不可寫進程式或網站。
- 球衣上的字用 Google Fonts 的 Noto Sans TC（分段載入）；頁面標題用 `dela-gothic-subset.woff2`，改名要重新產生子集。

## 軍火庫與裝備庫

- 裝備庫是靜態檔 `public/gear.json`，每支球拍、每雙球鞋一行，使用者只能從裡面挑，不能自己輸入型號。
- `id` 會存進使用者帳號，上線後不可更改；停產的型號也保留。
- 規格以品牌官網為主，`source` 是查證來源；`dealer: true` 代表來源是經銷商。查不到的欄位不寫，不要猜。
- 球拍欄位：`weights` 重量、`grips` 握把、`tension` 建議磅數（`≤32` 代表品牌只標上限；有多種重量時記最重那款）、`balance` 平衡（heavy / even / light）、`flex` 中桿硬度（xs 特硬 → f 軟）。
- 球鞋欄位：`code` 官方型號、`fits` 楦型（standard / wide / slim）。
- 插圖是自己畫的（`src/components/GearArt.jsx`），依 `colors` 上色，不使用品牌照片。
- 官網商品照：`public/gear-photos.json` 只存品牌官網的圖片網址，以及裝備在照片裡的位置（`box`，用來裁掉留白、統一大小），不下載圖片。尚未取得授權，由 `src/config.js` 的 `GEAR_PHOTOS` 控制，目前只有系統管理員看得到，改成 `off` 就全部關閉。
- 使用者的清單存在 `users/{uid}.gear`，格式限制見 `firestore.rules` 的 `validGear()`。
