FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm install --omit=dev && npm cache clean --force
COPY server ./server
COPY public ./public
USER node
EXPOSE 3007
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO- "http://localhost:${PORT:-3007}/api/v1/health" || exit 1
CMD ["node", "server/index.js"]
