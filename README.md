# 五子棋特訓 Gomoku Trainer

依自己 PlayOK 棋譜找出弱點、針對性練習的 PWA。

**線上版：** https://simon880502.github.io/gomoku-trainer/

## 功能
- **弱點**：執黑/執白勝率、實戰關鍵局面（一手勝、擋四、找殺著、化解殺著）的失誤率與診斷
- **練習題**：從棋譜自動抽出的 246 題，依熟練度加權出題，優先練實戰下錯的局面
- **AI 對戰**：三種難度，教練模式會在對手有殺著時提醒、沒防住時可悔棋
- **紀錄**：和 AI 的每局自動存在本機，可逐手回放、顯示手順、匯出 JSON
- **雲端同步**：貼上只有 `gist` 權限的 GitHub token，紀錄與練習進度存成私密 gist，多裝置合併同步

## 更新棋譜
1. 把 PlayOK 匯出的棋譜覆蓋 `games.pgn`
2. `python3 tools/parse.py` 產生 `games.js`（對手匿名化），再 `node tools/build.js` 產生題目與統計 `data.js`（約 2 分鐘）

棋譜中對手暱稱已匿名化。
