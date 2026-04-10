# Use official Playwright image with Chromium + all system deps pre-installed
FROM mcr.microsoft.com/playwright:v1.42.1-jammy

WORKDIR /app

# Copy all source files first
COPY . .

# Install all dependencies (including devDeps needed for build)
RUN npm ci

# Install Playwright Chromium browser binary
RUN npx playwright install chromium

# Build: generates Prisma client + compiles TypeScript
RUN npm run build

# Prune devDependencies after build
RUN npm prune --production

# Set production env
ENV NODE_ENV=production
ENV HEADLESS=true

EXPOSE 3000

# Run migrations then start the app
CMD ["npm", "start"]
