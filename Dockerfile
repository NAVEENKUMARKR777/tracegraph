# Single-container production image: builds the frontend, then bundles its static output into
# the API server image so one process serves both the app and the API from the same origin.
# No CORS, no VITE_API_URL to wire across services, no monorepo Root Directory setting to
# configure — this Dockerfile lives at the repo root and IS the build context, so there's no
# subdirectory ambiguity for a host's builder to get wrong.
#
# Build (from repo root): docker build -t tracegraph .
# Run:                    docker run -p 4000:4000 --env-file .env tracegraph

FROM node:20-alpine AS web-build
WORKDIR /web
COPY web/package.json ./
RUN npm install
COPY web/. .
RUN npm run build

FROM node:20-alpine
WORKDIR /app
COPY server/package.json ./
RUN npm install
COPY server/. .
COPY --from=web-build /web/dist ./public
EXPOSE 4000
CMD ["npm", "start"]
