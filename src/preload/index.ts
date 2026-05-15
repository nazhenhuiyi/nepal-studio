import { contextBridge } from "electron";
import { nepalApi } from "./api";
import { nepalChatApi } from "./chat-api";

contextBridge.exposeInMainWorld("nepal", nepalApi);
contextBridge.exposeInMainWorld("nepalChat", nepalChatApi);
