import React, {

  createContext,

  useEffect,

  useRef,

  useState

} from "react";

import axios from "axios";

import { syncSocketWithSession } from "../services/socketService";

import { clearChatToken } from "../api/chatAPI";

import {

  loginUser,

  signupUser,

  clearStoredSession,

  abortSessionRequests

} from "../utils/api";


// Id of the account currently stored in this browser, if any.
const storedUserId = () => {

  try {

    const stored = JSON.parse(localStorage.getItem("user"));

    return stored?.id ? String(stored.id) : null;

  } catch {

    return null;
  }
};


// Signing in as a different account than the one stored: remove the
// previous account's data first (P5). Same account (or none stored) keeps
// e.g. an analysis made before signing in, so it can still be saved.
const prepareSessionFor = (nextUser) => {

  const previous = storedUserId();

  if (previous && previous !== String(nextUser?.id)) {

    clearStoredSession();
  }

  abortSessionRequests();

  clearChatToken();
};


export const UserContext =
  createContext();


export const UserProvider = ({
  children
}) => {

  const [user, setUser] =
    useState(null);

  const [token, setToken] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  // Current token for the cross-tab listener (avoids a stale closure).
  const tokenRef = useRef(null);

  useEffect(() => {

    tokenRef.current = token;

  }, [token]);


  // =========================================
  // SET AUTH HEADER
  // =========================================

  const setAuthHeader = (
    authToken
  ) => {

    if (authToken) {

      axios.defaults.headers.common[
        "Authorization"
      ] = `Bearer ${authToken}`;

    } else {

      delete axios.defaults
        .headers
        .common["Authorization"];
    }

    // Authenticated Socket.IO follows the session (P5).
    syncSocketWithSession(authToken);
  };


  // =========================================
  // LOGIN
  // =========================================

  const login = async (
    email,
    password
  ) => {

    try {

      const response =
        await loginUser(
          email,
          password
        );

      const {
        token,
        user
      } = response;

      prepareSessionFor(user);

      localStorage.setItem(
        "token",
        token
      );

      localStorage.setItem(
        "user",
        JSON.stringify(user)
      );

      setAuthHeader(token);

      setToken(token);

      setUser(user);

      return response;

    } catch (err) {

      console.error(
        "Login failed:",
        err
      );

      throw err;
    }
  };


  // =========================================
  // SIGNUP
  // =========================================

  const signup = async (
    name,
    email,
    password,
    otp
  ) => {

    try {

      const response =
        await signupUser(

          name,

          email,

          password,

          otp
        );

      const {
        token,
        user
      } = response;

      prepareSessionFor(user);

      localStorage.setItem(
        "token",
        token
      );

      localStorage.setItem(
        "user",
        JSON.stringify(user)
      );

      setAuthHeader(token);

      setToken(token);

      setUser(user);

      return response;

    } catch (err) {

      console.error(
        "Signup failed:",
        err
      );

      throw err;
    }
  };


  // =========================================
  // LOGOUT
  // =========================================

  // Ends the session in this tab and, through the storage event, in every
  // other open tab (P5). Cancels pending requests, drops the in-memory
  // chatbot token, disconnects Socket.IO (setAuthHeader) and removes the
  // account's stored data. Theme and other UI preferences are kept.
  const logout = () => {

    abortSessionRequests();

    clearChatToken();

    clearStoredSession();

    setAuthHeader(null);

    setUser(null);

    setToken(null);
  };


  // =========================================
  // OTHER TABS (P5)
  // =========================================

  // localStorage is shared by every tab of this site. When another tab logs
  // out or signs in (possibly as a different account), follow it here.
  useEffect(() => {

    const onStorage = (event) => {

      if (event.storageArea !== localStorage) return;

      if (
        event.key !== null &&
        event.key !== "token" &&
        event.key !== "user"
      ) return;

      const nextToken =
        localStorage.getItem("token");

      let nextUser = null;

      try {

        nextUser = JSON.parse(
          localStorage.getItem("user")
        );

      } catch {

        nextUser = null;
      }

      if (nextToken === tokenRef.current) {

        // Same session; only the stored profile changed.
        if (nextToken && nextUser) setUser(nextUser);

        return;
      }

      abortSessionRequests();

      clearChatToken();

      if (!nextToken || !nextUser) {

        // Signed out elsewhere. Storage was already cleared there.
        setAuthHeader(null);

        setUser(null);

        setToken(null);

        return;
      }

      setAuthHeader(nextToken);

      setToken(nextToken);

      setUser(nextUser);
    };

    window.addEventListener("storage", onStorage);

    return () =>
      window.removeEventListener("storage", onStorage);

  }, []);


  // =========================================
  // RESTORE SESSION
  // =========================================

  useEffect(() => {

    const storedToken =
      localStorage.getItem(
        "token"
      );

    const storedUser =
      localStorage.getItem(
        "user"
      );

    if (
      storedToken &&
      storedUser
    ) {

      try {

        const parsedUser =
          JSON.parse(
            storedUser
          );

        setAuthHeader(
          storedToken
        );

        setToken(
          storedToken
        );

        setUser(
          parsedUser
        );

      } catch (err) {

        console.error(
          "Session restore failed:",
          err
        );

        logout();
      }
    }

    setLoading(false);

  }, []);


  // =========================================
  // CONTEXT VALUE
  // =========================================

  const value = {

    user,

    token,

    loading,

    login,

    signup,

    logout,

    isAuthenticated:
      !!user
  };


  return (

    <UserContext.Provider
      value={value}
    >

      {children}

    </UserContext.Provider>
  );
};