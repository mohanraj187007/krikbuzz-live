# Provider-neutral production Dockerfile for Krikbuzz Live
# Single always-running Node.js service serving frontend/dist, /api, and native /ws.
FROM node:22-slim AS frontend-build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
ARG VITE_GOOGLE_CLIENT_ID=""
ENV VITE_GOOGLE_CLIENT_ID=${VITE_GOOGLE_CLIENT_ID}
RUN npm run build

FROM node:22-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV SERVE_FRONTEND=true
ENV TRUST_PROXY=1

COPY backend/package*.json ./backend/
RUN npm --prefix backend ci --omit=dev
COPY backend/src ./backend/src
COPY --from=frontend-build /app/frontend/dist ./frontend/dist

EXPOSE 3000
USER node
CMD ["node", "backend/src/server.js"]
