# Official Google Cloud Run Node.js runtime template
FROM node:20-slim

# Create and change to app directory
WORKDIR /usr/src/app

# Copy dependency manifests
COPY package*.json ./

# Install production dependencies
RUN npm install --omit=dev

# Copy local code to container image
COPY . ./

# Run web service using npm start (runs "node server.js")
CMD [ "npm", "start" ]
