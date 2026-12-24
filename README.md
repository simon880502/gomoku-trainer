# 五子棋特訓 Gomoku Trainer

依自己 PlayOK 棋譜找出弱點、針對性練習的 PWA。

**線上版：** https://simon880502.github.io/gomoku-trainer/

## 功能
- **弱點**：執黑/執白勝率、實戰關鍵局面（一手勝、擋四、找殺著、化解殺著）的失誤率與診斷
- **練習題**：從棋譜抽出、加上 AI 自我對局生成的 800 多題（殺著答案皆經驗證），依熟練度加權出題，優先練實戰下錯的局面
- **AI 對戰**：三種難度，教練模式會在對手有殺著時提醒、沒防住時可悔棋
- **手機長按放大鏡**：按住出現放大鏡與十字準心，移動對準、放開落子
- **名詞**：活三、衝四、四三、三三等術語說明與圖例
- **設定**：亮色、深色、閱讀器（電子紙純黑白）三種配色，音效開關
- **紀錄**：和 AI 的每局自動存在本機，可逐手回放、顯示手順、匯出 JSON
- **雲端同步**：貼上只有 `gist` 權限的 GitHub token，紀錄與練習進度存成私密 gist，多裝置合併同步

## 給朋友用
所有人的紀錄都存在擁有者（simon880502）的同一個私密 gist，每人一個檔案（`u-名字.json`）。
1. 擁有者用**個人帳號**建立只勾 `gist` 的 classic token，執行 `node tools/encrypt-token.mjs`：腳本會先顯示 token 屬於哪個帳號，確認後用「共用密碼」加密成 `vault.json`，再 commit 並 push。
2. 把網址和共用密碼給朋友。朋友在「紀錄」分頁輸入名字和密碼即可同步。

注意：知道共用密碼就能解出 token，也就能讀寫擁有者所有的 gist。只給信任的人。要撤銷就到 github.com/settings/tokens 刪掉 token，重新產生 vault。

## 更新棋譜
1. `python3 tools/import.py <PlayOK 匯出檔>`：匿名化後寫入 `games.pgn`
2. `python3 tools/parse.py` 產生 `games.js`（對手匿名化），再 `node tools/build.js` 產生題目與統計 `data.js`（約 2 分鐘）

棋譜中對手暱稱已匿名化。
