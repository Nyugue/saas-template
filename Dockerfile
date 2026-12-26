FROM node:26-slim AS build
WORKDIR /app
COPY package.json ./
RUN npm install --global "$(node --print "require('./package.json').packageManager")"
COPY . .
RUN pnpm install --frozen-lockfile \
	&& pnpm build --filter=!@saas/docs \
	&& rm -rf node_modules apps/*/node_modules packages/*/node_modules \
	&& pnpm install --frozen-lockfile --prod --ignore-scripts --filter "@saas/api..."

FROM node:26-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000 WEB_ROOT=/app/apps/web/dist ADMIN_ROOT=/app/apps/admin/dist
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/packages packages
COPY --from=build /app/apps/api apps/api
COPY --from=build /app/apps/web/dist apps/web/dist
COPY --from=build /app/apps/admin/dist apps/admin/dist
USER node
EXPOSE 3000

CMD ["sh", "-c", "node apps/api/dist/migrate.js && exec env -u DATABASE_MIGRATION_URL node --import ./apps/api/dist/instrument.js apps/api/dist/main.js"]
