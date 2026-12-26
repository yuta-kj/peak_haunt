# peak_haunt

筋トレアプリ向けのモノレポひな形です。  
以下の要件をベースに最小構成を作成しています。

- フロントエンド: React + Next.js
- バックエンド: FastAPI
- インフラ: サーバーレス設計 (AWS Lambda / API Gateway)
- DB: PostgreSQL + pgvector
- ローカル運用: Docker Compose
- 設計思想: Clean Architecture 風に `api`, `application`, `database` を分離

## 技術スタック

### Backend
- Python: 3.11以上
- フレームワーク: FastAPI
- パッケージ管理: Poetry

### Frontend
- フレームワーク: Next.js
- 言語: TypeScript

### 開発環境
- Docker Compose
- PostgreSQL + pgvector

### 品質管理
- Python Linting: ruff
- Python テスト: pytest
- TypeScript: strict モード設定


## ローカル起動

### 1. 必要環境

- Docker Desktop（Docker Compose を利用できる状態）
- Ollama（ローカルホストで起動）
- Git

推薦機能で Ollama を利用するため、Ollama を起動し、既定モデルを取得します。

```bash
ollama serve
ollama pull phi3:3.8b
```

Ollama が起動済みであれば、`ollama serve` は省略できます。別のモデルを使う場合は、`.env` の `OLLAMA_MODEL` を変更してください。

### 2. 環境変数を準備

リポジトリのルートでサンプルファイルをコピーします。

```bash
cp .env.example .env
```

既定では、次の公開ポートを使用します。

| サービス | ホスト側のURL / ポート |
| --- | --- |
| Frontend | http://localhost:3001 |
| Backend / Swagger UI | http://localhost:8001 / http://localhost:8001/docs |
| PostgreSQL | localhost:5433 |
| Ollama | http://localhost:11434 |

ポートを変更する場合は `.env` の `FRONTEND_PORT`、`API_PORT`、`POSTGRES_PORT` を変更します。`FRONTEND_PORT` を変更する場合は、`CORS_ORIGINS` に変更後のオリジンも含めてください。

### 3. 起動

初回は、イメージをビルドして起動します。

```bash
docker compose up --build
```

ローカル開発構成では、FrontendはNext.jsの開発モード、BackendはUvicornのリロードモードで起動します。ソースコードを保存すると、コンテナへ反映され、自動的に画面の更新またはAPIの再起動が行われます。コード変更時にComposeを再起動する必要はありません。

バックグラウンドで起動する場合は `-d` を付けます。

```bash
docker compose up --build -d
```

依存関係（`frontend/package.json` または `backend/pyproject.toml`）を変更した場合のみ、イメージを再ビルドします。

```bash
docker compose up --build -d
```

### 4. 起動確認

```bash
curl http://localhost:8001/api/v1/health
docker compose ps
```

起動後の各画面:

- Frontend: http://localhost:3001
- Backend: http://localhost:8001
- Swagger UI: http://localhost:8001/docs
- Health API: http://localhost:8001/api/v1/health

バックグラウンド起動時のログは次のコマンドで確認できます。

```bash
docker compose logs -f
```

### 5. 停止

コンテナを停止します。PostgreSQL のデータは保持されます。

```bash
docker compose down
```

PostgreSQL のデータも含めて初期化する場合は、次を実行します。

```bash
docker compose down -v
```

`CORS_ORIGINS`、OpenAI、埋め込み、RAG、レート制限の設定は Docker Compose 経由で API コンテナへ渡されます。Compose は Ollama コンテナを起動せず、ローカルホスト上の Ollama に接続します。

### トレーニング記録のCSV取り込み

トレーニング画面から、選択中のプロフィールへCSVを一括登録できます。CSVはUTF-8、2MB以下、1000件以内とし、次のヘッダーをこの順序で指定してください。

```csv
exercise,sets,reps,weight_kg,memo
スクワット,3,8,80,フォーム重視
ベンチプレス,4,10,60,"胸を大きく動かす"
```

`sets` と `reps` は1以上、`weight_kg` は0以上です。1行でも不正がある場合、ファイル全体を登録せず行番号付きのエラーを表示します。記録日時は取り込み日時になります。

## 補足

- この README の構成図は、現在のルート直下ディレクトリ構成に合わせて更新しています
- 現在のヘルスチェックは最小実装です。今後、トレーニング記録や推薦機能を `api` と `database` に拡張できます

## 認証

登録・ログインは次のエンドポイントを使用します。

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `GET /api/v1/auth/me`
- `PUT /api/v1/auth/password`
- `POST /api/v1/auth/password/reset/request`
- `POST /api/v1/auth/password/reset/confirm`
- `DELETE /api/v1/auth/me`

保護APIでは次のBearerヘッダーを送信します。

```http
Authorization: Bearer <access_token>
```

本番環境では `JWT_SECRET_KEY` の設定が必須です。開発環境では起動時に一時的な秘密鍵を生成しますが、再起動ごとに既存トークンは無効になります。

### API利用例

登録:

```bash
curl -c cookies.txt -X POST http://localhost:8001/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"secure-password"}'
```

認証Cookieを利用したプロフィール一覧:

```bash
curl -b cookies.txt http://localhost:8001/api/v1/profiles
```

リフレッシュトークンでアクセストークンを更新:

```bash
curl -b cookies.txt -c cookies.txt -X POST http://localhost:8001/api/v1/auth/refresh
```

ログアウト:

```bash
curl -b cookies.txt -c cookies.txt -X POST http://localhost:8001/api/v1/auth/logout
```

### トークン保存方式

アクセストークンとリフレッシュトークンは`HttpOnly` Cookieで管理します。ブラウザの`localStorage`は使用しません。本番ではCookieに`Secure`属性を付与し、`ENVIRONMENT=production`を設定してください。

### パスワードリセットメール

本番環境では、次のSMTP設定を環境変数で指定できます。

```bash
EMAIL_PROVIDER=smtp
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USERNAME=user@example.com
SMTP_PASSWORD=application-password
SMTP_SENDER=no-reply@example.com
SMTP_USE_TLS=true
SMTP_USE_SSL=false
```

開発環境では既定の `EMAIL_PROVIDER=console` が使用されます。本番環境でメール送信基盤を未設定にした場合、リセット要求時に `503` を返します。
