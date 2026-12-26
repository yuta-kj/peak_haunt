# 2026-12-26 P3 実装まとめ

## 概要

2026年12月26日に、P3（RAG・拡張機能・運用準備）のタスクを実装しました。

主な成果は、埋め込みプロバイダー、pgvector、類似記録検索、OpenAIプロバイダー、OllamaのCompose統合、CI、バックアップ資料、本番デプロイ資料です。

---

## 実装内容

### 1. 埋め込みプロバイダー

埋め込み処理を抽象化し、以下を実装しました。

- `EmbeddingProvider` 抽象インターフェース
- Hugging Face Sentence Transformersプロバイダー
- 埋め込み無効化モード
- プロバイダー選択ファクトリ
- 埋め込み生成のタイムアウト・例外処理

既定モデル:

```text
sentence-transformers/all-MiniLM-L6-v2
```

埋め込みベクトルは384次元です。

主要ファイル:

- [base.py](/C:/Users/kinjo/my_projects/my_apps/peak_haunt/backend/app/providers/base.py)
- [huggingface.py](/C:/Users/kinjo/my_projects/my_apps/peak_haunt/backend/app/providers/huggingface.py)
- [config.py](/C:/Users/kinjo/my_projects/my_apps/peak_haunt/backend/app/config.py)

---

### 2. OpenAI LLMプロバイダー

OpenAI Chat Completions互換プロバイダーを追加しました。

対応設定:

- `LLM_PROVIDER=openai`
- `OPENAI_API_KEY`
- `OPENAI_MODEL`
- `OPENAI_BASE_URL`

既定モデルは `gpt-4o-mini`です。

主要ファイル:

- [openai.py](/C:/Users/kinjo/my_projects/my_apps/peak_haunt/backend/app/providers/openai.py)

---

### 3. pgvector対応

トレーニング記録へ埋め込みベクトルを保存できるようにしました。

実装内容:

- `training_logs.embedding` カラムを追加
- ベクトル次元を384に設定
- `vector`拡張の自動有効化
- コサイン距離用HNSWインデックスを追加
- 記録作成時に埋め込みを生成
- 記録更新時に埋め込みを再生成

マイグレーション:

- `20261226_0005_training_log_embeddings.py`
- `20261226_0006_training_embedding_index.py`

主要ファイル:

- [models.py](/C:/Users/kinjo/my_projects/my_apps/peak_haunt/backend/app/db/models.py)
- [20261226_0005_training_log_embeddings.py](/C:/Users/kinjo/my_projects/my_apps/peak_haunt/backend/migrations/versions/20261226_0005_training_log_embeddings.py)
- [20261226_0006_training_embedding_index.py](/C:/Users/kinjo/my_projects/my_apps/peak_haunt/backend/migrations/versions/20261226_0006_training_embedding_index.py)

---

### 4. 類似記録検索とRAGプロンプト

推奨生成時に次の処理を追加しました。

1. ユーザーの直近トレーニング記録を取得
2. 記録を埋め込みベクトルへ変換
3. 同一プロフィール内で類似記録を検索
4. 類似記録と直近記録を統合
5. 統合した内容をLLMへ送信
6. 推奨履歴へプロバイダー・モデルを保存

設定可能項目:

- `RAG_SEARCH_LIMIT`
- `RAG_DISTANCE_THRESHOLD`

主要ファイル:

- [chat.py](/C:/Users/kinjo/my_projects/my_apps/peak_haunt/backend/app/api/routes/chat.py)

---

### 5. OllamaのDocker Compose統合

OllamaをCompose内の専用サービスへ追加しました。

- `ollama`サービス
- Ollama永続ボリューム
- モデル初期ダウンロード用`ollama-init`
- Ollamaヘルスチェック
- APIからの内部通信先を`http://ollama:11434`へ変更

Compose起動時に`OLLAMA_MODEL`で指定されたモデルをプルします。

主要ファイル:

- [docker-compose.yml](/C:/Users/kinjo/my_projects/my_apps/peak_haunt/docker-compose.yml)

---

### 6. 未使用ファイルルーターの整理

内容がない`files.py`ルーターを削除し、FastAPIへのルーター登録も除外しました。

ファイルアップロード機能は今回のMVP要件では不要と判断しました。

---

### 7. Docker本番モード

フロントエンドDockerfileを本番ビルド構成へ更新しました。

- 依存関係インストールステージ
- Next.jsビルドステージ
- 本番実行ステージ
- `npm run start`で起動

主要ファイル:

- [frontend/Dockerfile](/C:/Users/kinjo/my_projects/my_apps/peak_haunt/frontend/Dockerfile)

---

### 8. CI/CD基盤

GitHub ActionsのCIを追加しました。

バックエンド:

- Python 3.11セットアップ
- Poetryインストール
- pytest実行

フロントエンド:

- Node.js 18セットアップ
- npm依存関係インストール
- Vitest実行
- Playwrightブラウザインストール
- Playwrightテスト実行
- Next.jsビルド

主要ファイル:

- [ci.yml](/C:/Users/kinjo/my_projects/my_apps/peak_haunt/.github/workflows/ci.yml)

---

### 9. バックアップ・運用資料

以下の資料を追加しました。

- セットアップガイド
- プロバイダー切り替えガイド
- PostgreSQLバックアップ・リストア手順
- RAG品質評価基準
- 埋め込みベンチマークスクリプト
- 本番デプロイ設計

主要ファイル:

- [SETUP.md](/C:/Users/kinjo/my_projects/my_apps/peak_haunt/docs/SETUP.md)
- [PROVIDER_SWITCH.md](/C:/Users/kinjo/my_projects/my_apps/peak_haunt/docs/PROVIDER_SWITCH.md)
- [BACKUP_RESTORE.md](/C:/Users/kinjo/my_projects/my_apps/peak_haunt/docs/BACKUP_RESTORE.md)
- [RAG_EVALUATION.md](/C:/Users/kinjo/my_projects/my_apps/peak_haunt/docs/RAG_EVALUATION.md)
- [DEPLOYMENT.md](/C:/Users/kinjo/my_projects/my_apps/peak_haunt/docs/DEPLOYMENT.md)
- [rag_benchmark.py](/C:/Users/kinjo/my_projects/my_apps/peak_haunt/backend/utils/rag_benchmark.py)

---

### 10. ログとヘルスチェック

FastAPIへ構造化リクエストログを追加しました。

記録項目:

- HTTPメソッド
- パス
- ステータスコード
- 処理時間

ヘルスチェックは次の2経路へ対応しました。

- `/health`
- `/api/v1/health`

---

## 依存関係の追加

バックエンドへ次のパッケージを追加しました。

- `pgvector`
- `sentence-transformers`
- OpenAI用の追加SDKは導入せず、既存の`httpx`でAPIを呼び出す構成

Poetryロックファイルも更新しました。

---

## 設定項目

`.env.example`へ次の設定を追加しました。

```text
OLLAMA_BASE_URL
OLLAMA_MODEL
LLM_PROVIDER
OPENAI_API_KEY
OPENAI_MODEL
EMBEDDING_PROVIDER
HF_MODEL_NAME
RAG_SEARCH_LIMIT
RAG_DISTANCE_THRESHOLD
```

埋め込みを無効化する場合は次を設定します。

```text
EMBEDDING_PROVIDER=none
```

---

## 検証結果

実行した検証と結果は次のとおりです。

| 検証項目 | 結果 |
|---|---|
| バックエンドpytest | 24件成功 |
| Vitest | 6件成功 |
| Playwright E2E | 5件成功 |
| Next.js本番ビルド | 成功 |
| Docker Compose設定検証 | 成功 |
| Poetryロック検証 | 成功 |
| Python構文検証 | 成功 |
| マイグレーション履歴 | 0001〜0006まで接続 |
| マイグレーションSQL生成 | 成功 |

埋め込み無効モードでは、ベンチマーク結果は次のとおりでした。

- サンプル数: 3
- 埋め込み次元: 0
- 平均生成時間: 0秒相当

これは`EMBEDDING_PROVIDER=none`のためベクトルを生成していない正常な状態です。

---

## 未検証項目

Dockerデーモンが停止していたため、次は実環境での確認が必要です。

- PostgreSQLへ`vector`拡張を適用
- 0005〜0006マイグレーションを実DBへ適用
- HNSWインデックスを実DBへ作成
- Ollamaコンテナへモデルをダウンロード
- Hugging Face埋め込みモデルのダウンロード
- 類似記録検索の実データ検証
- RAG推奨品質の実LLM評価

---

## P3完了判定

P3のタスク一覧は未完了項目なしの状態です。

残る主な作業は、P3で追加した機能を実環境へ展開し、実DB・実LLM・実埋め込みモデルで検証することです。
