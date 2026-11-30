FROM node:24-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci
COPY app ./app
COPY src ./src
COPY public ./public
COPY server ./server
COPY next.config.mjs next-env.d.ts tsconfig.json ./
RUN npm run build

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ENV PORT=4173 HOST=0.0.0.0
COPY --from=build /app/out ./out
COPY server ./server
COPY package.json ./
RUN mkdir data && chown node:node data
USER node
EXPOSE 4173
CMD ["node", "server/server.ts"]
