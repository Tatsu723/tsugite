"""TypeScript編「データ型」の章の図：値の分類と、型は値の集まり。"""
import base
from base import *

base.OUT = Path(__file__).resolve().parents[2] / 'src/content/ts/figures'


@fig('ch25-value-kinds', 1100)
def _():
    def item(name, ex, note='', strong=True):
        return (f'<div class="card {"green" if strong else "white"}" style="padding:10px 14px;flex:1">'
                f'<div class="code b">{name}</div><div class="code small" style="margin-top:4px">{ex}</div>'
                f'<div class="small muted">{note}</div></div>')
    prim = (f'<div class="card" style="flex:1.45"><div class="row" style="gap:12px;margin-bottom:14px"><span class="pill green">プリミティブ</span>'
            f'<span class="b">それ以上分けられない、1つの値</span></div>'
            f'<div class="row" style="gap:12px;align-items:stretch">{item("number", "<span class=n>42</span>", "数値")}'
            f'{item("string", "<span class=s>&quot;猫&quot;</span>", "文字列")}{item("boolean", "<span class=k>true</span>", "真偽値")}</div>'
            f'<div class="row" style="gap:12px;margin-top:12px;align-items:stretch">{item("undefined", "<span class=k>undefined</span>", "", False)}'
            f'{item("null", "<span class=k>null</span>", "", False)}{item("bigint", "<span class=n>42n</span>", "", False)}{item("symbol", "Symbol()", "", False)}</div></div>')
    obj = (f'<div class="card" style="flex:1"><div class="row" style="gap:12px;margin-bottom:14px"><span class="pill">オブジェクト</span>'
           f'<span class="b">値をまとめたもの など</span></div><div class="col">'
           f'<div class="card white row" style="padding:10px 14px"><span class="b" style="width:120px">配列</span><span class="code">[<span class="n">72</span>, <span class="n">95</span>]</span></div>'
           f'<div class="card white row" style="padding:10px 14px"><span class="b" style="width:120px">オブジェクト</span><span class="code">{{ age: <span class="n">20</span> }}</span></div>'
           f'<div class="card white row" style="padding:10px 14px"><span class="b" style="width:120px">関数</span><span class="code">(n) =&gt; n * <span class="n">2</span></span></div></div></div>')
    return f'<div class="title">値は、プリミティブとオブジェクトの2つに分かれる</div><div class="row" style="align-items:stretch;gap:20px">{prim}{obj}</div>'


@fig('ch25-type-as-set', 1100)
def _():
    def box(name, inner, note):
        return (f'<div class="card green" style="flex:1;padding:16px 18px"><div class="code b" style="font-size:22px">{name}</div>'
                f'<div class="small muted" style="margin-bottom:12px">{note}</div>{inner}</div>')
    s = (f'<div class="code s" style="display:flex;gap:22px;margin-bottom:14px"><span>"猫"</span><span>"Hello"</span><span>""</span><span>…</span></div>'
         f'<div class="card blue" style="padding:10px 16px"><div class="code b k">"TypeScript" 型</div>'
         f'<div class="small muted">リテラル型：値は1つだけ</div><div class="code s" style="margin-top:6px">"TypeScript"</div></div>')
    n = '<div class="code n" style="display:flex;flex-wrap:wrap;gap:14px 24px"><span>0</span><span>42</span><span>-5</span><span>3.14</span><span>…</span></div>'
    b = '<div class="code k" style="display:flex;gap:24px"><span>true</span><span>false</span></div>'
    return (f'<div class="title">型は「値の集まり」</div><div class="row" style="align-items:stretch;gap:20px">'
            f'<div style="flex:1.5;display:flex">{box("string", s, "すべての文字列")}</div><div style="flex:1;display:flex">{box("number", n, "すべての数値")}</div>'
            f'<div style="flex:.9;display:flex">{box("boolean", b, "2つだけ")}</div></div>')


if __name__ == '__main__':
    render(sys.argv[1:] or None)
