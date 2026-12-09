const DEFAULT_SERVER = "https://tutorconnect-backend-p8dk.onrender.com";

const stripTrailingSlash = (url: string) => url.replace(/\/+$/, "");

/** Backend origin, e.g. http://localhost:8000 */
export const SERVER = stripTrailingSlash(import.meta.env.VITE_SERVER_URL || DEFAULT_SERVER);

/** Where the Android app is downloaded from. The URL always serves the newest build published by the mobile app's CI. */
export const ANDROID_APK_URL =
  import.meta.env.VITE_ANDROID_APK_URL ||
  "https://github.com/Aditya-Naresh/TutorConnect-mobileapp/releases/latest/download/TutorConnect.apk";

/** REST API base */
export const API_URL = `${SERVER}/api`;

/** WebSocket base: derived from SERVER unless set explicitly (http -> ws, https -> wss, + /ws). */
export const WS_URL = stripTrailingSlash(import.meta.env.VITE_WEBSOCKET_URL || `${SERVER.replace(/^http/, "ws")}/ws`);

/** STUN/TURN servers for the live session room. Add a TURN server in production for users behind strict NATs. */
export const ICE_SERVERS: RTCIceServer[] = (() => {
  try {
    const parsed = JSON.parse(import.meta.env.VITE_ICE_SERVERS || "null") as RTCIceServer[] | null;
    if (Array.isArray(parsed) && parsed.length) return parsed;
  } catch {
    /* fall through */
  }
  return [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
})();
