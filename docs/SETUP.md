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

ローカル開発では、FrontendはNext.js開発モード、BackendはUvicornリロードモードで動作します。`frontend/` または `backend/` 配下のコードを保存すると、コンテナ内へ自動反映されます。

依存関係を変更した場合のみ、再ビルドしてください。

```bash
docker compose up --build -d
```

ローカル公開ポートは必要に応じて変更できます。

```bash
FRONTEND_PORT=3001
API_PORT=8001
POSTGRES_PORT=5433
```

複数のフロントエンドURLを許可する場合は、`CORS_ORIGINS`をカンマ区切りで指定します。

```bash
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001,http://127.0.0.1:3001
```

起動後:

- Frontend: http://localhost:3001
- Backend: http://localhost:8001
- Swagger: http://localhost:8001/docs
- Health: http://localhost:8001/api/v1/health

## Ollama

ローカルホストで起動しているOllamaへ接続します。ComposeはOllamaコンテナを起動しません。

既定の接続先は次のとおりです。

```bash
OLLAMA_BASE_URL=http://host.docker.internal:11434
```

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

PostgreSQLのデータを含むComposeボリュームを削除する場合:

```bash
docker compose down -v
```
