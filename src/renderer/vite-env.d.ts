/// <reference types="vite/client" />

import type {
  NepalChatApi,
  NepalDesktopApi,
  NepalLibraryApi,
} from "@shared/types";

declare global {
  interface Window {
    nepal: NepalDesktopApi;
    nepalChat: NepalChatApi;
    nepalLibrary: NepalLibraryApi;
  }
}
