require('dotenv').config();
require('express-async-errors');

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const http = require('http');
const path = require('path');
const swaggerUi = require('swagger-ui-express');
const YAML = require('yamljs');

const { connectDB } = require('./config/db');
const { connectRedis } = require('./config/redis');
const { initWebSocket } = require('./websocket/server');

const authRoutes = require('./modules/auth/routes');
const userRoutes = require('./modules/user/routes');
const emergencyRoutes = require('./modules/emergency/routes');
const partnerRoutes = require('./modules/partner/routes');
const preventiveRoutes = require('./modules/preventive/routes');

const app = express();
const server = http.createServer(app);

// Middleware
app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL, credentials: true }));
app.use(compression());
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Global rate limiter
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Too many requests, please try again later.' }
}));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);
app.use('/api/emergency', emergencyRoutes);
app.use('/api/partner', partnerRoutes);
app.use('/api/preventive', preventiveRoutes);

// Swagger Documentation
const swaggerDocument = YAML.load(path.join(__dirname, '../swagger.yaml'));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

// Health check
app.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date() }));

// 404 handler
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

const PORT = process.env.PORT || 5000;

async function start() {
  await connectDB();
  await connectRedis();
  initWebSocket(server);
  server.listen(PORT, () => {
    console.log(`🚀 Blixan backend running on port ${PORT}`);
  });
}

start();
