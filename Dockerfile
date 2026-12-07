FROM node:22-bookworm-slim

WORKDIR /app

# better-sqlite3 needs a compiler when no prebuilt binary matches
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm install --omit=dev

COPY . .

ENV NODE_ENV=production
ENV PORT=7860
EXPOSE 7860

# Hugging Face Spaces runs containers as uid 1000, so /app must be writable
RUN chown -R 1000:1000 /app
USER 1000

CMD ["node", "server.js"]
