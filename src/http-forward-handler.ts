import { IncomingMessage, request, ServerResponse } from "node:http";
import { BACKEND_URL_LIST } from "./constants";
import { logger } from "./logger";
import process from "node:process";
import { WorkerMessage } from "./worker-message";

export class HttpForwardHandler {
  private lastUsedServerIndex = 0;

  constructor(private backendURLList: string[] = BACKEND_URL_LIST) {
    this.registerHealthCheckListener();
  }

  private validateIncomingURL(url: string | undefined): asserts url is string {
    if (!url) {
      throw new Error("No url provided");
    }
  }

  private registerHealthCheckListener() {
    process.on("message", ({ message, payload }: WorkerMessage) => {
      if (message === "health-check" && Array.isArray(payload)) {
        this.backendURLList = payload;
      }
    });
  }

  private handleServerIncomingMessage(
    incomingMessage: IncomingMessage,
    serverResponse: ServerResponse,
  ) {
    serverResponse.writeHead(
      incomingMessage.statusCode || 200,
      incomingMessage.headers
    );
    incomingMessage.on("data", (chunk) => {
      serverResponse.write(chunk);
    });
    incomingMessage.on("end", () => {
      logger.debug(`Response ended`);
      serverResponse.end();
    });
    incomingMessage.on("error", () => {
      serverResponse.end();
    });
  }

  get serverURL(): string {
    const serversAvailable = this.backendURLList.length;
    if (serversAvailable > 1) {
      this.lastUsedServerIndex =
        (this.lastUsedServerIndex + 1) % serversAvailable;
      return this.backendURLList[this.lastUsedServerIndex];
    }
    return this.backendURLList[0];
  }

  public handle(serverRequest: IncomingMessage, response: ServerResponse) {
    this.validateIncomingURL(serverRequest.url);

    if (serverRequest.method === "OPTIONS" && serverRequest.url === "/admin/add-server") {
      response.writeHead(204, {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type"
      });
      response.end();
      return;
    }

    if (serverRequest.method === "POST" && serverRequest.url === "/admin/add-server") {
      let body = "";
      serverRequest.on("data", chunk => { body += chunk.toString(); });
      serverRequest.on("end", () => {
        try {
          const { port } = JSON.parse(body);
          if (process.send) {
            process.send({ message: "add-server", payload: port });
          }
          response.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
          response.end(JSON.stringify({ success: true, port }));
        } catch(e) {
          response.writeHead(400, { "Access-Control-Allow-Origin": "*" });
          response.end("Bad Request");
        }
      });
      return;
    }

    const url = new URL(serverRequest.url, this.serverURL);
    const options = {
      method: serverRequest.method,
      headers: serverRequest.headers,
    };
    logger.debug(`Forwarding request to ${url}`);
    logger.debug(`Forwarding request with options ${JSON.stringify(options)}`);
    const forwarded = request(url, options, (backendResponse) =>
      this.handleServerIncomingMessage(backendResponse, response),
    );
    forwarded.on("error", () => {
      response.end();
    });
    forwarded.end();
  }
}
