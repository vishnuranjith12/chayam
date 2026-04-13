import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", message: "Chayam API is running" });
  });

  // Mock Auth (In a real app, this would use Firebase Admin SDK to verify tokens)
  app.post("/api/auth/login", (req, res) => {
    const { email } = req.body;
    // Simple mock role assignment
    if (email === "vishnuranjith12@gmail.com") {
      res.json({ id: "owner-1", name: "Vishnu Ranjith", role: "owner" });
    } else {
      res.json({ id: "client-1", name: "Client User", role: "client" });
    }
  });

  // Cloudinary Upload (Placeholder for now)
  app.post("/api/upload", (req, res) => {
    // In a real implementation, use multer and cloudinary.uploader.upload
    res.json({ url: "https://picsum.photos/seed/new-update/800/1000" });
  });

  
  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Error starting server:", err);
});
