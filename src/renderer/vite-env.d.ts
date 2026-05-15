/// <reference types="vite/client" />

import type { NepalChatApi, NepalDesktopApi } from "@shared/types";

declare global {
  interface Window {
    nepal: NepalDesktopApi;
    nepalChat: NepalChatApi;
  }
}
