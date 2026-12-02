FROM node:24-slim

# Install yt-dlp and ffmpeg for video scanning & merging
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    python3 \
    python3-pip \
    ca-certificates \
    && pip3 install --no-cache-dir --break-system-packages yt-dlp \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev

COPY database ./database
COPY backend ./backend

EXPOSE 4000

CMD ["node", "backend/server.js"]
