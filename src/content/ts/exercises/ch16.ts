import type { Exercise } from '../../types';

const exercises: Exercise[] = [
  {
    id: 'ch16-1',
    title: 'interface を定義する',
    kind: 'type',
    prompt: `商品を表す interface \`Product\` を定義しましょう。\`Product\` は次のものを持ちます。

- \`name\`：商品名（文字列）
- \`price\`：価格（数値）
- \`label()\`：表示用の文字列を返すメソッド（引数なし、戻り値は文字列）

正しく定義できると、次のように出力されます。

\`\`\`
ノート（150円）
\`\`\``,
    initial: `interface Product {
  // ここに書こう
}

const notebook: Product = {
  name: "ノート",
  price: 150,
  label() {
    return \`\${this.name}（\${this.price}円）\`;
  },
};

console.log(notebook.label());
`,
    solution: `interface Product {
  name: string;
  price: number;
  label(): string;
}

const notebook: Product = {
  name: "ノート",
  price: 150,
  label() {
    return \`\${this.name}（\${this.price}円）\`;
  },
};

console.log(notebook.label());
`,
    typeTests: `__expectType<__Equal<Product["name"], string>>();
__expectType<__Equal<Product["price"], number>>();
__expectType<__Equal<ReturnType<Product["label"]>, string>>();
__expectType<__Equal<Parameters<Product["label"]>, []>>();`,
    expectedOutput: 'ノート（150円）',
    hints: [
      'interface には、「どんなプロパティとメソッドを持つか」だけを書きます。中身は書きません。',
      'プロパティは `名前: 型;`、メソッドは `名前(引数): 戻り値の型;` と書きます。',
      '`interface Product { name: ＿＿; price: ＿＿; label(): ＿＿; }` の形です。',
    ],
  },
  {
    id: 'ch16-2',
    title: 'カウンターのクラス',
    kind: 'function',
    prompt: `次の機能を持つクラス \`Counter\` を完成させましょう。

- \`count\`：現在の値（最初は \`0\`）
- \`increment()\`：\`count\` を1増やす
- \`decrement()\`：\`count\` を1減らす。ただし \`0\` より小さくはしない
- \`reset()\`：\`count\` を \`0\` に戻す`,
    initial: `class Counter {
  count: number = 0;

  increment(): void {
    // ここを書こう
  }

  decrement(): void {
    // ここを書こう
  }

  reset(): void {
    // ここを書こう
  }
}

const c = new Counter();
c.increment();
c.increment();
console.log(c.count);
`,
    solution: `class Counter {
  count: number = 0;

  increment(): void {
    this.count++;
  }

  decrement(): void {
    if (this.count > 0) {
      this.count--;
    }
  }

  reset(): void {
    this.count = 0;
  }
}

const c = new Counter();
c.increment();
c.increment();
console.log(c.count);
`,
    tests: [
      { expr: '(() => { const c = new Counter(); c.increment(); c.increment(); return c.count; })()', expected: '2' },
      { expr: '(() => { const c = new Counter(); c.increment(); c.decrement(); c.decrement(); return c.count; })()', expected: '0' },
      { expr: '(() => { const c = new Counter(); c.increment(); c.increment(); c.reset(); return c.count; })()', expected: '0' },
      { expr: '(() => { const c = new Counter(); for (let i = 0; i < 5; i++) c.increment(); c.decrement(); return c.count; })()', expected: '4' },
    ],
    hints: ['メソッドの中では `this.count` でプロパティを読み書きします。', '`decrement` では、`this.count > 0` のときだけ1減らします。'],
  },
  {
    id: 'ch16-3',
    title: 'interface を満たすクラスを書く',
    kind: 'function',
    prompt: `interface \`Shape\` を満たすクラス \`Rectangle\` を完成させましょう。

- \`new Rectangle(幅, 高さ)\` でインスタンスを作れる
- \`name\` は \`"長方形"\`
- \`area()\` は面積（\`幅 * 高さ\`）を返す
- \`perimeter()\` は周りの長さ（\`(幅 + 高さ) * 2\`）を返す`,
    initial: `interface Shape {
  name: string;
  area(): number;
  perimeter(): number;
}

class Rectangle implements Shape {
  // ここに書こう
}

const r = new Rectangle(3, 4);
console.log(r.name, r.area(), r.perimeter());
`,
    solution: `interface Shape {
  name: string;
  area(): number;
  perimeter(): number;
}

class Rectangle implements Shape {
  name: string = "長方形";

  constructor(private width: number, private height: number) {}

  area(): number {
    return this.width * this.height;
  }

  perimeter(): number {
    return (this.width + this.height) * 2;
  }
}

const r = new Rectangle(3, 4);
console.log(r.name, r.area(), r.perimeter());
`,
    tests: [
      { expr: 'new Rectangle(3, 4).name', expected: '"長方形"' },
      { expr: 'new Rectangle(3, 4).area()', expected: '12' },
      { expr: 'new Rectangle(3, 4).perimeter()', expected: '14' },
      { expr: 'new Rectangle(10, 1).area()', expected: '10' },
    ],
    hints: [
      '幅と高さは、`new Rectangle(3, 4)` のときに受け取って、メソッドの中で使えるように覚えておきます。',
      '`constructor(private x: number) {}` のように書くと、受け取った値をそのままプロパティにできます。',
      '`area()` と `perimeter()` の中では、`this.＿＿` で覚えておいた値を取り出して計算します。',
    ],
  },
  {
    id: 'ch16-4',
    title: '残高を守る銀行口座',
    kind: 'function',
    advanced: true,
    prompt: `銀行口座のクラス \`BankAccount\` を書きましょう。

- \`new BankAccount(初期残高)\` でインスタンスを作れる
- 残高は \`private\` にして、外から直接書き換えられないようにする
- \`deposit(金額)\`：残高を増やす
- \`withdraw(金額)\`：残高が足りれば減らして \`true\` を返す。足りなければ何もせず \`false\` を返す
- \`getBalance()\`：残高を返す`,
    initial: `class BankAccount {
  // ここに書こう
}

const account = new BankAccount(1000);
account.deposit(500);
console.log(account.withdraw(2000));
console.log(account.getBalance());
`,
    solution: `class BankAccount {
  private balance: number;

  constructor(initial: number) {
    this.balance = initial;
  }

  deposit(amount: number): void {
    this.balance += amount;
  }

  withdraw(amount: number): boolean {
    if (amount > this.balance) {
      return false;
    }
    this.balance -= amount;
    return true;
  }

  getBalance(): number {
    return this.balance;
  }
}

const account = new BankAccount(1000);
account.deposit(500);
console.log(account.withdraw(2000));
console.log(account.getBalance());
`,
    tests: [
      { expr: 'new BankAccount(1000).getBalance()', expected: '1000' },
      { expr: '(() => { const a = new BankAccount(1000); a.deposit(500); return a.getBalance(); })()', expected: '1500' },
      { expr: '(() => { const a = new BankAccount(1000); return [a.withdraw(300), a.getBalance()]; })()', expected: '[true, 700]' },
      { expr: '(() => { const a = new BankAccount(100); return [a.withdraw(300), a.getBalance()]; })()', expected: '[false, 100]' },
    ],
    typeTests: `type __Keys = keyof BankAccount;
__expectType<__Equal<__Keys, "deposit" | "withdraw" | "getBalance">>();`,
    hints: [
      '`private balance: number;` を宣言し、コンストラクタで初期残高を入れます。',
      '`withdraw` では、`amount > this.balance` のときに `false` を返します。',
      '`private` なプロパティは `keyof BankAccount`（外から見えるプロパティ名）に含まれません。外から見えるのは3つのメソッドだけにしましょう。',
    ],
  },
];

export default exercises;
