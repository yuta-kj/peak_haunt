# セットアップガイド

## 必要環境

- Docker Desktop
- Docker Compose
- プロジェクト環境用の `.env`

## 起動

```bash
cp .env.example .env
docker compose up --build
```

ローカル公開ポートは必要に応じて変更できます。

```bash
FRONTEND_PORT=3000
API_PORT=8000
OLLAMA_PORT=11434
POSTGRES_PORT=5432
```

複数のフロントエンドURLを許可する場合は、`CORS_ORIGINS`をカンマ区切りで指定します。

```bash
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
```

起動後:

- Frontend: http://localhost:3000
- Backend: http://localhost:8000
- Swagger: http://localhost:8000/docs
- Health: http://localhost:8000/api/v1/health

## Ollama

Compose起動時に Ollama サービスと `ollama-init` が起動し、既定モデルをダウンロードします。

モデル変更:

```bash
OLLAMA_MODEL=llama3.2
```

埋め込みを有効にする場合:

```bash
EMBEDDING_PROVIDER=huggingface
HF_MODEL_NAME=sentence-transformers/all-MiniLM-L6-v2
RAG_SEARCH_LIMIT=5
RAG_DISTANCE_THRESHOLD=0.5
```

初回起動時は埋め込みモデルのダウンロードに時間がかかります。

OpenAIとRAG設定もCompose経由でAPIコンテナへ渡されます。

```bash
LLM_PROVIDER=openai
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini
OPENAI_BASE_URL=https://api.openai.com/v1
```

## ボリューム削除

PostgreSQLとOllamaのデータを含むボリュームを削除する場合:

```bash
docker compose down -v
```
