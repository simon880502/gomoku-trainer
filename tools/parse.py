# games.pgn -> games.js。用法：python3 tools/parse.py [棋譜檔]（預設 games.pgn）
import sys, re, json, os
root = os.path.join(os.path.dirname(__file__), '..')
src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, 'games.pgn')
ME = 'tmsimonzh'
names = {}
def anon(n):
    if n == ME: return '我'
    if n not in names: names[n] = '對手' + chr(65 + len(names))
    return names[n]
games = []
for blk in re.split(r'\n(?=\[Event)', open(src).read().strip()):
    h = dict(re.findall(r'\[(\w+) "([^"]*)"\]', blk))
    body = re.sub(r'\[.*?\]\n', '', blk)
    body = re.sub(r'\d+\.', '', body)
    for r in ('1/2-1/2', '1-0', '0-1'): body = body.replace(r, '')
    games.append(dict(date=h['Date'], black=anon(h['Black']), white=anon(h['White']), result=h['Result'], tc=int(h['TimeControl']), moves=body.split()))
open(os.path.join(root, 'games.js'), 'w').write('// PlayOK 棋譜，對手已匿名化\nconst GAMES=' + json.dumps(games, ensure_ascii=False) + ';\n')
print(len(games), 'games')
