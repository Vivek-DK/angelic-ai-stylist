import { io } from "socket.io-client";

const NODE_API =
  import.meta.env.VITE_NODE_API_URL || 'http://localhost:5000';

// Single shared connection (P5). The server requires a valid JWT in the
// handshake, so the socket only connects while a user is signed in.
// `auth` is a function so every (re)connection sends the current token.
const socket = io(NODE_API, {
  autoConnect: false,
  auth: (cb) => cb({ token: localStorage.getItem("token") })
});

// Session the socket was last synced to.
let socketSessionToken = null;

// Called by UserContext whenever the session changes. A different token
// (account switch, sign-in in another tab) reconnects, so the handshake
// authenticates the new account and the old account's room is left.
export const syncSocketWithSession = (token) => {

  const changed = (token || null) !== socketSessionToken;

  socketSessionToken = token || null;

  if (token) {

    if (changed && (socket.connected || socket.active)) socket.disconnect();

    if (!socket.connected) socket.connect();

  } else if (socket.connected || socket.active) {

    socket.disconnect();
  }
};

export default socket;
