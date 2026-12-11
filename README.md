# English Note（英文ノート）

**A local-first English reading notebook with inline translations and annotations.**

[Open app](https://quirune.github.io/english-note/) · [日本語](#日本語)

## Overview

English Note lets readers add translations above English phrases and vocabulary or grammar notes below them. It keeps annotations aligned with the original text instead of separating the translation into another document.

## Motivation

I wanted a reading notebook that could keep English text, Japanese translations and individual vocabulary or grammar explanations together, while allowing me to edit and reuse the material for class.

## Features

- Select a word, phrase or passage and add upper and lower annotations.
- Edit, delete and reposition annotations; adjust the text size.
- Edit source text with annotation remapping and preservation of unmatched annotations.
- Add translations from structured JSON without replacing existing translations.
- Open individual notebooks or folders; browse file-backed and local notebooks in a unified dropdown.
- Automatic local saving, authorized file writing, recent notes and session restoration.
- Popup editing controls and a responsive reading layout.
- Print and save as PDF, using the reading view's annotation geometry and typography as the basis.
- Installable PWA with offline asset caching.

## Usage

1. Open a folder or an individual notebook JSON using **開く**, or create a new notebook from the menu.
2. Add English text through the source editor.
3. Select a phrase or click an existing annotation to edit it. Use the position-adjustment mode to reposition annotations.
4. Check the save indicator and use the save icon to write to a supported file location or download the notebook for manual replacement.
5. Choose print/PDF output from the menu to produce an annotated reading document.

The original notebook JSON format is retained, including `text`, `notes`, `orphans`, `draft`, `fileName`, `size` and `layoutVersion`. Individual notebooks can be opened on demand without importing an entire library.

## Implementation

Plain HTML, CSS and JavaScript. DOM Range measurements position annotations over the corresponding text, with collision handling and manual offsets. Source edits remap annotation ranges and preserve unmatched notes separately. Printing derives line and annotation positions from the reading layout at the print width.

IndexedDB stores local notebooks, recovery data and supported file handles. The File System Access API enables direct file writing in compatible browsers. A service worker caches application assets. No account, cloud API or separate backend is required.

## Development

```bash
git clone https://github.com/quirune/english-note.git
cd english-note
python3 -m http.server 8000
```

Open localhost:8000 in a browser. No build step or package installation is required. GitHub Pages publishes the root of the main branch.

## Limitations

Direct writing and folder access depend on browser support and permissions. On iPhone/iPad, saving may require downloading the JSON and replacing the original file manually. Changing a notebook's display name does not rename the underlying file. Print wrapping and pagination can differ from the screen layout. Offline use requires successful caching, and browser storage is not a permanent backup.

---

## 日本語

**英文の上に和訳、下に語彙・文法・補足を書き込める学習用ノート。**

[アプリを開く](https://quirune.github.io/english-note/)

### 開発のきっかけ

英文を読むときに、本文・和訳・単語や文法の補足を一つの画面にまとめ、対応する箇所を確認しながら学習できるノートが欲しいと考え、制作しました。

### 特徴・使い方

- 英文の任意の範囲を選択し、上下に注釈を追加。
- ポップアップで本文・注釈を編集。注釈の位置調整、削除、文字サイズ変更。
- 本文変更後の注釈位置再計算と、対応先を失った注釈の保持。
- 既存の和訳を残したまま、和訳データを一括追加。
- フォルダ・個別ファイルを開き、端末内ノートとまとめて選択。
- 自動保存、上書き保存、最近開いたノート、前回の復元。
- 編集時の文字・色・注釈配置を基にした印刷・PDF出力。
- PWA・オフライン対応。

### 技術・設計

HTML・CSS・JavaScriptを使用。DOM Rangeで英文の位置を測定し、注釈を配置します。IndexedDBによる端末内保存と、対応ブラウザでのファイル書き込みを組み合わせています。既存JSON形式を維持し、ビルド処理や独自サーバーは不要です。

### 制限

フォルダアクセスや直接上書きはブラウザの対応状況・権限に依存します。直接保存できない場合は、保存アイコンからJSONを書き出して手動で置き換えます。名前変更はノートの表示名に適用されます。印刷時は用紙幅に応じて改行やページ分割が変わる場合があります。今回の実機利用報告はありますが、全端末・全機能の検証結果は未掲載です。

## License & Attribution

No open-source license has been selected. Users retain responsibility for the rights to their own reading materials. No private notebook content is bundled with the application.
