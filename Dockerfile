# Use lightweight official Node.js Alpine image
FROM node:20-alpine

# Set production environment
ENV NODE_ENV=production

# Set working directory
WORKDIR /app

# Copy package definition
COPY package*.json ./

# Install dependencies if any (zero extra deps needed)
RUN npm install --omit=dev --ignore-scripts || true

# Copy all application files and assets
COPY assets ./assets
COPY index.html dark.html hosts.html features-lab.html font-lab.html hero-lab.html server.js ./

# Set proper ownership and switch to non-root user for security
RUN chown -R node:node /app
USER node

# Cloud Run defaults to port 8080 (PORT env var is injected automatically)
ENV PORT=8080
EXPOSE 8080

# Start server
CMD ["node", "server.js"]
