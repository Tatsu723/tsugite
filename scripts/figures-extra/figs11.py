"""「企画と設計」「デバッグ」「画面遷移」と、総合演習（データベースとログインのあるアプリ）の図（2027-01 追加分）。"""
from base import *
from figs6 import browser, callout, markers
import base

base.FIGS.clear()  # figs6 の図は、ここでは書き出さない


def chip(text, cls='card white', w=None):
    return f'<div class="{cls}" style="padding:7px 14px;{f"width:{w}px" if w else ""}">{text}</div>'


# ---------- x37 企画と設計 ----------
@fig('x37-scope', 1100)
def _():
    def col(title, pill, note, items, cls):
        return (f'<div class="{cls}" style="flex:1;padding:16px 18px"><span class="pill {pill}">{title}</span>'
                f'<div class="small muted" style="margin:10px 0 12px">{note}</div><div class="col" style="gap:8px">{"".join(chip(i) for i in items)}</div></div>')
    cols = (col('最初に作る', 'green', 'ないと、最初の1文が成り立たない', ['メモを書く', 'みんなのメモを見る', '自分のメモを消す', 'ログインする'], 'card good')
            + col('次に作る', 'blue', 'あると、もっとよくなる', ['いいね', '人ごとのメモの一覧'], 'card blue')
            + col('今は作らない', '', '忘れないように、書いて残しておく', ['画像', '通知', '検索', 'ダークモード'], 'card dash'))
    return (f'<div class="title">「最初の1文」に照らして、機能を分ける</div>'
            f'<div class="card green center b" style="margin-bottom:18px">部員が、連絡するほどでもないことを思いついたときに、一言だけ書き残せるアプリ</div>'
            f'<div class="row" style="align-items:stretch">{cols}</div>')


@fig('x37-map', 1160)
def _():
    def head(t, d):
        return f'<div style="margin-bottom:12px"><div class="sub" style="margin:0">{t}</div><div class="small muted">{d}</div></div>'
    scr = lambda n, u, d: f'<div class="card white" style="margin-bottom:14px"><div class="b">{n}</div><div class="code small k">{u}</div><div class="small muted" style="margin-top:4px">{d}</div></div>'
    screens = f'<div style="width:280px">{head("画面", "見えるもの・できること")}{scr("みんなのメモ", "/", "一覧を見る・書く・消す")}{scr("人ごとのメモ", "/users/:id", "その人のメモを見る")}</div>'
    api = lambda m, u, w, c: f'<div class="card white" style="margin-bottom:12px;padding:10px 14px"><div class="code small"><span class="b k">{m}</span> {u}</div><span class="pill {c}" style="margin-top:6px;font-size:14px">{w}</span></div>'
    apis = (f'<div style="width:300px">{head("API", "動詞と、だれができるか")}{api("GET", "/api/memos", "だれでも", "line")}'
            f'{api("POST", "/api/memos", "ログインした人", "blue")}{api("DELETE", "/api/memos/:id", "書いた本人だけ", "red")}</div>')
    tbl = lambda n, cols: (f'<table class="t" style="margin-bottom:16px;width:270px"><tr><th style="text-align:left" class="code">{n}</th></tr>'
                           + ''.join(f'<tr><td class="code" style="padding:5px 14px">{c}</td></tr>' for c in cols) + '</table>')
    data = f'<div style="width:270px">{head("データ", "名詞と、つながり")}{tbl("memos", ["id", "user_id <span class=ok>→ users の id</span>", "text", "created_at"])}{tbl("users", ["id", "name"])}</div>'
    a = f'<div style="margin-top:130px">{arrow("both", 84)}</div>'
    return f'<div class="title">作るものを、画面・API・データの3つの面で書き出す</div><div class="row" style="align-items:flex-start;justify-content:space-between">{screens}{a}{apis}{a}{data}</div>'


# ---------- x38 デバッグ ----------
@fig('x38-cycle', 1120)
def _():
    def step(n, t, d, cls='card'):
        return f'<div class="{cls}" style="width:188px;min-height:128px;padding:12px 14px"><div class="row" style="gap:8px"><span class="num">{n}</span><span class="b">{t}</span></div><div class="small muted" style="margin-top:8px">{d}</div></div>'
    a = arrow('right', 24, thick=7, head=14)
    steps = [step(1, '再現する', '必ず起きる手順を見つける'), step(2, '絞り込む', 'どこまでは正しいかを調べる'),
             step(3, '仮説', '「ここでこの値が違うはず」', 'card blue'), step(4, '確かめる', '値を見て、仮説と比べる', 'card blue'), step(5, '直す', '原因を1か所だけ直す', 'card good')]
    row = f'<div class="row" style="gap:5px">{a.join(steps)}</div>'
    back = (f'<div style="position:relative;height:96px"><svg style="position:absolute;left:0;top:0" width="1056" height="96">'
            f'<path d="M750 4 V34 H528 V18" fill="none" stroke="{RED}" stroke-width="3"/><polygon points="528,4 520,20 536,20" fill="{RED}"/>'
            f'<path d="M966 4 V80 H94 V18" fill="none" stroke="{GREEN}" stroke-width="3"/><polygon points="94,4 86,20 102,20" fill="{GREEN}"/></svg>'
            f'<div class="small ng" style="position:absolute;left:556px;top:36px;background:#fff">違っていたら、③に戻る</div>'
            f'<div class="small ok" style="position:absolute;left:370px;top:67px;background:#fff;padding:0 8px">⑥ もう一度、①の手順を試す</div></div>')
    return f'<div class="title">デバッグの流れ</div>{row}{back}'


@fig('x38-bisect', 1100)
def _():
    names = ['読み込む', '絞り込む', '並べ替える', '合計する', '表示する']
    a = arrow('right', 30, thick=7, head=14)
    row = f'<div class="row" style="gap:6px">{a.join(chip(n, "card green b center" if i == 2 else "card center", 158) for i, n in enumerate(names))}</div>'
    note = f'''<div style="display:flex;margin-top:10px">
      <div style="width:600px;padding-right:42px"><div style="border-top:5px solid {RED};padding-top:8px" class="center"><span class="ng">値が違っている</span> → 原因は<b>この中</b></div></div>
      <div style="width:358px"><div style="border-top:5px solid {BLUE};padding-top:8px" class="center"><span class="b k">値が正しい</span> → 原因は<b>この中</b></div></div></div>'''
    return f'<div class="title">真ん中の値を見て、疑う範囲を半分にする</div><div class="small ok" style="margin:0 0 6px 404px">ここの結果を見る ↓</div>{row}{note}'


# ---------- x39 画面遷移 ----------
@fig('x39-routes', 1120)
def _():
    rows = [('/', 'path="/"', 'ListPage', '一覧', 'card'),
            ('/memos/2', 'path="/memos/<span class=ng>:id</span>"', 'DetailPage', 'useParams の id に、文字列の <span class="code s">"2"</span> が入る', 'card good'),
            ('/settings', 'path="/settings"', 'SettingsPage', '設定', 'card'),
            ('/nazo', 'path="*"', 'ページが見つかりません', 'どれにも合わなかったとき', 'card dash')]
    a = arrow('right', 54, thick=8, head=18)
    body = ''.join(f'<div class="row" style="gap:12px;margin-bottom:10px"><div class="card white code" style="width:180px;padding:12px 16px">{u}</div>{a}'
                   f'<div class="card blue code" style="width:290px;padding:12px 16px">{p}</div>{a}<div class="{c}" style="width:430px;padding:8px 16px"><span class="b code">{e}</span><div class="small muted">{d}</div></div></div>' for u, p, e, d, c in rows)
    head = '<div class="row sub" style="gap:12px"><div style="width:180px">URL</div><div style="width:54px"></div><div style="width:290px">合う Route</div><div style="width:54px"></div><div>表示される画面</div></div>'
    return f'<div class="title">URL で、表示する画面が決まる</div>{head}{body}<div class="small muted">Routes の外に書いた nav は、どの URL でも表示される</div>'


# ---------- x40 演習：データベースとログインのあるアプリ ----------
CSS40 = '''
.m40 { font-family: sans-serif; color: #111; max-width: 560px; margin: 20px auto 28px; padding: 0 16px; font-size: 16px; }
.m40 header { display: flex; justify-content: space-between; align-items: center; }
.m40 h1 { font-size: 32px; margin: 10px 0; } .m40 a { color: #0645ad; text-decoration: underline; }
.m40 form { display: flex; gap: 8px; } .m40 input { flex: 1; padding: 8px 12px; font-size: 16px; }
.m40 ul { list-style: none; padding: 0; margin: 12px 0 0; }
.m40 li { display: grid; grid-template-columns: 1fr auto auto; gap: 12px; align-items: center; padding: 12px 0; border-bottom: 1px solid #ddd; }
'''


@fig('x40-preview', 1100)
def _():
    memos = [('部室の鍵は返却済み', 'suzuki', 0), ('レポートの締め切りは金曜日', 'sato', 1), ('駅前に新しいパン屋ができていた', 'suzuki', 0), ('牛乳を買う', 'sato', 1)]
    items = ''.join(f'<li><span>{t}</span><a>{n}</a>{"<button>削除</button>" if d else ""}</li>' for t, n, d in memos)
    app = (f'<style>{CSS40}</style><div class="m40"><header><h1>ひとことメモ</h1><p><a>sato</a> <button>ログアウト</button></p></header>'
           f'<form onsubmit="return false"><input value="明日は8時に集合"><button>投稿</button></form><ul>{items}</ul></div>')
    shot = markers(browser('my-memo.sato.workers.dev', app, 640), [(1, 602, 84), (2, 12, 146), (3, 602, 198), (4, 602, 246)])
    notes = f'''<div class="col" style="gap:16px;width:360px;margin-top:40px">
      {callout(1, 'GitHub でログインした人の<b>名前</b>。ログインしていなければ、ログインのリンクが出る')}
      {callout(2, '投稿のフォームは、<b>ログインしている人</b>にだけ表示される')}
      {callout(3, '書いた人の名前を押すと、<b>その人のメモだけ</b>の画面（<code>/users/2</code> など）に移る')}
      {callout(4, '削除ボタンは、<b>自分のメモ</b>にだけ表示される。API の側でも、持ち主を確かめる')}</div>'''
    return f'<div class="title">完成イメージ：みんなのひとことメモ</div><div class="row" style="align-items:flex-start;gap:36px">{shot}{notes}</div>'


@fig('x40-flow', 1100)
def _():
    lanes = [('ブラウザ', 'pc', BLUE), ('サーバー（auth.ts）', 'server', GREEN_TEXT), ('GitHub', 'globe', DARK)]
    steps = [('msg', 0, 1, '① /api/auth/login を開く', '', BLUE),
             ('msg', 1, 0, 'state を Cookie に入れて移動させる', '', GREEN_TEXT),
             ('msg', 0, 2, 'ログインして、許可する', '', BLUE),
             ('msg', 2, 0, '② code と state を付けて、/api/auth/callback に戻す', '', DARK),
             ('msg', 0, 1, 'code・state と、Cookie の state', '', BLUE),
             ('note', 1, 'state が同じか確かめる', RED),
             ('msg', 1, 2, '③ code をトークンに引きかえる', '', GREEN_TEXT),
             ('msg', 1, 2, '④ トークンで、だれなのかを聞く', '', GREEN_TEXT),
             ('note', 1, '⑤ 利用者とセッションを<br>D1 に保存する', GREEN),
             ('msg', 1, 0, 'セッション ID を Cookie で渡す', '', GREEN_TEXT)]
    return f'<div class="title">GitHub でログインする流れ</div>{seq(lanes, steps, 1030, lane_w=270, row_h=58)}'


if __name__ == '__main__':
    render(sys.argv[1:] or None)
