# AFH AI

**"One Platform. Your AI. Your Identity."** — **كل الذكاء الاصطناعي في مكان واحد**

AFH AI is a bilingual (Arabic RTL / English LTR) unified AI platform combining a branded website, unified multi-model AI chat interface, creative image & video studios, PostgreSQL conversation & quota persistence, user accounts, and a private Administrator Control Center.

## Branded AFH AI Model System

Normal users interact exclusively with the 7 branded AFH AI models. External provider names and underlying model IDs are isolated to the backend configuration and the private Administrator Dashboard:

- **AFH Flash** (`afh-flash`): Fast answers and everyday assistance.
- **AFH Pro** (`afh-pro`): Advanced reasoning, analysis, and problem solving.
- **AFH Code** (`afh-code`): Programming, debugging, and software development.
- **AFH Study** (`afh-study`): Education, explanations, studying, and homework assistance.
- **AFH Creative** (`afh-creative`): Writing, ideas, creativity, and content generation.
- **AFH Vision** (`afh-vision`): Image understanding and visual analysis.
- **AFH Research** (`afh-research`): Research, information analysis, and long-form answers.

## Environment Configuration

Set secrets in your environment or **Settings > Secrets** (never commit secrets to source files):

- `GEMINI_API_KEY`: Backend API key for Gemini-mapped AFH models, Image Studio, Video Studio, and Speech.
- `ANTHROPIC_API_KEY`: Backend API key for Anthropic/Claude-mapped AFH models (plus optional `ANTHROPIC_BASE_URL` for custom gateways/proxies).
- `OPENAI_API_KEY`: Backend API key for OpenAI-mapped AFH models.
- `DEEPSEEK_API_KEY`: Backend API key for DeepSeek-mapped AFH models.
- `OPENAI_COMPAT_API_KEY` & `OPENAI_COMPAT_BASE_URL`: Optional OpenAI-compatible gateway.
- `ELEVENLABS_API_KEY`: Optional voice synthesis integration.
- `ADMIN_EMAILS`: Comma-separated list of admin emails (defaults include `bodygad174@gmail.com`).
- PostgreSQL connection vars (`SQL_HOST`, `SQL_PORT`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DATABASE`) are provisioned automatically in Cloud SQL environments.

## Scripts

- `npm run dev` — Starts Express + Vite dev server on port 3000.
- `npm run build` — Compiles production client assets.
- `npm run lint` — Runs TypeScript check (`tsc --noEmit`).
- `npx --yes tsx --test src/**/*.test.ts` — Runs unit tests.
