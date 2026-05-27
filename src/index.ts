import "reflect-metadata";
import express from "express";
import cors from "cors";
import morgan from "morgan";
import { configDotenv } from "dotenv";
import { AppDataSource } from "./db.ts";
import { UserService } from "./services/user.service.ts";
import { UserRoute } from "./routes/user.route.ts";
import { GameRoute } from "./routes/game.route.ts";
import { InvoiceRoute } from "./routes/invoice.route.ts";

configDotenv();

const app = express();

app.use(express.json());
app.use(cors());
app.use(morgan("combined"));
app.use(UserService.validateToken);

app.use("/api/user", UserRoute);
app.use("/api/game", GameRoute);
app.use("/api/invoice", InvoiceRoute);

const port = Number(process.env.SERVER_PORT) || 3000;

AppDataSource.initialize().then(() => {
    console.log("Connected to database");
    app.listen(port, () => {
      console.log(`Application started on port:${port}`);
    });
  })
  .catch((err) => {
    console.error("Database failed to initialize:", err);
    process.exit(1);
  });
