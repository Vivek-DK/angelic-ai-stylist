import {

  createContext,

  useContext

} from "react";

// Reuses the shared, authenticated connection from socketService (P5)
// instead of opening a second, unauthenticated one.
import sharedSocket from "../services/socketService";


const SocketContext =
  createContext();


export const useSocket = () =>
  useContext(SocketContext);


export const SocketProvider =
  ({ children }) => {

    return (

      <SocketContext.Provider
        value={sharedSocket}
      >

        {children}

      </SocketContext.Provider>
    );
};
