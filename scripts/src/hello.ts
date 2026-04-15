import express, { Request, Response } from "express";
import pinoHttp from "pino-http";

const app = express();
const logger = pinoHttp();

app.use(logger);

app.get("/", (req: Request, res: Response) => {
  res.send("🚀 API running on Vercel");
});

export default app;
