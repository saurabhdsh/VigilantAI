# VigilantAI — Claude Code Context

## Stack
Docker · Node · React · Express

## Quick start
```bash
# Install and run — adjust for detected stack
npm install && npm run dev
```

## Architecture
- **Source:** backend/vigilant_platform/api/__pycache__, backend/vigilant_platform/api/routes/__pycache__, frontend/src/pages, backend/vigilant_platform/api/routes, frontend/src/shell, frontend/src/components, frontend/src, frontend/src/lib, backend/vigilant_platform/api
- **Tests:** backend/tests/__pycache__, backend/tests
- **Docs:** docs

## Token budget
- Total estimated workspace tokens: ~3,77,584
- Always scope file reads to the module under change
- Never load: frontend/node_modules, backend/vigilant_platform/api/routes/__pycache__, frontend/dist, backend/vigilant_platform/api/routes

## Safety
Do not read or echo: .env, .env.example, backend/.env, backend/.env.example, frontend/.env.example

See `.claude/context-policy.md` for full rules.
