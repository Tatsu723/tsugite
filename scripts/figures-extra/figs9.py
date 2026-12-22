"""ライセンスの章の図：ゆるやかなライセンスとコピーレフトの違い。"""
from base import *


@fig('x36-copyleft', 1160)
def _():
    def side(title, pill, lib, app_cls, app_note, head, body):
        return (f'<div class="card" style="flex:1;padding:18px 20px">'
                f'<div class="row" style="gap:10px;margin-bottom:14px"><span class="pill {pill}">{title}</span><span class="b">を入れて配る</span></div>'
                f'<div class="card {app_cls}" style="padding:12px 16px"><div class="small b" style="margin-bottom:8px">配るアプリ</div>'
                f'<div class="row" style="gap:12px"><div class="card white center" style="flex:1;padding:10px"><div class="b">自分のコード</div>'
                f'<div class="small">{app_note}</div></div><div class="b">＋</div>'
                f'<div class="card white center" style="flex:1;padding:10px"><div class="b">ライブラリ</div><div class="small">{lib}</div></div></div></div>'
                f'<div style="margin-top:14px"><div class="b">{head}</div><div class="small muted">{body}</div></div></div>')
    a = side('MIT のライブラリ', 'green', 'MIT のまま', 'white', '公開・非公開は自由',
             '著作権の表示とライセンスの文章を残す', '自分のコードのライセンスは、自分で決められる')
    b = side('GPL のライブラリ', 'blue', 'GPL', 'blue', 'GPL で公開する',
             'アプリ全体を GPL で公開する', '自分のコードにも、同じ条件が及ぶ')
    return f'<div class="title">ゆるやかなライセンスとコピーレフトの違い</div><div class="row" style="align-items:stretch;gap:24px">{a}{b}</div>'


if __name__ == '__main__':
    render(sys.argv[1:] or None)
