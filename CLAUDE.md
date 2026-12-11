# 工作規則（給每一段接手這個 repo 的 Claude）

這個 repo 是 **AI 角色隔離實驗** 的原始碼，裡面每個 app 都發布成 claude.ai 的「成品」（artifact）。
**git 是唯一的真實來源，成品只是部署出去的實體。** 使用者以繁體中文溝通，文件與 commit 訊息也用繁體中文。

## 結構

```
apps/<app>/index.html      app 本體（單檔 HTML，prompt 也在裡面）
apps/<app>/tests/          該 app 的測試（jsdom + 假的 Claude 回覆）
apps/<app>/CHANGELOG.md    該 app 的版本紀錄
tests/                     測試執行器與共用 harness
deploy.json                每個成品對應哪個 app、ID、能力宣告、資料政策
docs/isolation.md          隔離保證與驗證方法
docs/decisions.md          設計決策與理由
docs/deploy-log.md         每一次發布的紀錄（成品版本 ↔ git tag/commit）
```

## 鐵則

1. **只從乾淨、已 commit、測試通過的檔案發布。** 不要用 edit_version 直接改線上成品；改動先進 git，再用 publish_files 發布該檔案。
2. **發布前先檢查線上有沒有被直接改過（drift）。** 使用者可以在 claude.ai 成品頁的編輯列直接要求修改，那條路不經過 git。步驟：
   - 用 get_artifact 取得線上版本 ID，和 `docs/deploy-log.md` 裡該成品最後一筆的成品版本比對。這一步很便宜，每次發布都要做。
   - 相同：照常發布。
   - 不同：**停止發布。** 從 deploy-log 最後一筆的 commit 開分支 `<app>/live-edit-<YYYYMMDD>`，用 read_artifact 取得線上的完整 HTML 寫進該 app 的 `index.html`，commit「在 claude.ai 直接修改（成品版本 <ID>）」並 push。把 `git diff` 的重點給使用者看，問要保留（合併進目前的工作，跑測試）還是捨棄（用 git 版本覆蓋）。決定後再發布，並在 deploy-log 記一行說明那次線上修改的處理結果。
   - 線上被改過的版本只能取回「目前上線的那一版」，更早的中間版本拿不回來，所以越早發現越好。
3. **發布前跑測試**：`npm test`，或只改一個 app 時 `npm run test:multi-role` / `npm run test:snake`。改到 `tests/lib` 或共用部分時兩邊都跑。任何 FAIL 都不發布。
4. **隔離保證一定要有測試。** 改 prompt 組裝、資料可見範圍、內心想法、報告時，`1-isolation` 類的測試必須維持全綠；新增私有資訊種類時，同時擴充 `leakCheck` 和測試。
5. **每次發布都記錄**：發布的 label 用 `<app>/vX.Y.Z <短 commit>`，並在 `docs/deploy-log.md` 加一行，然後 commit、push。
6. **不明顯的決定寫進 `docs/decisions.md`**，包含理由。下一段對話看不到這段討論，只看得到文件。
7. **使用者沒要求，不要自作主張擴大範圍。** 做了計畫外的東西要明說，並讓它可以關掉。

## 分支與版本

- 分支：`main` 永遠等於各 app 正式版的來源；開發用 `<app>/<主題>`，例如 `multi-role/schema-version`。
- tag：`<app>/vX.Y.Z`。MAJOR＝資料或匯出格式不相容；MINOR＝新功能；PATCH＝修正。
- **這個雲端環境推不了 tag**（網路代理對 tag 推送回 403，不要繞過）。發版時照常在本地打 tag，並在 `scripts/push-tags.sh` 追加一行 `t <tag> <短 commit>`，提醒使用者在本機執行；`docs/deploy-log.md` 一律同時寫 tag 與 commit。
- 版本號寫在 `index.html` 的 `<meta name="app-version" content="X.Y.Z">`，頁面會顯示它。發版時一併更新 CHANGELOG。
- 正式版發布流程：合併進 main → 更新 CHANGELOG 與 app-version → `npm test` → 檢查線上 drift → commit → tag（並追加到 scripts/push-tags.sh）→ `git push origin main` → publish_files 到 deploy.json 裡的正式版成品（label 如上）→ 寫 deploy-log → commit、push。
- 使用者說「退回某版」：checkout 該 tag 的檔案，發布到正式版，並在 main 上 commit 一筆還原（不改寫歷史），寫 deploy-log。先提醒使用者按「完整備份」。

## 成品（artifact）

- 對照表在 `deploy.json`。每個成品有自己的資料庫與瀏覽器儲存，彼此完全獨立。
- **測試版成品**：分支要給使用者試用時才建立。用 publish_files 建新成品，接著用 declare_capabilities 照 deploy.json 宣告能力，最後把 slug、url、對應分支、資料政策寫回 deploy.json 並 commit。
- 使用者明確要求「ver2」之類的新成品時，就是建立一個新的獨立成品，不是覆蓋舊的。
- 能力宣告存在成品上、不在 HTML 裡；deploy.json 是它的版本控制。新增或移除能力時：新增要先宣告再發布程式，移除要先發布程式再宣告。
- 發布或宣告時，若成品已分享（read 值為 users／org／public），要帶 shared_live。

## 資料相容政策

- 相容與否以「同一個成品」為單位：資料留在成品裡，換程式版本時新程式必須讀得進舊資料。
- `deploy.json` 裡 `dataPolicy: "keep-compatible"` 的成品：任何改動都要讓 `5-compat` 測試維持通過；資料結構有變就新增對應的舊格式 fixture。
- 使用者明確選擇不相容的分支，只能部署到它自己的成品（`dataPolicy: "independent"`），絕不能發布到存著別種資料的成品。
- **角色包格式 `multi-role-chat-roles` v1 是所有分支共用的交換契約**，內部結構再怎麼改，都要能匯出／匯入這個格式。

## 已知待辦

見各 app 的 CHANGELOG「已知問題」。multi-role 的開機競態與 schemaVersion 已在分支 multi-role/examinee-mode（beta.9）修正，正式版要等合併。
