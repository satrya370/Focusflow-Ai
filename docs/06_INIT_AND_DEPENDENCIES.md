# FocusFlow AI — Initialization and Dependencies

---

## 1. Backend Initialization

### 1.1. Project Setup

```bash
# Create backend directory and initialize
mkdir backend && cd backend
npm init -y

# Install all dependencies (see section 4)
npm install \
  express cors helmet morgan dotenv \
  zod \
  prisma @prisma/client \
  swagger-ui-express swagger-jsdoc \
  node-cron \
  telegraf \
  axios \
  bcryptjs \
  jsonwebtoken \
  uuid \
  @anthropic-ai/sdk

# Install dev dependencies
npm install --save-dev \
  nodemon \
  eslint eslint-config-prettier \
  prettier

# Initialize Prisma
npx prisma init
```

### 1.2. Initialize Prisma

```bash
cd backend
npx prisma init
# Edit prisma/schema.prisma with the schema from docs/05_DATABASE.md
npx prisma migrate dev --name init
# Or for quick dev setup:
npx prisma db push
```

### 1.3. Frontend Setup

```bash
# From project root
npm create vite@latest frontend -- --template react
cd frontend
npm install
npm install \
  react-router-dom \
  tailwindcss @tailwindcss/vite \
  lucide-react \
  axios \
  date-fns \
  zustand \
  react-hook-form \
  @hookform/resolvers
```

---

## 2. Environment Variables

### 2.1. Backend `.env.example`

```env
# Application
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://user:password@localhost:5432/focusflow
CORS_ORIGIN=http://localhost:5173

# Authentication (MVP)
JWT_SECRET=your-jwt-secret-here
JWT_EXPIRES_IN=7d

# Telegram Bot
TELEGRAM_BOT_TOKEN=123456789:ABCDefGhIJKlmNoPQRsTUVwxYZ
TELEGRAM_WEBHOOK_SECRET=your-random-secret-string
BACKEND_URL=https://your-backend-domain.com

# AI Provider (adaCODE as default, or anthropic/openai/openrouter)
AI_PROVIDER=adacode

# adaCODE (default for this project — use for both text + embeddings)
ADA_API_KEY=ak-...

# Anthropic (Claude)
ANTHROPIC_API_KEY=sk-ant-...

# OpenAI
OPENAI_API_KEY=sk-...

# OpenRouter (alternative)
OPENROUTER_API_KEY=sk-or-...

# Swagger UI (production)
SWAGGER_USER=admin
SWAGGER_PASSWORD=your-swagger-password
```

### 2.2. Frontend `.env.example`

```env
VITE_API_BASE_URL=http://localhost:3000/api/v1
```

---

## 3. Required npm Scripts

### Backend `package.json` scripts

```json
{
  "scripts": {
    "dev": "nodemon src/server.js",
    "start": "node src/server.js",
    "build": "echo 'No build step for backend'",
    "db:migrate": "prisma migrate dev",
    "db:push": "prisma db push",
    "db:seed": "node prisma/seed.js",
    "db:studio": "prisma studio",
    "lint": "eslint src/",
    "format": "prettier --write src/"
  }
}
```

### Frontend `package.json` scripts

```json
{
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "lint": "eslint src/",
    "format": "prettier --write src/"
  }
}
```

---

## 4. Backend Dependencies

### 4.1. Production Dependencies

| Package | Version | Why It's Needed |
|---|---|---|
| `express` | `^4.18` | HTTP server framework |
| `cors` | `^2.8` | Allow frontend to call backend API |
| `helmet` | `^7.1` | Security headers (XSS, clickjacking, etc.) |
| `morgan` | `^1.10` | HTTP request logging |
| `dotenv` | `^16.4` | Load environment variables from `.env` |
| `zod` | `^3.22` | Request/response validation |
| `prisma` | `^5.x` | Database ORM CLI |
| `@prisma/client` | `^5.x` | Database ORM runtime |
| `swagger-ui-express` | `^5.0` | Serve Swagger UI at `/api-docs` |
| `swagger-jsdoc` | `^6.2` | Generate OpenAPI spec from JSDoc |
| `node-cron` | `^3.0` | Cron scheduler for jobs |
| `telegraf` | `^4.x` | Telegram bot framework |
| `axios` | `^1.6` | HTTP client (AI API calls, Telegram API) |
| `jsonwebtoken` | `^9.0` | JWT token handling (MVP auth) |
| `bcryptjs` | `^2.4` | Password hashing (if user accounts are added) |
| `uuid` | `^9.0` | Generate UUIDs |
| `bm25` | `^0.1` | BM25 keyword search for AI RAG (no external vector DB needed) |
| `@anthropic-ai/sdk` | `^0.20` | Anthropic Claude API client |

### 4.2. Development Dependencies

| Package | Why It's Needed |
|---|---|
| `nodemon` | Auto-restart server on file changes |
| `eslint` | Lint JavaScript code |
| `eslint-config-prettier` | Disable ESLint rules that conflict with Prettier |
| `prettier` | Code formatter |

### 4.3. Optional / Future Dependencies

| Package | When to Add |
|---|---|
| `pino` | Replace `morgan` with structured JSON logging in production |
| `rate-limiter-flexible` | Add rate limiting per IP or per user |
| `express-async-errors` | Remove need for `asyncHandler` wrapper |
| `winston` | Production-grade logging |
| `passport` | Add OAuth login (Google, GitHub) later |
| `bull` | Replace `node-cron` with Redis-backed job queue |
| `zod-validation` | Helper utilities for Zod validation |

---

## 5. Frontend Dependencies

### 5.1. Production Dependencies

| Package | Version | Why It's Needed |
|---|---|---|
| `react` | `^18.x` | UI framework |
| `react-dom` | `^18.x` | React DOM rendering |
| `react-router-dom` | `^6.x` | Client-side routing |
| `tailwindcss` | `^4.x` | CSS utility framework |
| `@tailwindcss/vite` | latest | Tailwind Vite plugin |
| `lucide-react` | `^0.x` | Icon library (simple, consistent) |
| `axios` | `^1.6` | HTTP client for API calls |
| `date-fns` | `^3.x` | Date formatting and manipulation |
| `zustand` | `^4.x` | Lightweight state management |
| `react-hook-form` | `^7.x` | Form state management |
| `@hookform/resolvers` | `^3.x` | Zod integration with react-hook-form |

### 5.2. Development Dependencies

| Package | Why It's Needed |
|---|---|
| `vite` | Build tool and dev server |
| `eslint` | Lint React code |
| `prettier` | Code formatter |
| `eslint-plugin-react` | React-specific ESLint rules |
| `eslint-plugin-react-hooks` | Hooks linting |

---

## 6. Quick-Start Commands

### Full Backend Setup

```bash
# 1. Create and enter backend directory
mkdir backend && cd backend

# 2. Initialize npm project
npm init -y

# 3. Install production dependencies
npm install express cors helmet morgan dotenv zod prisma @prisma/client \
  swagger-ui-express swagger-jsdoc node-cron telegraf axios \
  jsonwebtoken bcryptjs uuid @anthropic-ai/sdk bm25

# 4. Install dev dependencies
npm install --save-dev nodemon eslint prettier eslint-config-prettier

# 5. Create .env file
cp .env.example .env
# Edit .env with your values

# 6. Initialize Prisma
npx prisma init

# 7. Copy schema from docs/05_DATABASE.md to prisma/schema.prisma

# 8. Push schema to database
npx prisma db push

# 9. Start dev server
npm run dev
```

### Full Frontend Setup

```bash
# 1. From project root
npm create vite@latest frontend -- --template react

# 2. Enter directory
cd frontend

# 3. Install base dependencies
npm install

# 4. Install additional dependencies
npm install react-router-dom tailwindcss @tailwindcss/vite lucide-react \
  axios date-fns zustand react-hook-form @hookform/resolvers

# 5. Configure Tailwind — add to vite.config.js:
# plugins: [react(), tailwindcss()]

# 6. Add to src/index.css:
# @import "tailwindcss";

# 7. Copy .env.example
cp .env.example .env

# 8. Start dev server
npm run dev
```

---

## 7. AI Provider Setup

### Option A: adaCODE (Default — used for text + embeddings)

```env
AI_PROVIDER=adacode
ADA_API_KEY=ak-...
```

Install: `bm25` for keyword search.

adaCODE is the default provider and also provides embeddings for semantic search (no separate embedding API needed).

### Option B: Anthropic (Claude)

```env
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-...
```

Install: `@anthropic-ai/sdk`. For embeddings, you would need a separate embeddings provider (OpenAI, adaCODE, etc.).

### Option C: OpenAI

```env
AI_PROVIDER=openai
OPENAI_API_KEY=sk-...
```

Install: `openai` package (or use `@anthropic-ai/sdk` for both if compatible)

### Option D: OpenRouter

```env
AI_PROVIDER=openrouter
OPENROUTER_API_KEY=sk-or-...
```

OpenRouter provides a unified API for many AI models (Claude, GPT-4, Mistral, etc.).

---

## 8. Telegram Bot Setup

1. Open Telegram and search for **@BotFather**
2. Send `/newbot`
3. Follow prompts — give it a name and username
4. Copy the **Bot Token** from the response
5. Add to `.env` as `TELEGRAM_BOT_TOKEN`
6. In the backend, call `bot.telegram.setWebhook()` on startup to register your webhook URL
7. The webhook URL must be publicly accessible (e.g., `https://your-domain.com/api/v1/telegram/webhook`)

**For local development**, use `ngrok` to expose your local server:

```bash
ngrok http 3000
# Copy the https:// URL and use it as BACKEND_URL
```

---

## 9. Database Setup (Supabase Example)

1. Create account at [supabase.com](https://supabase.com)
2. Create a new project
3. Copy the **Connection string** from Settings → Database
4. Set `DATABASE_URL` in backend `.env`:

```env
DATABASE_URL=postgresql://postgres.[project-ref]:[password]@db.[project-ref].supabase.co:5432/postgres
```

5. Run `npx prisma db push`

---

## 10. Deployment Checklist

Before deploying, ensure:

- [ ] `.env` is created with all required variables on the server
- [ ] `DATABASE_URL` points to a live PostgreSQL instance
- [ ] `TELEGRAM_BOT_TOKEN` is set
- [ ] `BACKEND_URL` is set to the public HTTPS URL
- [ ] Telegram webhook is set via `bot.telegram.setWebhook()`
- [ ] `CORS_ORIGIN` is set to the frontend URL
- [ ] `NODE_ENV=production`
- [ ] `SWAGGER_USER` and `SWAGGER_PASSWORD` are set (or Swagger is disabled)
- [ ] `JWT_SECRET` is a strong random string (not a default value)
