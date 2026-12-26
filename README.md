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

```bash
cp .env.example .env
docker compose up --build
```

起動後:

- Frontend: http://localhost:3000
- Backend: http://localhost:8000
- Health API: http://localhost:8000/api/v1/health

公開ポートは `FRONTEND_PORT`、`API_PORT`、`OLLAMA_PORT`、`POSTGRES_PORT` で変更できます。`CORS_ORIGINS`、OpenAI、埋め込み、RAG、レート制限の設定はDocker Compose経由でAPIへ渡されます。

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
curl -c cookies.txt -X POST http://localhost:8000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"secure-password"}'
```

認証Cookieを利用したプロフィール一覧:

```bash
curl -b cookies.txt http://localhost:8000/api/v1/profiles
```

リフレッシュトークンでアクセストークンを更新:

```bash
curl -b cookies.txt -c cookies.txt -X POST http://localhost:8000/api/v1/auth/refresh
```

ログアウト:

```bash
curl -b cookies.txt -c cookies.txt -X POST http://localhost:8000/api/v1/auth/logout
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
