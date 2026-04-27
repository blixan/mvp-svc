# --- Build Stage ---
    FROM node:20-alpine AS builder

    WORKDIR /app
    
    COPY package*.json ./
    RUN npm ci --only=production
    
    COPY . .
    
    # --- Production Stage ---
    FROM node:20-alpine AS production
    
    WORKDIR /app
    
    # Install dumb-init for proper signal handling
    RUN apk add --no-cache dumb-init
    
    # Create non-root user
    RUN addgroup -g 1001 -S nodejs && adduser -S blixan -u 1001
    
    # Copy from builder
    COPY --from=builder --chown=blixan:nodejs /app/node_modules ./node_modules
    COPY --chown=blixan:nodejs . .
    
    USER blixan
    
    EXPOSE 5000
    
    ENV NODE_ENV=production
    
    HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
        CMD wget -qO- http://localhost:5000/health || exit 1
    
    ENTRYPOINT ["dumb-init", "--"]
    CMD ["node", "index.js"]