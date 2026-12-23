# 台灣工作日與日曆日計算工具 (`taiwan-workday-calculator`)

以**行政院人事行政總處「政府行政機關辦公日曆表」**與**「天然災害停止上班及上課公告」**為基準之純靜態網頁工具（零後端、零資料庫、支援 GitHub Pages 免費託管與本機開啟）。

* **線上版網址（啟用 GitHub Pages 後）**：https://mike-wengcm.github.io/taiwan-workday-calculator/
* **專案儲存庫**：https://github.com/Mike-WengCM/taiwan-workday-calculator

---

## 主要功能

1. **雙計算基準與起算方式**
   * 支援**「工作日（排除假日）」**與**「日曆日（逐日計算）」**。
   * 支援**「次日起算（不含當日）」**與**「當日起算（含當日）」**。
2. **雙查詢模式**
   * **區間查詢**：計算起訖日之間的工作日或日曆日總數（支援起訖日一鍵對調）。
   * **推算日期**：支援**往後推算**與**往前倒推** N 日；日曆日推算可勾選「末日遇假日順延／提前至最近工作日」。
3. **台灣在地化日曆與彈性規則**
   * 依行政院人事行政總處辦公日曆表自動排除國定假日與彈性放假（含 2026 年起 5/1 勞動節全國放假），並納回週末補班日；尚未公布之未來年度自動退回僅排除週末並於畫面與報表提示。
   * 支援全台 **22 縣市**颱風／天然災害停班課資料，區分「全縣市」與「局部鄉鎮市區」停班（局部停班自動提示並可一鍵套用），且「半天停班」可自選計 `0.5 日`、視同放假 (`0`) 或視同上班 (`1`)。
   * 支援**民國年／西元年**顯示切換與快速輸入（例如 `115/12/16`、`1151216`、`2026-12-16`）。
   * 支援**自訂例外假日／補班日**（儲存於瀏覽器 `localStorage`，並可匯出／匯入 JSON 分享），以及**「分享連結」**與**「檢查最新資料」**按鈕。
4. **月曆視覺化計數與雙模式 PDF 輸出**
   * 月曆格線清晰區分起算基準（虛線框）、計入日與右下角累計編號、終點／到期日、週末、國定假日、補班日與颱風假，並於每月標頭顯示當月計數統計。
   * 提供 A4 白底報表輸出，支援**「彩色 ／ 黑白」**切換、**一排 3 個月精簡排版**、選填案名標題、特殊日期異動明細與完整逐日清單開關。
   * 同時提供**「直接下載 PDF」**（逐區塊防月份腰斬組裝）與**「列印 / 另存 PDF」**。

---

## 本機開啟（Windows 免安裝 Node.js）

若本機已建置好 `dist/` 且電腦已安裝 Python，直接雙擊 **`啟動本機網頁.bat`** 即可啟動本地服務並開啟瀏覽器使用。

---

## 開發與自動化指令（需 Node.js 22+）

```bash
npm install
npm run sync-data   # 手動同步最新人事總處辦公日曆與颱風停班課 JSON
npm test            # 執行計算引擎單元測試 (Vitest)
npm run dev         # 啟動開發伺服器
npm run build       # 建置 dist/ 靜態產物
```

---

## GitHub Pages 部署與自動排程更新

1. 於 GitHub Repository **Settings → Pages** 將 **Build and deployment → Source** 設為 **GitHub Actions**。
2. 若希望排程自動提交更新後能順利執行，請確認 **Settings → Actions → General → Workflow permissions** 已勾選 **Read and write permissions**。
3. 內建工作流程說明：
   * `.github/workflows/sync-data.yml`：每日台灣時間 `06:30` 與 `21:30` 自動檢查最新人事總處日曆與颱風停班課資料（亦支援手動 `workflow_dispatch` 觸發）。每次排程檢查成功後皆會更新 `public/data/manifest.json` 的最後檢查時間（`lastSyncedAt`）並自動提交；實際資料內容異動時間另記錄於 `lastDataChangedAt`（滑鼠移至網頁上方最後檢查時間可查看）。
   * `.github/workflows/deploy.yml`：於推送至 `main`／`master`，或 `sync-data.yml` 排程同步成功完成後（透過 `workflow_run`）自動觸發，執行單元測試、建置並發布至 GitHub Pages。

---

## 開發紀錄

詳細版本變更與維護紀錄請參閱 [CHANGELOG.md](./CHANGELOG.md)。
