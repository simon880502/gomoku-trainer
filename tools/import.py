# PlayOK 原始棋譜 -> games.pgn（對手匿名化、移除 Elo）。用法：python3 tools/import.py <原始檔>
import sys, re, os
root = os.path.join(os.path.dirname(__file__), '..')
ME = 'tmsimonzh'
t = open(sys.argv[1]).read()
names = {}
def anon(m):
    n = m.group(2)
    if n != ME:
        names.setdefault(n, 'opponent' + chr(65 + len(names)))
        n = names[n]
    return f'[{m.group(1)} "{n}"]'
t = re.sub(r'\[(Black|White) "([^"]*)"\]', anon, t)
t = re.sub(r'\[(BlackElo|WhiteElo) "[^"]*"\]\n', '', t)
open(os.path.join(root, 'games.pgn'), 'w').write(t)
print(t.count('[Event'), 'games,', len(names), 'opponents')
