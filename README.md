# 哥哥的代購帳本

私人單人帳本，React、TypeScript、Vite、Firebase Email/Password、Cloud Firestore、IndexedDB。新台幣整數，交易只需選擇日期，預設為台北當日。明細及 CSV 僅顯示日期，完整備份保留時間供同日排序。免訂閱、無廣告。正式站必須登入指定帳號。雲端設定和部署須由帳號持有人完成。

## 在這台 Mac 試用

雙擊「啟動帳本.command」，保持終端機開啟。或在專案目錄執行以下指令，開啟終端機顯示的 127.0.0.1 網址。按 Control+C 可停止。

```sh
node node_modules/vite/bin/vite.js --host 127.0.0.1 --open
```

沒有雲端設定時，僅開發模式的 localhost 或 127.0.0.1 可登入免密碼測試帳號。不要記真帳。設定 → 匯入 JSON → 選 tests/sample.json。首頁應顯示 2,350 元，統計選 2026 年 12 月。測試帳與正式帳分開，不會自動搬移。正式建置缺少設定會封鎖登入。

在新電腦安裝 Node.js 24（含 npm）後執行以下指令。本機若 npm 不在 PATH，且仍有 .tools，可將 npm 換成 node .tools/package/bin/npm-cli.js。

```sh
npm ci
npm test
npm run dev
npm run build
npm run preview
```

預覽與開發伺服器分開啟動。正式版才會快取離線介面。iPhone 需使用部署後的 HTTPS 網址。

## Firebase 一次設定

1. 在 [Firebase 控制台](https://console.firebase.google.com/) 建立專案，維持 Spark，略過 Analytics、Storage、Functions 和付款設定。若要求綁卡，停止該步。
2. 到 Authentication → Sign-in method 啟用電子郵件／密碼。Users → 新增使用者，填自己的電子郵件與唯一強密碼，複製該筆 User UID。不要把密碼傳給他人或寫入程式。沒有開放註冊頁。忘記密碼可從控制台使用者選單發送重設信。
3. Firestore Database → 建立資料庫 → Standard、預設資料庫 (default)、選適合所在地的位置、正式模式。到 Rules 將本專案 firestore.rules 全文貼上，只在控制台把 REPLACE_WITH_OWNER_UID 換成上述 UID，保留雙引號，按發布。規則同時檢查登入 UID 和資料路徑，只允許這位本人。不要啟用測試模式。交易以 deleted 標記刪除，禁止直接刪除文件。
4. 專案設定 → 一般 → 新增網頁應用程式，略過 Hosting。複製 Web SDK 設定的 apiKey、authDomain、projectId、appId，加上自訂 ownerUid。請用有效的單行 JSON，鍵與值都用雙引號。下面的值皆需替換。
5. 在專案根目錄新增 .env.local，填入下列一行並重啟開發伺服器。Authentication → Settings → Authorized domains 加入實際使用的主機名，例如 alice.github.io，開發時視需要加入 localhost 或 127.0.0.1。登入後先測試一筆，等到「已同步」再用另一裝置核對。
6. Web 設定與 UID 會出現在下載的網頁程式內。真正的授權由伺服器規則執行。禁止填入服務帳戶、私鑰、密碼或存取權杖。不要提交備份、個人收據或 .env.local。

```dotenv
VITE_FIREBASE_CONFIG={"apiKey":"WEB_API_KEY","authDomain":"PROJECT.firebaseapp.com","projectId":"PROJECT","appId":"WEB_APP_ID","ownerUid":"USER_UID"}
```

## GitHub Pages 免費部署

GitHub Free 使用公開 Repository 部署 Pages。網站外殼與程式碼公開，交易與圖片不隨網站部署。如果不願公開程式，請保留本機版本。請使用可信任且沒有其他不受信任網站共用的網域，同一 github.io 主機下不同路徑可共用瀏覽器儲存空間。

1. 確認可以公開原始碼後，在 GitHub 建立空白公開 repository，名稱 brother-ledger。檢查 git status 和 git ls-files，確認沒有私人資料。在本機專案執行以下指令，替換 USERNAME。
2. 進入 Settings → Pages → Source 選 GitHub Actions。Settings → Secrets and variables → Actions → Variables 新增 VITE_FIREBASE_CONFIG，值只貼等號後面的 JSON。確認已設定 Firebase 規則與授權網域。
3. Actions → Deploy ledger → Run workflow → main。工作流程會執行 npm ci、測試、建置，只發布 dist。完成後從部署頁開啟 https://USERNAME.github.io/brother-ledger/ 。後續修改要重新推送並手動執行流程。規則需另到 Firebase 發布。
4. 登出確認看不到交易，並在第二裝置用相同帳號核對。更新後關閉所有舊分頁及主畫面 App 再重開，以便啟用新快取。

```sh
git remote add origin https://github.com/USERNAME/brother-ledger.git
git push -u origin main
```

## iPhone 安裝與三個捷徑

1. 在 Safari 開啟正式網址，點分享（部分版本在更多選單內），選「加入主畫面」。如果沒有，往下找「編輯動作」。若出現「作為網頁 App 打開」請啟用，按加入。
2. 從主畫面圖示開啟，連網登入一次，等待已同步。Safari、其他瀏覽器和主畫面版可能各自保存登入及圖片，請在常用入口記帳。
3. 在帳本「設定」點「複製捷徑網址 · 哥哥給錢」。打開 Apple「捷徑」App，按右上角 ＋，加入動作「URL」，貼上剛複製的完整網址。再加入「打開 URL」，輸入選前一步的 URL 變數。
4. 點捷徑名稱重新命名為「哥哥給錢」，在捷徑選單或詳細資訊中選「加入主畫面」，選圖示後加入。執行時允許開啟網站。如有需要先登入，再輸入金額與選填備註，按儲存，首頁即顯示新餘額。
5. 回到帳本設定複製「幫哥哥買東西」網址，重複第 3、4 步，改名為「幫哥哥買東西」。執行後填商品名稱、金額與選填備註，按儲存。
6. 同樣複製「查餘額」網址，建立「查看剩餘金額」。執行後直接看首頁，欠款呈紅色。三個網址分別以 ?quick=income、?quick=buy、?quick=balance 結尾。請保留專案路徑及斜線。
7. 捷徑通常開啟預設瀏覽器，可能需要另登入一次。使用同一 Firebase 帳號即可共用已同步交易。網址不帶帳密、金額或備註。沒有背景寫入 API，開啟連結不會自動存帳。背景寫入需要安全的短效授權與撤銷機制，本版不使用長效憑證。

## 日常操作與資料安全

- 設定 → 期初餘額，輸入金額，可切換正負或歸零。期初永遠排在所有交易之前。首頁累計收到與代購是原始總額，本月收入含退款、支出含退現。交易依台北日期時間、建立時間、編號依序結算。明細排序只改顯示順序。輸入未來時間的交易也會立即入帳。
- 點交易編輯或刪除，確認後約 8 秒可復原。商品退款可選原代購。每筆代購可含多個商品與一張圖片。iPhone 在圖片欄可選拍照、相簿或檔案。圖片壓縮成最長邊 1500 像素 JPEG，點圖放大，移除後要儲存。
- 圖片儲存在此瀏覽器的 IndexedDB，雲端只同步附件識別碼。另一台裝置可匯入相同 JSON 補回圖片。清除網站資料、移除 App 或瀏覽器回收容量可能造成資料遺失。請在有附件的裝置定期備份。刪除交易保留刪除標記及內容供同步，備份也會包含這些資料。
- 統計可選月份、任意起迄日期或全部，帳單自動更新。CSV 含 UTF-8 BOM，匯出所選期間；完整備份請從設定匯出 JSON。匯入會檢查版本、欄位、日期、金額及附件格式，合併新編號，已存在或已刪除的編號略過。相同內容但不同編號視為不同交易。僅匯入可信任的備份。還原到空帳後比對總額、筆數與附件。JSON、CSV 均未加密。
- 分享前檢查商品與金額。LINE 按鈕會把帳單文字交給 LINE，長帳單建議用系統分享或複製貼上。
- 本機先寫入 IndexedDB，連線時以 Firestore transaction 比對版本。兩端修改同筆會顯示版本選擇，請逐筆確認。離線可用先前登入的工作階段。重新連線時請保持 App 在前景等到「已同步」。若同步失敗，先匯出 JSON，檢查連線、UID、規則及額度。不要清除網站資料。登出會關閉介面，本機快取仍保留，只在私人且有螢幕鎖的裝置使用。

## 免費額度與限制

[Firestore 免費額度](https://firebase.google.com/docs/firestore/quotas) 為每專案一個免費資料庫，儲存 1 GiB，每日讀取 50,000、寫入 20,000、刪除 20,000，每月對外傳輸 10 GiB。首次同步讀取全部紀錄，大量重連及多裝置會增加讀取量。Spark 超額可能停止服務，請查 Usage，不要自動升級。

[Firebase Storage 方案變更](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024) 要求 Blaze。Firestore 另存圖片會消耗文件容量及傳輸額度，公開圖床不適合私人收據，因此採用本機附件。未使用 Cloud Storage、付費備份、簡訊、Cloud Functions 或信用卡。[GitHub Pages 方案](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) 與 [Actions 部署](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) 依官方當前限制。

## 驗證

- npm test 執行結算、退款、退現、修改刪除、期初、區間帳單、BOM 與備份測試。
- 不設定 Firebase，開發伺服器使用 127.0.0.1:5173，另開終端機跑 node tests/ui.mjs。需要安裝 Google Chrome。測試使用獨立瀏覽器，包含手機寬度、捷徑、連按儲存、圖片、重開、對帳、匯入匯出、復原與登出。
- npm run build 後執行 node tests/offline.mjs。測試會開本機 4218 埠，模擬正式網站斷網重開和未登入保護。
- 有 Firebase CLI 與相容 JDK 的環境可在專案根目錄執行下列模擬器測試。只用 demo 專案，測試匿名身分僅在模擬器建立。驗證未登入、本人及另一帳號存取權限。
- 上線驗收需在 iPhone Safari、Chrome、主畫面版與 Mac Safari、Chrome 測試。先連網登入 A、B，A 新增 500 元確認 B 收到。A 開飛航模式後買 600 元，應欠 100 元，重開後確認仍在。恢復連線確認 B 更新。再讓 A 離線修改同筆，B 連線改成不同金額，A 恢復連線應出現衝突選擇，確認兩端一致。最後測試相機、相簿、三個捷徑、系統分享、跨裝置匯入圖片與登出。

```sh
firebase emulators:exec --project demo-brother --only auth,firestore "node tests/rules.mjs"
```

## 每月固定花費

設定 → 每月固定花費 → 新增，可設定項目名稱、每月金額、入帳日與起始月份。也可以從正式站的 ?quick=monthly 開啟。啟用後依台北時間在到期日記一筆代購支出。遇到較短月份取月底。只記帳，不會付款。

帳本開啟並連線、同步完成後會檢查缺少的月份，關閉期間由下次開啟補登。回溯起始月份會補登過去的支出，請先確認沒有手動記帳。每個設定各自計算，多次新增同名設定會分開入帳。修改或移除設定不會改動已入帳明細。暫停後恢復會預設從本月或原訂未來月份起算。已手動刪除的月份不會再補回。

沿用原有 Firestore 規則。為相容舊版，設定以帶有 monthly 欄位的隱藏紀錄儲存，deleted 為 true，因此不會計入交易餘額。實際交易以設定編號與月份組合成唯一文件編號。Firestore 交易會再次確認設定版本與該月紀錄不存在才寫入。JSON 備份包含設定及每月明細，請使用新版匯入。執行 node tests/monthly-ui.mjs 可在隔離的 Chrome 測試帳號檢查操作。

### 結束與暫停

「入帳結束日」選填，包含當天。到期後保留設定及過去的交易。選「暫停至指定日期」會暫停至當天結束，之後從下一個排定的入帳日恢復，不補登暫停期間。也可以選「暫停，手動恢復」。請各裝置更新至 1.3.0 後再編輯或還原這些設定。舊版會把設有日期限制的排程視為停用。

新增代購時，每件商品都能點選常買名稱，再自行輸入金額。常買列預設有飲料，也會依一般代購紀錄中出現至少兩次的品名調整。固定費用與刪除的交易不計入常買。

### 已結束的固定花費
點入已結束項目可核對有效期間內缺少的月份。一次性補登會跨過暫停限制，包含先前刪除的月份，略過已有紀錄或當月同名同金額的代購。請先核對顯示的日期與總額。補登不會重新啟用排程。
