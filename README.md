# NAGOMI Brand 仕入れ利益計算

[通常画面](docs/previews/desktop.png) ・ [コンパクト](docs/previews/compact.png) ・ [スマートフォン](docs/previews/mobile.png)

1. 仕入れ先を選び、費用設定で発送送料、仕入れ送料、梱包費、入札単位などを確認。費用負担なしは0を入力。初期の1円刻みは試算用。
2. 商品税区分とプランを確認し、予想販売価格を入力。落札価格が空でも入札上限を表示。提示価格を落札予定価格に入力すると採算を確認できます。
3. 変更は自動保存。商品限定の設定は変更前に「この商品だけ」を押します。次の商品、仕入れ先の切替、解除、再読込で一時変更は消えます。
4. 旧版と同じブラウザ・オリジンで旧設定を読み込みます。送料に梱包費を含めていた場合に備え、移行済み送料は合算のまま扱います。再設定時は重複に注意してください。

[料金と未確認事項](docs/fee-sources.md) ・ [計算仕様](docs/calculation-spec.md)

## GitHub Pages
変更を公開対象ブランチ（例 main）に反映し、Settings → Pages → Build and deployment → Deploy from a branch でそのブランチと /(root) を選択して Save。配布ZIPから設置する場合は展開後の内容を配置します。ビルド・サーバー側処理は不要です。

初回はHTTPSでオンラインのまま読み込みます。iPhoneではSafariの共有メニューから「ホーム画面に追加」。更新時は sw.js の CACHE を更新し、新規ファイルを ASSETS に追加します。更新を取得した後、すべてのアプリ画面とタブを閉じて再起動します。オフライン中は前回取得した料金仕様が使われます。

## 開発・検証
リポジトリ直下で実行します。ローカル起動は README.txt を参照。

- Node.js 24 で `node --test tests/*.mjs`。価格帯別探索を独立した総当たりと比較します。
- Python 3、Playwright、Chromium がある環境で `python3 tests/browser.py`。一時HTTPサーバーを自動起動します。画像更新は `python3 tests/browser.py docs/previews`。
- 市場追加は js/auctions の各モジュールを参考に registry.js に登録し、初期値、画面の選択条件、テスト、料金資料、キャッシュ一覧を更新してください。

公開用ZIPからの更新検証は旧コミット 634ee8b がある環境で `python3 tests/upgrade.py` を実行します。旧版タブの入力内容を保護するため強制再読み込みはしません。更新後はオンラインで再読み込みしてください。
