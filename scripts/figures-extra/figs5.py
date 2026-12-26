"""コンパイラ・リンカ・Git の仕組み・MCP のやり取りなど、原理の説明に使う図（2026-12 追加分）。"""
from base import *

ORANGE = '#c27400'


def box(inner, cls='card', style=''):
    return f'<div class="{cls}" style="{style}">{inner}</div>'


# ---------- x21 オブジェクトとメモリ ----------
@fig('x21-memory-layout', 1100)
def _():
    rows = [('1000', 'a', '<span class="n">10</span>', '数そのもの（8 バイト）'),
            ('1008', 'original', f'<span style="color:{BLUE}" class="b">5000</span>', '本体の番地'),
            ('1016', 'copy', f'<span style="color:{BLUE}" class="b">5000</span>', '本体の番地（original と同じ）')]
    trs = ''.join(f'<tr><td class="code muted">{ad}</td><td class="code b">{n}</td><td class="code center" style="font-size:22px">{v}</td>'
                  f'<td class="small muted">{note}</td></tr>' for ad, n, v, note in rows)
    left = f'''<div><div class="sub">変数の枠（決まった大きさ）</div>
      <table class="t"><tr><th>番地</th><th>変数</th><th>中身</th><th>中身の意味</th></tr>{trs}</table></div>'''
    heap = f'''<div><div class="sub">ヒープ（オブジェクトの本体を置く場所）</div>
      <div class="card green" style="padding:12px 16px;width:270px"><div class="code small" style="color:{BLUE};font-weight:700;margin-bottom:8px">5000 番地</div>
      <table class="t" style="font-size:17px"><tr><th>プロパティ</th><th>値</th></tr>
      <tr><td class="code">name</td><td class="code s">"佐藤"</td></tr><tr><td class="code">age</td><td class="code n">99</td></tr></table>
      <div class="small muted" style="margin-top:8px">大きさが決まらない<br>（あとから増えることもある）</div></div></div>'''
    mid = f'<div style="margin-top:70px">{arrow("right", 120, color=BLUE, label="番地をたどる")}</div>'
    note = ('<div class="small" style="margin-top:18px">'
            '<span class="b">copy = original</span> で写されるのは、枠の中身＝<span class="b" style="color:' + BLUE + '">番地（8 バイト）</span>だけ。'
            '本体は 1 つなので、<span class="code">copy.age = 99</span> は original から見ても変わる。</div>')
    return f'<div class="row" style="align-items:flex-start;gap:18px">{left}{mid}{heap}</div>{note}'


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


# ---------- x21 CPU の命令実行サイクル ----------
@fig('x21-cpu-cycle', 1100)
def _():
    regs = f'''<div class="col" style="gap:6px">
      <div class="row" style="gap:10px"><span class="pill green" style="width:190px;text-align:center">プログラムカウンタ</span><span class="code b" style="font-size:20px">0104</span></div>
      <div class="row" style="gap:10px"><span class="pill" style="width:190px;text-align:center">レジスタ r1</span><span class="code n">980</span></div>
      <div class="row" style="gap:10px"><span class="pill" style="width:190px;text-align:center">レジスタ r2</span><span class="code muted">―</span></div></div>'''
    step = lambda n, t, d: f'<div class="row" style="gap:10px;align-items:flex-start"><span class="num">{n}</span><div><div class="b">{t}</div><div class="small muted">{d}</div></div></div>'
    cycle = f'''<div class="col" style="gap:10px;margin-top:14px">
      {step(1, '取り出し（フェッチ）', 'プログラムカウンタが指す番地の命令を読む')}
      {step(2, '解読（デコード）', 'どんな命令か、どのレジスタや番地を使うかを読み取る')}
      {step(3, '実行', '計算・メモリの読み書き。プログラムカウンタを次へ進める<br>（ジャンプ命令なら、別の番地に書きかえる）')}
      <div class="small" style="color:{GREEN_TEXT};font-weight:700">③ のあと ① に戻る。1 秒間に数十億回くり返す</div></div>'''
    cpu = f'<div class="card green" style="width:470px"><div class="sub">CPU</div>{regs}{cycle}</div>'
    mem_rows = [('0100', 'LOAD r1, [1000]', ''), ('0104', 'LOAD r2, [1008]', 'cur'), ('0108', 'ADD r1, r2', ''),
                ('010C', 'STORE [1016], r1', ''), ('…', '', ''), ('1000', '980（price）', 'd'), ('1008', '98（tax）', 'd'),
                ('1016', '（total）', 'd')]
    trs = ''
    for ad, c, k in mem_rows:
        st = f'background:#eafaf0;outline:3px solid {GREEN};outline-offset:-3px' if k == 'cur' else ('background:#ebf2f9' if k == 'd' else '')
        trs += f'<tr><td class="code muted">{ad}</td><td class="code" style="{st};min-width:220px">{c}</td></tr>'
    mem = f'''<div><div class="sub">メモリ</div><table class="t"><tr><th>番地</th><th>中身</th></tr>{trs}</table>
      <div class="small muted" style="margin-top:6px">命令（緑）もデータ（青）も、<br>同じメモリに数値として並んでいる</div></div>'''
    mid = f'''<div class="col" style="align-items:center;gap:30px;margin-top:90px">
      {line_arrow("left", 150, GREEN, "① 命令を読む")}{line_arrow("both" if False else "right", 150, BLUE, "③ 値を読み書き")}</div>'''
    return f'<div class="title">CPU は「取り出し → 解読 → 実行」をくり返している</div><div class="row" style="align-items:flex-start;gap:20px">{cpu}{mid}{mem}</div>'


# ---------- x35 機械語への変換（コンパイラ・アセンブラ・リンカ） ----------
@fig('x35-compile-interpret', 1140)
def _():
    def node(t, d='', cls='card', w=160):
        return f'<div class="{cls} center" style="width:{w}px;padding:10px 12px;flex-shrink:0"><div class="b">{t}</div><div class="small muted">{d}</div></div>'
    src = node('ソースコード', '人間が書いた文字', 'card white')
    cpu = node('CPU', '機械語を実行', 'card green', 130)
    a = lambda lab='', col=GREEN: f'<div style="width:96px;flex-shrink:0;display:flex;justify-content:center">{arrow("right", 76, color=col, label=lab, thick=8, head=18)}</div>'

    def lane(title, desc, items):
        return (f'<div class="row" style="gap:14px;margin-bottom:22px"><div style="width:170px;flex-shrink:0"><div class="b">{title}</div>'
                f'<div class="small muted">{desc}</div></div>{"".join(items)}</div>')
    l1 = lane('コンパイラ方式', 'C・Rust・Go など', [src, a('実行の前に<br>全部変換'), node('機械語のファイル', 'OS・CPU ごとに作っておく', 'card blue', 340), a('実行'), cpu])
    l2 = lane('インタプリタ方式', 'シェルスクリプトなど', [src, a(), node('インタプリタ', '1 文ずつ読みながら、その場で実行', 'card', 340), a(), cpu])
    jit = (f'<div class="card" style="width:340px;padding:10px 12px;flex-shrink:0"><div class="row" style="gap:8px;justify-content:center">'
           f'<div class="center"><div class="b">バイトコード</div><div class="small muted">まずこれで実行</div></div>'
           f'{arrow("right", 44, color=ORANGE, thick=7, head=16)}'
           f'<div class="center"><div class="b">機械語</div><div class="small muted">よく使う部分だけ</div></div></div></div>')
    l3 = lane('JIT コンパイル', '今の JavaScript エンジン（V8 など）', [src, a(), jit, a(), cpu])
    return f'<div class="title">コンパイラとインタプリタ</div>{l1}{l2}{l3}'


@fig('x35-build-steps', 1160)
def _():
    def chip(name, desc, cls='card white', w=140):
        return (f'<div class="{cls} center" style="width:{w}px;padding:8px 6px;flex-shrink:0">'
                f'<div class="code b">{name}</div><div class="small muted">{desc}</div></div>')
    a = lambda lab, w=112, col=GREEN: f'<div style="width:{w}px;flex-shrink:0;display:flex;justify-content:center">{arrow("right", w - 14, color=col, label=lab, thick=8, head=18)}</div>'
    row1 = (f'<div class="row" style="gap:6px">{chip("main.c", "C のソース")}{a("① 前処理")}'
            f'{chip("main.i", "#include を<br>展開したもの")}{a("② コンパイラ")}'
            f'{chip("main.s", "アセンブリ言語", "card blue")}{a("③ アセンブラ")}'
            f'{chip("main.o", "機械語＋<br>シンボル表", "card", 150)}</div>')
    spacer = 112 * 3 + 140 * 2 + 6 * 4
    row2 = (f'<div class="row" style="gap:6px;margin-top:10px">{chip("math.c", "C のソース")}'
            f'{a("①〜③ をまとめて", spacer)}{chip("math.o", "機械語＋<br>シンボル表", "card", 150)}</div>')
    inputs = (f'<div class="col" style="gap:6px;width:250px;flex-shrink:0">'
              f'<div class="card small center" style="padding:6px"><span class="code b">main.o</span> ＋ <span class="code b">math.o</span></div>'
              f'<div class="card small center" style="padding:6px;background:#fff8e6;border-color:#e8c37a">C の標準ライブラリ <span class="code">libc</span><br>（<span class="code">printf</span> の本体）</div></div>')
    row3 = (f'<div class="row" style="gap:6px;margin-top:26px">{inputs}{a("④ リンカ", 130)}'
            f'{chip("app", "実行ファイル<br>（Linux は ELF 形式）", "card green", 190)}{a("実行すると", 130, BLUE)}'
            f'<div class="card blue" style="padding:10px 12px;width:300px;flex-shrink:0"><div class="b">OS がメモリに読み込む</div>'
            f'<div class="small muted">動的リンクのライブラリもつないでから、<span class="code">main</span> の先頭から CPU が実行する</div></div></div>')
    return f'<div class="title">ソースコードが実行ファイルになるまで（C 言語・gcc の場合）</div>{row1}{row2}{row3}'


@fig('x35-linker', 1160)
def _():
    def sym(rows):
        return ''.join(f'<tr><td class="code b" style="padding:3px 10px;{"color:" + RED if k == "U" else "color:" + GREEN_TEXT}">{k}</td>'
                       f'<td class="code" style="padding:3px 10px">{n}</td><td class="small muted" style="padding:3px 10px">{d}</td></tr>' for k, n, d in rows)
    def obj(name, code, rows):
        return (f'<div class="card" style="padding:10px 14px"><div class="code b">{name}</div>'
                f'<div class="code small" style="margin:6px 0;background:#fff;border:1.5px solid #dee1e4;border-radius:6px;padding:4px 8px">{code}</div>'
                f'<div class="small b" style="margin-top:4px">シンボル表</div><table style="border-collapse:collapse">{sym(rows)}</table></div>')
    blank = f'<span style="background:#fdecec;color:{RED};font-weight:700;padding:0 4px;border-radius:4px">00 00 00 00</span>'
    left = (f'<div class="col" style="gap:10px;width:380px;flex-shrink:0">'
            + obj('main.o', f'… e8 {blank} …　<span class="muted">← call add（行き先が空欄）</span>',
                  [('T', 'main', 'ここで定義'), ('U', 'add', '使っているが見つからない'), ('U', 'printf', '使っているが見つからない')])
            + obj('math.o', '55 48 89 e5 … 01 d0 5d c3', [('T', 'add', 'ここで定義')]) + '</div>')
    mid = (f'<div class="col" style="align-items:center;gap:6px;width:190px;flex-shrink:0;margin-top:120px">'
           f'{arrow("right", 170, label="④ リンカ", thick=9, head=20)}'
           f'<div class="small center">① 並べて番地を決める<br>② 空欄に番地を書き込む</div></div>')
    filled = f'<span style="background:#eafaf0;color:{GREEN_TEXT};font-weight:700;padding:0 4px;border-radius:4px">add の番地</span>'
    rowm = lambda ad, name, code, hl=False: (f'<tr><td class="code muted" style="padding:6px 10px">{ad}</td><td class="code b" style="padding:6px 10px">{name}</td>'
                                             f'<td class="code small" style="padding:6px 10px">{code}</td></tr>')
    app = (f'<div class="card green" style="padding:10px 14px;width:440px;flex-shrink:0"><div class="code b">app（実行ファイル）</div>'
           f'<table style="border-collapse:collapse;margin-top:6px">{rowm("0x1149", "main", "… e8 " + filled + " …")}'
           f'{rowm("0x1182", "add", "55 48 89 e5 … 01 d0 5d c3")}</table>'
           f'<div class="card dash small" style="margin-top:10px;padding:8px 12px"><span class="code b">printf</span> は libc にある。'
           f'実行ファイルには「libc の printf を使う」とだけ書き、<b>実行するときに</b> OS がつなぐ（動的リンク）</div></div>')
    note = ('<div class="small muted" style="margin-top:14px">add が見つからなければ「undefined reference to `add\'」、'
            '同じ名前が2か所で定義されていれば「multiple definition」のリンクエラーになる。</div>')
    return f'<div class="title">リンカの仕事：部品を並べて、空欄を埋める</div><div class="row" style="align-items:flex-start;gap:12px">{left}{mid}{app}</div>{note}'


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
