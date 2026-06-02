# AI Radar — Deployment Guide (Aliyun)

## Prerequisites

- Aliyun ECS (1 vCPU / 2 GB RAM minimum; 2 vCPU / 4 GB recommended)
- Ubuntu 22.04 LTS
- Node.js 20 LTS
- PostgreSQL 15
- pm2 (process manager)
- Nginx (reverse proxy)

---

## 1. Server setup

### Node.js 20

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
node -v    # should print v20.x.x
```

### pm2

```bash
npm install -g pm2
pm2 startup    # follow the output instructions to enable autostart
```

### PostgreSQL

```bash
sudo apt-get install -y postgresql postgresql-contrib
sudo systemctl enable --now postgresql

# Create DB and user
sudo -u postgres psql <<'SQL'
CREATE DATABASE airadar;
CREATE USER airadar WITH PASSWORD 'change_me_strong_password';
GRANT ALL PRIVILEGES ON DATABASE airadar TO airadar;
\c airadar
GRANT ALL ON SCHEMA public TO airadar;
SQL
```

---

## 2. Deploy the application

```bash
# Clone the repo
git clone <your-repo-url> /var/www/ai-radar
cd /var/www/ai-radar

# Install dependencies (production-only)
npm ci --omit=dev

# Create .env (NEVER commit this file)
cat > .env <<EOF
DATABASE_URL=postgresql://airadar:change_me_strong_password@localhost:5432/airadar
DEEPSEEK_API_KEY=sk-your-actual-key-here
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
EOF

# Run migrations
npx prisma migrate deploy

# Seed default sources
npx tsx prisma/seed.ts

# Build Next.js
npm run build

# Create log directory
mkdir -p logs

# Start with pm2
pm2 start ecosystem.config.js
pm2 save    # persist process list
```

---

## 3. Nginx reverse proxy

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass         http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header   Upgrade $http_upgrade;
        proxy_set_header   Connection 'upgrade';
        proxy_set_header   Host $host;
        proxy_set_header   X-Real-IP $remote_addr;
        proxy_set_header   X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/ai-radar /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

For HTTPS, use Certbot:

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

---

## 4. Updates

```bash
cd /var/www/ai-radar
git pull
npm ci --omit=dev
npx prisma migrate deploy
npm run build
pm2 restart ai-radar
```

---

## 5. Useful pm2 commands

```bash
pm2 status            # process list
pm2 logs ai-radar     # tail logs
pm2 restart ai-radar  # restart
pm2 stop ai-radar     # stop
pm2 delete ai-radar   # remove from pm2
```

---

## 6. Cron schedule

The scheduler registers automatically on app start (via `src/instrumentation.ts`):

| Schedule          | Job                  |
|-------------------|----------------------|
| Every 30 minutes  | `runPipeline()`      |
| Daily at 08:00    | `runDigestJob()`     |

To trigger a manual fetch: `POST /api/cron` or click "立即抓取" in the Sources page.

---

## 7. Important notes

- `ecosystem.config.js` uses `instances: 1` — **do not change to cluster mode**. node-cron runs in-process; multiple instances would fire duplicate cron jobs.
- The `.env` file is gitignored. Never commit it.
- The `DEEPSEEK_API_KEY` must be kept secret and rotated if leaked.
