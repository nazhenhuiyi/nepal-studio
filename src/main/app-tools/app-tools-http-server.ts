import { randomBytes } from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";
import {
  callNepalAppTool,
  type NepalAppToolsContext,
  type NepalAppToolsRenderPages,
} from "./nepal-app-tools";

type NepalAppToolsSession = NepalAppToolsContext & {
  token: string;
};

type CreateSessionOptions = {
  dataDirectory: string;
  defaultPageId?: string;
  projectId: string;
  renderPagesForReview?: NepalAppToolsRenderPages;
  turnId?: string;
};

let serverPromise: Promise<http.Server> | null = null;
let serverUrl: string | null = null;
const sessions = new Map<string, NepalAppToolsSession>();

export async function createNepalAppToolsSession(options: CreateSessionOptions) {
  const server = await ensureNepalAppToolsServer();
  const address = server.address() as AddressInfo;
  const token = randomBytes(24).toString("base64url");
  const url = serverUrl ?? `http://127.0.0.1:${address.port}`;

  sessions.set(token, {
    ...options,
    token,
  });

  return {
    bridgeEnv: {
      NEPAL_APP_TOOLS_TOKEN: token,
      NEPAL_APP_TOOLS_URL: url,
    },
    dispose() {
      sessions.delete(token);
    },
    token,
    url,
  };
}

export async function ensureNepalAppToolsServer() {
  if (!serverPromise) {
    serverPromise = new Promise((resolve, reject) => {
      const server = http.createServer(handleRequest);

      server.once("error", reject);
      server.listen(0, "127.0.0.1", () => {
        const address = server.address() as AddressInfo;

        serverUrl = `http://127.0.0.1:${address.port}`;
        server.off("error", reject);
        resolve(server);
      });
    });
  }

  return serverPromise;
}

export async function closeNepalAppToolsServer() {
  const currentServerPromise = serverPromise;

  serverPromise = null;
  serverUrl = null;
  sessions.clear();

  if (!currentServerPromise) {
    return;
  }

  const server = await currentServerPromise.catch(() => null);

  if (!server) {
    return;
  }

  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (!error || serverCloseErrorCode(error) === "ERR_SERVER_NOT_RUNNING") {
        resolve();
        return;
      }

      reject(error);
    });
  });
}

function serverCloseErrorCode(error: Error) {
  return "code" in error && typeof error.code === "string"
    ? error.code
    : undefined;
}

async function handleRequest(
  request: http.IncomingMessage,
  response: http.ServerResponse
) {
  try {
    if (request.method !== "POST") {
      writeJson(response, 405, { error: "Only POST requests are supported." });
      return;
    }

    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    const toolName = decodeURIComponent(url.pathname.replace(/^\/tools\//u, ""));

    if (!toolName) {
      writeJson(response, 404, { error: "Missing tool name." });
      return;
    }

    const token = readBearerToken(request);
    const session = token ? sessions.get(token) : undefined;

    if (!session) {
      writeJson(response, 401, { error: "Invalid Nepal app tools token." });
      return;
    }

    const body = await readJsonBody(request);
    const result = await callNepalAppTool(toolName, body, session);

    writeJson(response, 200, { result });
  } catch (error) {
    writeJson(response, 500, {
      error: error instanceof Error ? error.message : "Nepal app tool failed.",
    });
  }
}

function readBearerToken(request: http.IncomingMessage) {
  const authorization = request.headers.authorization ?? "";
  const match = /^Bearer\s+(.+)$/iu.exec(
    Array.isArray(authorization) ? authorization[0] ?? "" : authorization
  );

  return match?.[1] ?? "";
}

function readJsonBody(request: http.IncomingMessage) {
  return new Promise<unknown>((resolve, reject) => {
    const chunks: Buffer[] = [];

    request.on("data", (chunk) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    request.on("error", reject);
    request.on("end", () => {
      const text = Buffer.concat(chunks).toString("utf8").trim();

      if (!text) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(text) as unknown);
      } catch (error) {
        reject(error);
      }
    });
  });
}

function writeJson(
  response: http.ServerResponse,
  statusCode: number,
  body: unknown
) {
  const content = Buffer.from(JSON.stringify(body), "utf8");

  response.writeHead(statusCode, {
    "Content-Length": content.byteLength,
    "Content-Type": "application/json",
  });
  response.end(content);
}
