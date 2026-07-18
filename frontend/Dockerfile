FROM node:20-slim AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install

# Used by docker-compose.yml (local dev): bind-mounts source over this and
# runs `npm run dev`, so no production build (and no live API) is needed here.
FROM deps AS dev
WORKDIR /app
EXPOSE 3000
CMD ["npm", "run", "dev"]

FROM node:20-slim AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# Standalone runtime image — only the trimmed output, not the whole node_modules tree
FROM node:20-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

EXPOSE 3000
CMD ["node", "server.js"]
