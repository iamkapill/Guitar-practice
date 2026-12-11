import cors from "cors";
import express from "express";
import analyzeRoutes from "./routes/analyzeRoutes.js";
import healthRoutes from "./routes/healthRoutes.js";
import practiceRoutes from "./routes/practiceRoutes.js";

const app = express();

app.use(cors());
app.use(express.json());
app.use("/api/analyze", analyzeRoutes);
app.use("/api/health", healthRoutes);
app.use("/api/practice", practiceRoutes);

export default app;
