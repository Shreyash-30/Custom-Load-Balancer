import * as http from "node:http";

export const server8080 = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS, PUT, PATCH, DELETE");
  res.setHeader("Access-Control-Allow-Headers", "X-Requested-With,content-type");
  
  if (req.method === "OPTIONS") {
    res.writeHead(200);
    res.end();
    return;
  }

  req.on("error", (err) => console.error(err));
  res.on("error", (err) => console.error(err));
  console.log("Server 8080 received a request!");
  
  let sum = 0;
  for (let i = 0; i < 1e7; i++) {
    sum += i;
  }
  
  res.setHeader("Content-Type", "application/json");
  res.statusCode = 200;
  res.end(JSON.stringify({ server: 8080, message: "Hello from Server 8080!" }));
});
server8080.on("error", (err) => console.error(err));

