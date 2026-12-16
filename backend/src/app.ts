import express, { Request, Response, NextFunction } from "express";
import cors from "cors";

import authRoutes from "./routes/auth"
import expenseRoutes from "./routes/expense";
import groupRoutes from "./routes/group";
import userRoutes from "./routes/user";
import personalExpensesRouter from "./routes/personalExpenses";
import profileRouter from "./routes/profile";
import invitesRouter from "./routes/invites";
import { originCheck, requireProxy } from "./lib/security";

// Frontend origin(s) allowed to call this API, comma-separated.
// e.g. ALLOWED_ORIGINS=https://depense.vercel.app
const allowedOrigins = (process.env.ALLOWED_ORIGINS || "http://localhost:3000")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

// Which proxies to trust for the real client IP (X-Forwarded-For), used by
// the rate limiter. Default: only a proxy on this machine (Next.js in dev).
// On Vercel this is not needed: the frontend proxy sends the visitor IP in a
// signed header instead (see clientIp in lib/security.ts).
const trustProxy = process.env.TRUST_PROXY ?? "loopback";

const app = express();

app.set("trust proxy", /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy);
app.disable("x-powered-by");
app.use(requireProxy());
app.use(express.json({ limit: "100kb" }));

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);
app.use(originCheck(allowedOrigins));
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store"); // never cache private data
  next();
});


// --- Routes ---
app.use("/auth", authRoutes);
app.use("/expenses", expenseRoutes);
app.use("/groups", groupRoutes);
app.use("/users", userRoutes);
app.use("/personal-expenses", personalExpensesRouter);
app.use("/profile", profileRouter);
app.use("/invites", invitesRouter);

app.get("/", (req,res) => {
    res.send("Expense Tracker API is running");
});

// Last-resort error handler: log details on the server, never send
// stack traces or internal messages to the client.
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) return next(err);
  const status =
    typeof err?.status === "number" && err.status >= 400 && err.status < 500
      ? err.status
      : 500;
  if (status === 500) console.error(`${req.method} ${req.originalUrl}`, err);
  res
    .status(status)
    .json({ error: status === 500 ? "Internal server error" : "Bad request" });
});

export default app;