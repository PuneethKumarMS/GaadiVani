/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_OPTIONAL_WHISPER_API_KEY?: string;
  readonly REACT_APP_BACKEND_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface Window {
  SpeechRecognition?: any;
  webkitSpeechRecognition?: any;
}
