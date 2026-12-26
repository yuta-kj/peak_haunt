# 本番デプロイ設計

## 推奨構成

- Frontend: CDNまたはコンテナホスティング
- Backend: ECS/FargateまたはCloud Run相当のコンテナ基盤
- Database: 管理PostgreSQL + pgvector対応インスタンス
- LLM: 専用OllamaホストまたはOpenAI API
- Secret: AWS Secrets Managerまたはクラウドシークレット管理

## AWS案

- FrontendをS3 + CloudFrontへ配置
- FastAPIをECS/Fargateへ配置
- RDS PostgreSQLへpgvector拡張を適用
- API GatewayまたはApplication Load Balancerで公開
- OllamaはEC2/GPUインスタンスか、API互換のマネージドLLMへ切替
- Secrets ManagerでJWT、DB、OpenAIキーを管理
- CloudWatch Logs/Metrics/Alarmsで監視

## データベースバックアップ

- 自動スナップショットを有効化
- 日次バックアップと保持期間を設定
- 定期リストア検証を実施
- Alembicでスキーマ変更を管理

## 必須設定

```bash
ENVIRONMENT=production
JWT_SECRET_KEY=<十分にランダムな秘密鍵>
DATABASE_URL=<PostgreSQL接続文字列>
LLM_PROVIDER=openai
OPENAI_API_KEY=<秘密管理システムから注入>
EMBEDDING_PROVIDER=huggingface
```
