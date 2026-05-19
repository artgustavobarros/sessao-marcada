# ---------- base ----------
FROM node:24-alpine AS base

WORKDIR /app

COPY package.json yarn.lock* ./
RUN yarn install --frozen-lockfile

# ---------- build ----------
FROM base AS build

COPY . .
RUN yarn build

# ---------- prod ----------
FROM node:24-alpine AS prod

WORKDIR /app

# só deps de produção
COPY package.json yarn.lock* ./
RUN yarn install --frozen-lockfile --production=true

# só o necessário
COPY --from=build /app/dist ./dist
COPY --from=build /app/drizzle ./drizzle

CMD ["sh", "-c", "node dist/src/migrate.js && yarn start:prod"]
