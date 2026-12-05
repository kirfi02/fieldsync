import cors from "cors";
import express from "express";
import helmet from "helmet";

const app = express();
const PORT = Number(process.env.PORT ?? 4000);

app.use(helmet());
app.use(cors({
  origin: "http://localhost:5173",
  credentials: true
}));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    status: "healthy",
    service: "fieldsync-api",
    timestamp: new Date().toISOString()
  });
});

app.listen(PORT, () => {
  console.log(`FieldSync API running at http://localhost:${PORT}`);
});
