# 常時稼働サーバー移行

Windows、Linux、またはNAS上にNode.jsが不要なDockerホストを用意します。

## 認証・閲覧権限の初期設定

このアプリは認証設定なしでは起動しません。`.env.example`を`.env`へコピーし、次を設定してください。`.env`には秘密情報と権限設定が入るため、Gitへ登録・共有しないでください。

1. `node scripts\hash-password.mjs`を実行し、管理者と職員それぞれのパスワードハッシュを作成します（ASCII文字で12文字以上）。
2. `AUTH_SESSION_SECRET`に、`node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`で生成した値を設定します。
3. `AUTH_USERS_JSON`にアカウントを設定します。例:

```json
[
  {"username":"admin","passwordHash":"scrypt$<salt>$<hash>","role":"admin","documentIds":["*"],"departments":[],"categories":[]},
  {"username":"staff-a","passwordHash":"scrypt$<salt>$<hash>","role":"staff","documentIds":["文書ID"],"departments":["保健室"],"categories":["保健・安全"]}
]
```

`.env`には`AUTH_USERS_JSON='[{"username":"admin","passwordHash":"scrypt$実際のsalt$実際のhash","role":"admin","documentIds":["*"],"departments":[],"categories":[]},{"username":"staff-a","passwordHash":"scrypt$実際のsalt$実際のhash","role":"staff","documentIds":["文書ID"],"departments":["保健室"],"categories":["保健・安全"]}]'`のように1行で設定します。各パスワードハッシュの値は、生成スクリプトが表示した完全な値へ置き換えてください。

`staff`の閲覧権限は`documentIds`、`departments`、`categories`のいずれかに一致する文書の集合（OR）です。空のリストだけなら文書は閲覧できません。値は文書データと完全一致させ、必要最小限にしてください。`*`を使えるのは`admin`だけです。管理者は全書類と設定機能にアクセスできます。通常職員は許可された書類の閲覧・検索・AI質問のみ可能です。権限変更・アカウント追加は`.env`を更新してコンテナを再起動してください。

`AUTH_COOKIE_SECURE=true`のため、**HTTPSを終端するリバースプロキシ経由でのみ公開**してください。アプリのポート3000はホストのループバックにのみバインドされます。TLSなしで公開する場合はログイン情報が保護されません。学校のLAN内でもHTTPでの運用は避けてください。

## 起動

```powershell
Copy-Item .env.example .env
# Edit .env and set AUTH_SESSION_SECRET and AUTH_USERS_JSON before starting.
docker compose up -d --build
```

HTTPSリバースプロキシのURL（例: `https://school.example.jp`）をブラウザで開きます。

## Ollamaの外部公開

Docker構成ではOllamaはコンテナ内ネットワークから利用されます。LANの職員PCへOllamaを直接公開する必要はありません。

最初の起動では`gemma4:12b`を約8GBダウンロードします。推論サーバーの推奨スペックは、RAM 32GB、8〜12コア以上のCPUまたはVRAM 12〜16GB以上のNVIDIA GPU、SSDで空き容量30GB以上です。最低構成はRAM 16GBと6〜8コアCPUですが、CPU推論では長い処理に数分以上かかる場合があります。

推論タイムアウトは標準で`600000`ミリ秒（10分）に設定します。大量文書やスキャン画像では処理を分割し、同時利用を抑えてください。

## 再起動

`restart: unless-stopped`により、コンテナ停止やサーバー再起動後にアプリとOllamaを自動再起動します。

サーバー再起動後もDocker自動起動を有効にしてください。

```sh
docker update --restart unless-stopped fuzi-v2-main-ollama-1
docker update --restart unless-stopped fuzi-v2-main-app-1
```

## データの永続化とバックアップ

アプリの書類データは名前付きDockerボリューム`fuzi_app_data`に保存されます。コンテナ削除後もボリュームを残せばデータを維持できます。`docker compose down -v`や`docker volume rm fuzi_app_data`はバックアップを確認せずに実行しないでください。

Windowsホストでは、[運用マニュアル](./運用マニュアル.md)に従い、`scripts\backup-docker-volume.ps1`をタスクスケジューラから毎日実行して、暗号化済みWindowsサーバー/NASへバックアップしてください。月次で`-RestoreTest`を実行し、隔離ボリュームへの復元を検証します。暗号化方式、鍵の別保管、既存コンテナからの初回データ移行、削除後の残存確認についても同マニュアルを参照してください。

## GPUを使う場合

NVIDIA Docker環境では`ollama`サービスに以下を追加します。

```yaml
deploy:
  resources:
    reservations:
      devices:
        - driver: nvidia
          count: all
          capabilities: [gpu]
```
