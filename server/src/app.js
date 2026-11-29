
import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";

import airQualityRoutes from "./routes/airQualityRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import weatherRoutes from "./routes/weatherRoutes.js";
import nearbyPlacesRoutes from "./routes/nearbyPlacesRoutes.js";
import forecastRoutes from "./routes/forecastRoutes.js";
import historicalAirQualityRoutes from "./routes/historicalAirQualityRoutes.js";

const app = express();

// Security middleware
app.use(helmet());

// CORS configuration
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
  })
);

// Request body parser
app.use(express.json({ limit: "10kb" }));

// Health check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    application: "SaansSaathi",
    message: "Backend is running successfully",
  });
});

// API routes
app.use("/api/air-quality", airQualityRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/weather", weatherRoutes);
app.use("/api/nearby-places", nearbyPlacesRoutes);
app.use("/api/forecast", forecastRoutes);
app.use("/api/historical-air-quality", historicalAirQualityRoutes);

// Unknown API routes
app.use("/api", (req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found",
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error("Server error:", err.message);

  if (err.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      message: "Request body exceeds the 10 KB limit",
    });
  }

  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
});

export default app;
