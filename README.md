# AI 角色隔離實驗

同一個 AI 同時扮演多個角色時，能不能讓每個角色真正各自獨立：只知道自己的設定、只看得到該看的資訊，並且能被驗證。
這裡的每個 app 都以 claude.ai「成品」的形式運作，每個角色每次行動都是一次獨立、無記憶的 Claude 呼叫。

| App | 重點 | 正式版 |
|---|---|---|
| [多角色聊天室](apps/multi-role-chat/) | 人格、技能、記憶與發言習慣；場景、私下交代、內心獨白；觀察報告；角色跨帳戶匯出整合 | [多角色模擬](https://claude.ai/artifact/PxXM8KEUgw9qJtWcxi8PL9) |
| [貪食蛇策略競技場](apps/snake-arena/) | 即時性、資源限制（呼叫次數、步數、筆記長度）、策略；動作日誌重播驗證 | [貪食蛇策略競技場](https://claude.ai/artifact/ArwtpVDWUuz5AevX4QLGc5) |

成品目前是私人的，要分享請在 claude.ai 的成品頁面設定。

## 開發

```bash
npm install
npm test                 # 全部
npm run test:multi-role  # 只測多角色
npm run test:snake       # 只測貪食蛇
```

測試用 jsdom 載入真正的 `index.html`，以假的 Claude 回覆跑完整流程，重點在檢查每個角色收到的內容有沒有混進別人的私有資訊。

## 文件

- [CLAUDE.md](CLAUDE.md)：工作規則（分支、發版、成品對照、資料相容政策）
- [docs/isolation.md](docs/isolation.md)：隔離保證與驗證方法
- [docs/decisions.md](docs/decisions.md)：設計決策與理由
- [docs/deploy-log.md](docs/deploy-log.md)：每次發布紀錄
- [deploy.json](deploy.json)：成品 ID、能力宣告、資料政策
