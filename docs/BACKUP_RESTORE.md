# PostgreSQLバックアップ・リストア

## ローカルDockerボリュームのバックアップ

```bash
docker compose exec db pg_dump -U postgres -d peak_haunt -Fc -f /tmp/peak_haunt.dump
docker compose cp db:/tmp/peak_haunt.dump ./peak_haunt.dump
```

## ローカルリストア

```bash
docker compose cp ./peak_haunt.dump db:/tmp/peak_haunt.dump
docker compose exec db pg_restore -U postgres -d peak_haunt --clean --if-exists /tmp/peak_haunt.dump
```

本番環境では、クラウドPostgreSQLの自動スナップショット、暗号化バックアップ、保持期間、定期リストア検証を使用してください。
