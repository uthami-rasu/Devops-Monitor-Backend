# ---------- Build Stage ----------
FROM node:20.10.0 AS builder
WORKDIR /app

# Copy package files
COPY package*.json ./

ENV KUBECONFIG_PATH=./conf/kubeconfig.yaml

# Install all dependencies
RUN npm install

# Copy source files
COPY . .

# Build NestJS app
RUN npm run build

# ---------- Production Stage ----------
FROM node:20.10.0
WORKDIR /app

# Copy only package files
COPY package*.json ./

# Install production dependencies only
RUN npm install --only=production

ENV KUBECONFIG_PATH=./conf/kubeconfig.yaml


# Copy built files from builder stage
COPY --from=builder /app/dist ./dist

# Copy kubeconfig
COPY src/conf/kubeconfig.yaml ./conf/kubeconfig.yaml

# Expose port
EXPOSE 3000

# Start app
CMD ["node", "dist/main.js"]
