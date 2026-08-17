# Paths below are relative to the REPO ROOT, not this file's directory. Railway's monorepo
# support locates this Dockerfile via each service's Root Directory setting but does not scope
# the build context to match — COPY paths still resolve against the repo root. docker-compose.yml
# uses the same convention (context: ., dockerfile: server/Dockerfile) so this one Dockerfile
# works identically in both places.
FROM node:20-alpine
WORKDIR /app
COPY server/package.json ./
RUN npm install
COPY server/. .
EXPOSE 4000
CMD ["npm", "start"]
