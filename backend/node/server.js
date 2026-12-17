require("dotenv").config();

const express = require("express");
const cors = require("cors");

const {
  authLimiter,
  historyLimiter,
  chatbotTokenLimiter,
  contactLimiter
} = require("./middleware/rateLimiter");

const authRoutes = require("./routes/auth");
const historyRoutes = require("./routes/history");
const uploadRoutes = require("./routes/upload");
const contactRoutes = require("./routes/contactRoutes");

const compression =
  require("compression");

const errorHandler = require(
  "./middleware/errorHandler"
);

const connectDB = require("./db");

const app = express();

// Browser origins allowed to call the API. Socket.IO uses the same list.
const ALLOWED_ORIGINS = [
  "http://localhost:5173",
  "https://angelic-viv.vercel.app"
];

app.use(cors({

  origin: ALLOWED_ORIGINS,

  methods: [
    "GET",
    "POST",
    "PUT",
    "DELETE",
    "OPTIONS"
  ],

  allowedHeaders: [
    "Content-Type",
    "Authorization"
  ]
}));

app.use(

  express.json({

    limit: "10mb"
  })
);
app.use(

  express.urlencoded({

    extended: true,

    limit: "10mb"
  })
);

app.use(compression());

connectDB();

app.get("/", (req, res) => {

  res.send(
    "SkinTone Amazon API Server is running."
  );
});

// Own limit for chatbot tokens (authLimiter skips this path).
app.use(
  "/api/auth/chatbot-token",
  chatbotTokenLimiter
);

app.use(
  "/api/auth",
  authLimiter,
  authRoutes
);

app.use(
  "/api/history",
  historyLimiter,
  historyRoutes
);

app.use(
  "/api/upload",
  uploadRoutes
);

app.use(
  "/api/contact",
  contactLimiter,
  contactRoutes
);

app.use(errorHandler);


const http = require("http");

const { setupSocket } =
  require("./socket");

const server =
  http.createServer(app);

// Authenticated Socket.IO with per-user rooms (P5): see socket.js.
const io = setupSocket(server, ALLOWED_ORIGINS);

app.set("io", io);

setInterval(() => {

  const randomNotification =

    fashionNotifications[

      Math.floor(

        Math.random() *

        fashionNotifications.length
      )
    ];


  io.emit(

    "system_notification",

    randomNotification
  );

  console.log(

    "Notification sent:",

    randomNotification
  );

}, 300000);

const fashionNotifications = [

  {

    title:
      "Style Tip",

    message:
      "Try face shape analysis for better hairstyle recommendations."
  },

  {

    title:
      "Color Match",

    message:
      "Analyze your skin tone to discover premium outfit palettes."
  },

  {

    title:
      "Fashion AI",

    message:
      "Your wardrobe looks better when colors match your undertone."
  },

  {

    title:
      "New Feature",

    message:
      "AI fashion assistant is now available inside Angelic AI."
  }
];


const PORT =
  process.env.PORT || 5001;

server.listen(PORT, () => {

  console.log(
    `Server running on port ${PORT}`
  );
});