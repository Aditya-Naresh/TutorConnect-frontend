/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SERVER_URL?: string;
  readonly VITE_WEBSOCKET_URL?: string;
  /** Override the Android APK download link shown on the sign-in page. */
  readonly VITE_ANDROID_APK_URL?: string;
  /** JSON array of RTCIceServer objects, e.g. [{"urls":"turn:turn.example.com","username":"u","credential":"p"}] */
  readonly VITE_ICE_SERVERS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
