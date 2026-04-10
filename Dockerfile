# Use official Playwright image with Chromium + all system deps pre-installed
FROM mcr.microsoft.com/playwright:v1.42.1-jammy

WORKDIR /app

# Copy package files first for better layer caching
COPY package*.json ./
COPY prisma ./prisma/

# Install all dependencies (including devDeps needed for build)
RUN npm ci

# Build: generates Prisma client + compiles TypeScript
RUN npm run build

# Prune devDependencies after build
RUN npm prune --production

# Copy compiled source
COPY . .

# Set production env
ENV NODE_ENV=production
ENV HEADLESS=true

# Run migrations then start the app
CMD ["npm", "start"]
