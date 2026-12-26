# Peak Haunt 実装変更資料

作成日: 2026-12-25

本資料は、P0〜P2および以降の認証セキュリティ強化で実施した改修内容と検証結果をまとめたものです。

---

## 1. 対象範囲

対象は次の領域です。

- データベースマイグレーション
- 外部キー制約とデータ所有関係
- JWT認証
- HttpOnly Cookie認証
- リフレッシュトークン
- プロフィール・トレーニング・推奨機能
- フロントエンド画面
- パスワード変更・リセット・アカウント削除
- 自動テスト・E2Eテスト基盤
- Docker ComposeとAPIドキュメント

---

## 2. P0: データ整合性と認証基盤

### 2.1 Alembicマイグレーション

- Alembicをバックエンドへ導入
- 非同期SQLAlchemyに対応したマイグレーション環境を構築
- 初期テーブルを作成するマイグレーションを追加
- 推奨履歴テーブルを追加するマイグレーションを追加
- パスワードリセットテーブルを追加するマイグレーションを追加
- リフレッシュトークンテーブルを追加するマイグレーションを追加
- Docker ComposeのAPI起動時にマイグレーションを適用
- PostgreSQLのヘルスチェック後にAPIを起動する設定を追加

主なマイグレーション:

1. `20261225_0001`: プロフィール、ユーザー、トレーニング記録、所有関係
2. `20261225_0002`: 推奨履歴
3. `20261225_0003`: パスワードリセットトークン
4. `20261225_0004`: リフレッシュトークン

### 2.2 外部キー制約

次のリレーションへ外部キー制約を追加しました。

- `training_logs.profile_id` → `profiles.id`
- `profile_ownerships.profile_id` → `profiles.id`
- `profile_ownerships.user_id` → `users.id`
- `recommendation_histories.profile_id` → `profiles.id`
- `password_reset_tokens.user_id` → `users.id`
- `refresh_tokens.user_id` → `users.id`

関連テーブルは、親レコード削除時に子レコードも削除される `ON DELETE CASCADE` を採用しています。

また、検索用の次のインデックスを追加しました。

- `training_logs.profile_id`
- `profile_ownerships.user_id`
- `recommendation_histories.profile_id`
- `password_reset_tokens.user_id`
- `refresh_tokens.user_id`

---

## 3. 認証機能

### 3.1 JWTとHttpOnly Cookie

メールアドレスとパスワードによる認証を実装しました。

- 登録
- ログイン
- 現在のユーザー取得
- パスワード変更
- パスワードリセット要求
- パスワードリセット確定
- アカウント削除
- ログアウト
- アクセストークン更新

アクセストークンとリフレッシュトークンは、ブラウザの `localStorage`ではなくHttpOnly Cookieで管理します。

Cookie属性:

- アクセストークン:
  - `HttpOnly`
  - 本番環境で `Secure`
  - `SameSite=Lax`
- リフレッシュトークン:
  - `HttpOnly`
  - 本番環境で `Secure`
  - `SameSite=Lax`
  - `/api/v1/auth`配下へ限定

開発環境ではJWT秘密鍵が未設定でも起動しますが、本番環境では `JWT_SECRET_KEY` の設定が必須です。

### 3.2 リフレッシュトークン

リフレッシュトークンは次の仕組みで管理します。

- トークン本体ではなくSHA-256ハッシュをDBへ保存
- 有効期限を設定
- 使用時に旧トークンを失効
- 新しいリフレッシュトークンへローテーション
- ログアウト時に失効

既存のBearerヘッダーも互換用途として利用可能です。

### 3.3 パスワード保護

- PBKDF2-SHA256でパスワードをハッシュ化
- 310,000回の反復処理を使用
- ソルトをランダム生成
- パスワードリセットトークン本体ではなくハッシュを保存
- リセットトークンに有効期限を設定
- 使用済みトークンを再利用不可に設定

### 3.4 レート制限

ログイン・登録・パスワードリセット要求に簡易レート制限を実装しました。

環境変数:

- `AUTH_RATE_LIMIT_REQUESTS`
- `AUTH_RATE_LIMIT_WINDOW_SECONDS`

制限超過時は `429 Too Many Requests` を返します。

### 3.5 メールアドレス検証

登録・ログイン・パスワードリセットでメールアドレスを正規化し、形式を検証します。

- 前後の空白を除去
- 小文字へ正規化
- 最大255文字へ制限
- ドメイン形式を正規表現で検証

---

## 4. P1: MVP画面とAPI

### 4.1 プロフィール機能

実装済みAPI:

- `GET /api/v1/profiles`
- `POST /api/v1/profiles`
- `GET /api/v1/profiles/{profile_id}`
- `PUT /api/v1/profiles/{profile_id}`
- `DELETE /api/v1/profiles/{profile_id}`

フロントエンド:

- プロフィール一覧
- プロフィール登録
- プロフィール編集
- プロフィール削除
- 削除確認
- ローディング・エラー・空データ表示

ログインユーザー以外のプロフィールへのアクセスは所有権チェックとテストで確認できます。

### 4.2 トレーニング記録機能

実装済みAPI:

- `POST /api/v1/training-logs`
- `GET /api/v1/training-logs/{profile_id}`
- `PUT /api/v1/training-logs/{log_id}`
- `DELETE /api/v1/training-logs/{log_id}`

フロントエンド:

- `/training`
- プロフィール選択
- 程目、セット数、レップ数、重量、メモの登録
- 記録一覧
- 記録編集
- 記録削除
- ローディング・エラー・空データ表示

### 4.3 推奨機能

実装済みAPI:

- `POST /api/v1/recommend`
- `GET /api/v1/recommendations/{profile_id}`

推奨生成時は次を実行します。

1. プロフィール所有権を検証
2. 直近のトレーニング記録を取得
3. Ollamaへプロンプトを送信
4. 推奨結果を履歴へ保存
5. 推奨結果と履歴を返却

推奨履歴には次の情報を保存します。

- プロフィールID
- プロンプト
- 推奨結果
- プロバイダー
- モデル
- 作成日時

フロントエンドでは `/recommend` からプロフィールを選択し、推奨生成と履歴確認を行えます。

### 4.4 認証導線

- 未認証時は保護ページからログインへリダイレクト
- 認証済み時はログイン・登録ページからプロフィールへリダイレクト
- 共通ナビゲーションへログイン状態を反映
- `401`発生時にリフレッシュを試行
- リフレッシュ失敗時にログインへ遷移
- `/account`でパスワード変更・アカウント削除が可能

---

## 5. P2: セキュリティと品質

### 5.1 アカウント管理

実装済み:

- パスワード変更
- パスワードリセット要求
- パスワードリセット確定
- アカウント削除
- アカウント設定画面

パスワードリセット要求には、開発用コンソール出力またはSMTP送信プロバイダーを接続できます。

開発環境ではレスポンスにリセットトークンを含めます。本番環境では開発用トークンは返さず、メール送信後に実行する設計です。

### 5.2 API仕様

- FastAPIのSwagger UIを利用可能
- JWT/Bearer認証スキーマをOpenAPIへ定義
- READMEへ登録・ログイン・Cookie利用・リフレッシュ・ログアウトの例を追加
- Docker Composeと環境変数の利用例を整備

### 5.3 メール送信基盤

パスワードリセット用のメール送信基盤として、次を実装しました。

- `EmailProvider` 抽象インターフェース
- 開発用コンソールプロバイダー
- SMTPプロバイダー
- 本番環境での非同期メール送信
- SMTP送信失敗時の `503` 応答

SMTP設定は `EMAIL_PROVIDER=smtp` と各 `SMTP_*` 環境変数で指定します。

### 5.4 テスト基盤

バックエンド:

- pytest
- pytest-asyncio
- メモリ内SQLiteによる分離テストデータベース
- 認証・所有権・プロフィール・トレーニング・推奨・マイグレーションテスト

フロントエンド:

- Vitest
- jsdom
- Testing Library
- 認証ヘルパーのテスト

E2E:

- Playwright
- Chromium
- トップページの主要リンク確認
- 未認証時のプロフィールページリダイレクト確認

---

## 6. フロントエンドテストツール

追加したnpmスクリプト:

```bash
npm test
npm run test:e2e
```

テスト設定:

- Vitest: `vitest.config.ts`
- Vitestセットアップ: `vitest.setup.ts`
- Playwright: `playwright.config.ts`
- E2Eテスト: `e2e/auth.spec.ts`

Playwrightスモークテストは、実ブラウザを起動し、次を確認します。

- トップページに「ログイン」「新規登録」リンクが表示される
- 未認証で `/profile`へアクセスすると `/login`へリダイレクトされる
- 新規登録後にプロフィールを登録できる
- ログイン後にトレーニング記録を登録できる
- ナビゲーションからログアウトできる

---

## 7. 主要な環境変数

バックエンドで追加・利用した環境変数:

- `ENVIRONMENT`
- `JWT_SECRET_KEY`
- `JWT_EXPIRE_MINUTES`
- `REFRESH_TOKEN_EXPIRE_DAYS`
- `AUTH_RATE_LIMIT_REQUESTS`
- `AUTH_RATE_LIMIT_WINDOW_SECONDS`
- `DATABASE_URL`
- `OLLAMA_BASE_URL`
- `OLLAMA_MODEL`
- `LLM_PROVIDER`

開発環境では `ENVIRONMENT=development` を設定します。本番環境では `ENVIRONMENT=production` と本番用の `JWT_SECRET_KEY` を設定してください。

---

## 8. 変更ファイルの主要一覧

バックエンド:

- `backend/app/api/routes/auth.py`
- `backend/app/api/routes/profile.py`
- `backend/app/api/routes/tasks.py`
- `backend/app/api/routes/chat.py`
- `backend/app/db/models.py`
- `backend/app/schemas/profile.py`
- `backend/app/schemas/training.py`
- `backend/main.py`
- `backend/migrations/versions/`
- `backend/tests/test_auth.py`
- `backend/tests/test_migrations.py`

フロントエンド:

- `frontend/app/profile/page.tsx`
- `frontend/app/training/page.tsx`
- `frontend/app/recommend/page.tsx`
- `frontend/app/account/page.tsx`
- `frontend/app/login/page.tsx`
- `frontend/app/register/page.tsx`
- `frontend/components/AuthGate.tsx`
- `frontend/components/AppNavigation.tsx`
- `frontend/lib/auth.ts`
- `frontend/lib/auth.test.tsx`
- `frontend/e2e/auth.spec.ts`

運用・ドキュメント:

- `docker-compose.yml`
- `.env.example`
- `README.md`
- `my_dir/IMPLEMENTATION_TASKS.md`

---

## 9. 検証結果

実行した検証と結果は次のとおりです。

- バックエンドpytest: 20件成功
- Vitest: 6件成功
- Playwrightスモークテスト: 5件成功
- Next.js本番ビルド: 成功
- Alembicマイグレーション履歴: 0001〜0004まで接続
- マイグレーションSQL生成: 成功
- Docker Compose設定検証: 成功
- Poetryロック整合性: 成功

---

## 10. 現在の未解決項目

今回の資料化対象時点で、P2の未完了項目は解消されています。残るのは主にP3以降です。

- 埋め込みプロバイダーの抽象化
- pgvectorを利用したRAG検索
- Ollama以外のLLMプロバイダー対応
- 本番CI/CD・監視・デプロイ環境

---

## 11. 主要な設計判断

### 11.1 Cookie方式

アクセストークンをJavaScriptから直接参照しないCookie方式を採用しています。これにより、ブラウザ側スクリプトからのトークン読み取りリスクを低減しています。

### 11.2 トークンローテーション

リフレッシュトークンは再利用ごとに失効させ、新しいトークンへ交換する方式です。リフレッシュトークン漏洩時でも再利用を検知しやすい構成です。

### 11.3 所有権モデル

プロフィールは `profile_ownerships` を介してユーザーへ紐付けます。プロフィール、トレーニング記録、推奨履歴への操作は所有ユーザーを確認します。

### 11.4 マイグレーション方式

FastAPI起動時の `create_all()` を正本から除外し、Alembicによるスキーマ管理へ移行しました。既存テーブルとの互換性も考慮した初期マイグレーション構成です。
