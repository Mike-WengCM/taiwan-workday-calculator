# 開發紀錄 (Changelog)

本文件記錄「台灣工作日與日曆日計算工具 (`taiwan-workday-calculator`)」的主要功能演進與維護紀錄。

---

## 2026-12-23

### 變更內容
* **排程每次檢查皆更新最後檢查時間**：
  * 修改 `scripts/sync-all.ts` 與 `src/types/calendar.ts`：只要排程成功連上遠端資料來源完成檢查，一律更新 `public/data/manifest.json` 的 `lastSyncedAt`（最後檢查時間），避免長時間無新公告時讓使用者誤以為排程未運作。
  * 新增選填欄位 `lastDataChangedAt`，保留最近一次實際假日或颱風資料內容異動的時間。
* **介面與報表文字調整**：
  * 將網頁標題列（`src/App.tsx`）與匯出報表頁尾（`src/components/ReportTemplate.tsx`）原「同步時間」／「資料最後同步時間」調整為「最後檢查」／「資料最後檢查時間」。
  * 網頁標題列的「最後檢查」加上虛線底線、`cursor-help` 游標提示與即時懸停提示框（tooltip），並支援在缺乏 `lastDataChangedAt` 時退回顯示 `lastSyncedAt`。
* **修正排程更新後的自動部署觸發**：
  * 修改 `.github/workflows/deploy.yml`：新增 `workflow_run` 觸發條件，於 `Sync DGPA Holiday & Typhoon Data` 排程成功完成後自動拉取預設分支最新提交、執行單元測試並重新發布至 GitHub Pages（解決原本 `GITHUB_TOKEN` 與 `[skip ci]` 提交不會觸發部署工作流程的問題）。
* **文件更新**：
  * 更新 `README.md` 的自動排程與部署說明，並建立本開發紀錄 `CHANGELOG.md`。

---

## 2026-12-17

### 修正內容（`cf1b6be`）
* 修正深色模式下列印或另存 PDF 時，頁面底部殘留深色背景的樣式問題（`src/App.tsx`、`src/components/CustomOverrideModal.tsx`、`src/index.css`）。

---

## 2026-12-16

### 初始發布（`4b47ded`）
* 完成台灣工作日與日曆日計算工具（純靜態前端專案，零後端、零資料庫）：
  * 支援「工作日／日曆日」雙基準、「次日起算／當日起算」起算方式，以及「區間查詢／推算日期」雙模式。
  * 整合行政院人事行政總處辦公日曆表（2020–2027）與全台 22 縣市天然災害停班課資料（2020–2026），支援局部停班提示與半天停班規則。
  * 支援民國／西元顯示切換、自訂例外假日（`localStorage` + JSON 匯出／匯入）、分享連結、線上即時「檢查最新資料」、月曆視覺化計數與雙模式 A4 PDF 輸出。
  * 建立 GitHub Actions 資料自動同步（`sync-data.yml`）與 GitHub Pages 自動部署（`deploy.yml`）工作流程，以及 Windows 本機快速啟動腳本 `啟動本機網頁.bat`。
