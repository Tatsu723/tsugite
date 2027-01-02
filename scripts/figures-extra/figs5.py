"""Git の仕組み・MCP のやり取りなど、原理の説明に使う図（2026-12 追加分）。"""
from base import *

ORANGE = '#c27400'


def box(inner, cls='card', style=''):
    return f'<div class="{cls}" style="{style}">{inner}</div>'


# ---------- x02 Git の中身 ----------
@fig('x02-git-objects', 1160)
def _():
    W, H = 1096, 540
    cw = 250
    cx = [40, 420, 800]  # コミットの左端

    def commit(x, name, msg, parent):
        return (f'<div class="card green" style="position:absolute;left:{x}px;top:86px;width:{cw}px;padding:10px 14px">'
                f'<div class="row" style="gap:8px"><span class="pill green">commit</span><span class="code b">{name}</span></div>'
                f'<div class="small" style="margin-top:4px">{msg}</div><div class="small muted code">親：{parent}</div></div>')

    def tree(x, name, files):
        return (f'<div class="card blue" style="position:absolute;left:{x + 35}px;top:250px;width:{cw - 70}px;padding:8px 12px">'
                f'<div class="row" style="gap:8px"><span class="pill blue">tree</span><span class="code b small">{name}</span></div>'
                f'<div class="small code muted" style="margin-top:2px">{files}</div></div>')

    def blob(x, name, content):
        return (f'<div class="card" style="position:absolute;left:{x}px;top:400px;width:210px;padding:8px 12px;background:#fff8e6;border-color:#e8c37a">'
                f'<div class="row" style="gap:8px"><span class="pill" style="background:{ORANGE}">blob</span><span class="code b small">{name}</span></div>'
                f'<div class="small code muted" style="margin-top:2px">{content}</div></div>')

    bx = {'A': 150, 'R': 540, 'B': 860}
    parts = [
        commit(cx[0], '1a2b…', '最初のコミット', 'なし'),
        commit(cx[1], '5c6d…', 'README を追加', '1a2b…'),
        commit(cx[2], '9e0f…', 'main.ts を変更', '5c6d…'),
        tree(cx[0], 't1', 'main.ts'),
        tree(cx[1], 't2', 'main.ts, README.md'),
        tree(cx[2], 't3', 'main.ts, README.md'),
        blob(bx['A'], 'main.ts（版1）', 'console.log(1);'),
        blob(bx['R'], 'README.md', '# アプリ'),
        blob(bx['B'], 'main.ts（版2）', 'console.log(2);'),
        f'<div style="position:absolute;left:{cx[2] + 60}px;top:0" class="row"><span class="pill line">HEAD</span>'
        f'{line_arrow("right", 44, BLUE)}<span class="pill">main</span></div>',
        f'<div class="small" style="position:absolute;left:{cx[1] - 120}px;top:94px;width:100px;text-align:center;color:{GREEN_TEXT}">親を指す</div>',
        f'<div class="small" style="position:absolute;left:{cx[2] - 120}px;top:94px;width:100px;text-align:center;color:{GREEN_TEXT}">親を指す</div>',
    ]
    g = '#6b7280'

    import math

    def ln(x1, y1, x2, y2, color=g, w=2.5):
        # 終点に矢じりを付けた線（「指している」向きがわかるように）
        ang = math.atan2(y2 - y1, x2 - x1)
        L, hw = 14, 7
        bx_, by_ = x2 - L * math.cos(ang), y2 - L * math.sin(ang)
        p1 = (bx_ + hw * math.sin(ang), by_ - hw * math.cos(ang))
        p2 = (bx_ - hw * math.sin(ang), by_ + hw * math.cos(ang))
        return (f'<line x1="{x1}" y1="{y1}" x2="{bx_}" y2="{by_}" stroke="{color}" stroke-width="{w}"/>'
                f'<polygon points="{x2},{y2} {p1[0]},{p1[1]} {p2[0]},{p2[1]}" fill="{color}"/>')

    svg = []
    # 親へのつながり（右のコミットから左のコミットへ）
    for i in (1, 2):
        svg.append(ln(cx[i], 128, cx[i - 1] + cw, 128, GREEN, 3.5))
    # main → c3
    svg.append(ln(1043, 34, 1043, 84, DARK, 3))
    # commit → tree
    for x in cx:
        svg.append(ln(x + cw / 2, 168, x + cw / 2, 248, BLUE, 3))
    # tree → blob
    tb = [(0, 'A'), (1, 'A'), (1, 'R'), (2, 'R'), (2, 'B')]
    for i, b in tb:
        svg.append(ln(cx[i] + cw / 2, 318, bx[b] + 105, 398, ORANGE, 2.5))
    note = (f'<div class="small" style="position:absolute;left:0;top:494px;width:{W}px">'
            '矢印は「ID で指している」ことを表す。中身が変わらなかった <span class="code">main.ts（版1）</span> と <span class="code">README.md</span> は、保存し直さずに同じ blob を指す。'
            'ブランチ（main）はコミットを指す名札、HEAD は今いるブランチを指す名札。</div>')
    return (f'<div class="title">Git の中身：コミット・tree・blob と、名札（ブランチ）</div>'
            f'<div style="position:relative;width:{W}px;height:{H}px">'
            f'<svg style="position:absolute;left:0;top:0" width="{W}" height="{H}">{"".join(svg)}</svg>{"".join(parts)}{note}</div>')


# ---------- x31 MCP のやり取り ----------
@fig('x31-mcp-sequence', 1160)
def _():
    lanes = [('ユーザー', 'person', DARK), ('AI ツール（クライアント）', 'pc', BLUE), ('LLM（モデル）', 'robot', ORANGE), ('MCP サーバー', 'server', GREEN_TEXT)]
    steps = [
        ('msg', 1, 3, '① tools/list', '道具の一覧をください', BLUE),
        ('msg', 3, 1, '道具の一覧（名前・説明・引数の形）', '', GREEN_TEXT),
        ('msg', 0, 1, '「今月いくら使った？」', '', DARK),
        ('msg', 1, 2, '② 依頼 ＋ 道具の一覧', '', BLUE),
        ('msg', 2, 1, '③ ツール呼び出し', 'monthly_total を month: "2026-12" で呼びたい', ORANGE),
        ('msg', 1, 0, '④ 実行してよいですか？', 'ユーザーが「許可」', BLUE),
        ('msg', 1, 3, '⑤ tools/call', 'name と arguments を送る', BLUE),
        ('msg', 3, 1, '⑥ 結果', '「2026-12 の支出は 48200 円です」', GREEN_TEXT),
        ('msg', 1, 2, '⑦ 結果を会話に足して渡す', '', BLUE),
        ('msg', 2, 1, '答えの文章', '', ORANGE),
        ('msg', 1, 0, '「今月は 48,200 円です」', '', BLUE),
    ]
    return (f'<div class="title">MCP のやり取り：モデルは「提案」し、クライアントが呼び、サーバーが実行する</div>'
            f'{seq(lanes, steps, 1090, lane_w=230, row_h=88)}')


if __name__ == '__main__':
    names = sys.argv[1:] or None
    render(names or FIGS)
