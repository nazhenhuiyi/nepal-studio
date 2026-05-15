import { contextBridge } from "electron";
import { nepalApi } from "./api";
import { nepalChatApi } from "./chat-api";
import { nepalLibraryApi } from "./library-api";

contextBridge.exposeInMainWorld("nepal", nepalApi);
contextBridge.exposeInMainWorld("nepalChat", nepalChatApi);
contextBridge.exposeInMainWorld("nepalLibrary", nepalLibraryApi);
