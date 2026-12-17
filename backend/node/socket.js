const jwt = require("jsonwebtoken");

const { isSessionToken } = require("./middleware/auth");

const { Server } = require("socket.io");

const User = require("./models/User");


// Per-user room name. The id always comes from the verified JWT, never from
// the client.
const userRoom = (userId) => `user:${String(userId)}`;


// Socket.IO connection authentication (P5).
// The client sends its JWT in the handshake: io(url, { auth: { token } }).
// Missing, invalid or expired tokens, and tokens for users that no longer
// exist, are rejected before the connection is established.
const authenticateSocket = async (socket, next) => {

  try {

    const token = socket.handshake.auth?.token;

    if (!token || typeof token !== "string") {
      return next(new Error("Unauthorized"));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"]
    });

    // Only the login (session) token; chatbot tokens are refused (P5).
    if (!isSessionToken(decoded)) {
      return next(new Error("Unauthorized"));
    }

    const user = await User.findById(decoded.id).select("_id");

    if (!user) {
      return next(new Error("Unauthorized"));
    }

    socket.data.userId = String(user._id);

    return next();

  } catch {

    return next(new Error("Unauthorized"));
  }
};


// allowedOrigins: the same browser origins the HTTP API allows (server.js).
// CORS only restricts browsers; non-browser clients still need a valid JWT.
const setupSocket = (server, allowedOrigins = []) => {

  const io = new Server(server, {

    cors: {
      origin: allowedOrigins,
      methods: ["GET", "POST"]
    }
  });

  io.use(authenticateSocket);

  io.on("connection", (socket) => {

    // Join the owner's room automatically. The legacy client "join" event
    // is intentionally not handled: room membership is server-decided.
    socket.join(userRoom(socket.data.userId));

    console.log("User connected:", socket.id);

    socket.on("disconnect", () => {
      console.log("User disconnected:", socket.id);
    });
  });

  return io;
};


module.exports = {
  setupSocket,
  userRoom,
  authenticateSocket
};
