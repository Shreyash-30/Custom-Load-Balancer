import * as http from "node:http";

const port = parseInt(process.argv[2] || "8083", 10);

const server = http.createServer((req, res) => {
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
  console.log(`Server ${port} received a request!`);
  
  let sum = 0;
  for (let i = 0; i < 1e7; i++) {
    sum += i;
  }
  
  res.setHeader("Content-Type", "application/json");
  res.statusCode = 200;
  res.end(JSON.stringify({ server: port, message: `Hello from Server ${port}!` }));
});

server.on("error", (err) => console.error(err));

server.listen(port, () => {
  console.log(`Dynamic server listening on port ${port}`);
});
