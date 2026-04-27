import cluster from "node:cluster";
import process from "node:process";
import { createServer, IncomingMessage, ServerResponse } from "node:http";
import { availableParallelism } from "node:os";
import { logger } from "./logger";
import { HealthCheck } from "./health-check";
import { WorkerMessage } from "./worker-message";
import { BACKEND_URL_LIST } from "./constants";
import { fork as forkProcess } from "node:child_process";
import path from "node:path";

const numCPUs = availableParallelism();

type ServerListener = (
  request: IncomingMessage,
  response: ServerResponse,
) => void;

export class Cluster {
  private workers: ReturnType<typeof cluster.fork>[] = [];

  constructor(
    private readonly serverListener: ServerListener,
    private readonly healthCheck: HealthCheck,
  ) {}

  private sendMessageToWorkers(message: WorkerMessage) {
    if (cluster.isPrimary) {
      this.workers.forEach((worker) => {
        worker.send(message);
      });
    }
  }

  start() {
    if (cluster.isPrimary) {
      for (let i = 0; i < numCPUs; i++) {
        const worker = cluster.fork();
        worker.on("message", (msg: WorkerMessage) => {
          if (msg.message === "add-server") {
            const port = msg.payload as number;
            const url = `http://localhost:${port}`;
            if (!BACKEND_URL_LIST.includes(url)) {
              BACKEND_URL_LIST.push(url);
              // Start the server process using ts-node
              const serverProcess = forkProcess(path.join(__dirname, "server/dynamic-server.ts"), [port.toString()], {
                execArgv: ["-r", "ts-node/register"],
              });
              serverProcess.on("error", (err) => logger.debug(`Dynamic server error: ${err}`));
              logger.debug(`Spawned new dynamic server on port ${port}`);
            }
          }
        });
        this.workers.push(worker);
      }
      cluster.on("exit", () => {
        cluster.fork();
      });
      this.healthCheck.init((healthyBackends) =>
        this.sendMessageToWorkers({
          message: "health-check",
          payload: healthyBackends,
        }),
      );
    } else {
      const server = createServer(this.serverListener);
      server.listen(3000, () => {
        logger.debug(`[${process.pid}] - Server listening on port 3000`);
      });
    }
  }
}
