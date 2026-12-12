# 發布紀錄

每次發布到成品都加一行。成品版本 ID 的前十位是 Unix 時間。

| 時間 (UTC+8) | App | 成品 | 成品版本 | git | 說明 |
|---|---|---|---|---|---|
| 2026-12-10 16:02 | multi-role | 正式版 | 1796889762-7c39 | multi-role/v0.1.0 | 原樣發布 |
| 2026-12-10 16:05 | multi-role | 正式版 | 1796889922-6ca7 | multi-role/v0.1.0 | 宣告能力 db、user、sample(images)、downloads、ui(all) |
| 2026-12-10 16:05 | snake | 正式版 | 1796889948-2898 | snake/v0.1.0 | 原樣發布 |
| 2026-12-10 16:05 | snake | 正式版 | 1796889953-25d7 | snake/v0.1.0 | 宣告能力 sample、downloads、ui(all) |
| 2026-12-10 18:40 | multi-role | 正式版 | 1796899221-8223 | multi-role/v0.2.0 | |
| 2026-12-10 18:43 | multi-role | 正式版 | 1796899386-80b1 | multi-role/v0.2.1 | 直接改線上成品（建 repo 前的做法） |
| 2026-12-10 18:52 | multi-role | 正式版 | 1796899959-bdbc | multi-role/v0.3.0 | |
| 2026-12-10 21:06 | multi-role | 正式版 | 1796907986-5192 | multi-role/v0.4.0 | |
| 2026-12-10 21:26 | multi-role | 正式版 | 1796909214-f19e | multi-role/v0.5.0 | |
| 2026-12-11 06:51 | multi-role | 正式版 | 1796943068-9c02 | multi-role/v1.0.0 (d504785) | 第一個從 git 發布的版本 |
| 2026-12-11 06:51 | snake | 正式版 | 1796943070-5312 | snake/v1.0.0 (d504785) | 第一個從 git 發布的版本 |
| 2026-12-11 07:38 | multi-role | 受試模式測試版（新成品） | 1796945910-98a9 | 分支 multi-role/examinee-mode (a0c2383) | 1.1.0-beta.1 |
| 2026-12-11 07:45 | multi-role | 受試模式測試版 | 1796946337-841c | 同上 | 宣告能力：db 規則（exam、sessions、sessions/{self}）、user(profile)、room、sample(images)、downloads、ui(all) |
| 2026-12-11 17:43 | multi-role | 受試模式測試版 | 1796982222-94d8 | 分支 multi-role/examinee-mode (69e4682) | 1.1.0-beta.4（使用者在 repo 外開發的 beta.2–beta.4），能力宣告不變 |
| 2026-12-11 | multi-role | 受試模式測試版 | 1797010277-31a1 | 分支 multi-role/examinee-mode (1ae9e2a) | 1.1.0-beta.8（beta.5–beta.8 在 repo 外開發），能力宣告不變；另把使用者提供的 14 個角色匯入擁有者的私有角色庫（db 路徑 data/users/<擁有者>/lists/roles，不在 HTML 裡） |
| 2026-12-12 | multi-role | 受試模式測試版 | 1797026689-0d54 | 分支 multi-role/examinee-mode (ca564df) | 1.1.0-beta.9（盤點修正：受試訊息與耳語去重、觀察員資料同步、開機競態、身分檢查、schemaVersion），能力宣告不變；發布前檢查線上版本 31a1 與紀錄一致 |
| 2026-12-12 | multi-role | 受試模式測試版 | 1797029661-f89c | 分支 multi-role/examinee-mode (20fddbb) | 1.1.0-beta.10（出題者發言、各聊天室獨立對話狀態與受試狀態列、同時多場、單一主持分頁、對話節奏與 OS 精簡），能力宣告不變；發布前檢查線上版本 0d54 與紀錄一致 |
| 2026-12-12 | multi-role | 受試模式測試版 | 1797030371-c30d | 分支 multi-role/examinee-mode (6f2be5d) | 1.1.0-beta.11（拿掉面試範本的舉例提示，角色從場景自行推想處境），能力宣告不變；發布前檢查線上版本 f89c 與紀錄一致 |
| 2026-12-12 | multi-role | 受試模式測試版 | 1797031383-a014 | 分支 multi-role/examinee-mode (eeb3472) | 1.1.0-beta.12（擁有者限定的自我測試模式、開放／關閉受試立即存檔），能力宣告不變；發布前檢查線上版本 c30d 與紀錄一致 |
| 2026-12-12 | multi-role | 受試模式測試版 | 1797032373-c7d2 | 分支 multi-role/examinee-mode (03614fc) | 1.1.0-beta.13（選人清單全選、全清除、篩選、多欄；私下交代收合），能力宣告不變；發布前檢查線上版本 a014 與紀錄一致 |
| 2026-12-12 | multi-role | 受試模式測試版 | 1797033630-2dc2 | 分支 multi-role/examinee-mode (2bb865f) | 1.1.0-beta.14（狀態列版面重疊、開口次數、連發不多跑一輪、OS 不寫輪替判斷），能力宣告不變；發布前檢查線上版本 c7d2 與紀錄一致 |
| 2026-12-12 | multi-role | 受試模式測試版 | 1797035471-8ca1 | 分支 multi-role/examinee-mode (2288801) | 1.1.0-beta.15（場景設定標明修改哪一間、另存成新聊天室、刪除聊天室保留共用圖片），能力宣告不變；發布前檢查線上版本 2dc2 與紀錄一致 |
| 2026-12-12 | multi-role | 受試模式測試版 | 1797046383-fbb6 | 分支 multi-role/examinee-mode (62ccacd) | 1.1.0-beta.16（前情提要、連續追問現況、要求每人回應、沉默角色隔輪才問、依打字節奏等待、精簡說明、獨白收合、保留 800 則），能力宣告不變；發布前檢查線上版本 8ca1 與紀錄一致 |
| 2026-12-12 | multi-role | 受試模式測試版 | 1797047835-0211 | 分支 multi-role/examinee-mode (ff708d5) | 1.1.0-beta.17（記憶裡的人不一定在場、真人稱呼以本人為準），能力宣告不變；發布前檢查線上版本 fbb6 與紀錄一致 |
| 2026-12-12 | multi-role | 受試模式測試版 | 1797059391-f279 | 分支 multi-role/examinee-mode (35b796d) | 1.1.0-beta.18（收回訊息、經過時間提示），能力宣告不變；發布前檢查線上版本 0211 與紀錄一致 |
| 2026-12-12 | multi-role | 受試模式測試版 | 1797063858-495c | 分支 multi-role/examinee-mode (405a956) | 1.1.0-beta.19（通用提示移除面試假設、檢查目標欄、受邀者提示），能力宣告不變；發布前檢查線上版本 f279 與紀錄一致 |
| 2026-12-12 | multi-role | 受試模式測試版 | 1797065197-ccab | 分支 multi-role/examinee-mode (c964b2b) | 1.1.0-beta.20（連線診斷），能力宣告不變；發布前檢查線上版本 495c 與紀錄一致 |
| 2026-12-12 | multi-role | 受試模式測試版 | 1797066826-0d45 | 分支 multi-role/examinee-mode (3cc65d9) | 1.1.0-beta.21（連線診斷加連線狀態與時間），能力宣告不變；發布前檢查線上版本 ccab 與紀錄一致 |
| 2026-12-12 | multi-role | 受試模式測試版 | 1797067771-c31c | 分支 multi-role/examinee-mode (95e29ff) | 1.1.0-beta.22（連線診斷加具名測試房間），能力宣告不變；發布前檢查線上版本 0d45 與紀錄一致 |
| 2026-12-12 | multi-role | 受試模式測試版 | 1797068795-9c9d | 分支 multi-role/examinee-mode (cbb6092) | 1.1.0-beta.23（受邀者訊號經資料庫、主持心跳）；先宣告能力新增 inbox 規則（1ec7）再發布；發布前檢查線上版本 c31c 與紀錄一致 |

git 欄位寫 tag 和 commit；tag 由使用者在本機執行 `scripts/push-tags.sh` 推上 GitHub，commit 才是最終依據。

v0.x 的 commit 是在建立 repo 時依發布順序重建的：原始上傳檔加上當時套用的修改，最後一版與線上成品逐位元比對一致。
