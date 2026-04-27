import { useState, useEffect, useRef } from "react";
import { Server, Activity, ArrowRight, ServerCrash, Cpu, Globe, Plus } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import "./App.css";

function App() {
  const [requests, setRequests] = useState<{ id: string; server: string; time: Date }[]>([]);
  const [isAutoRequesting, setIsAutoRequesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastServerIndex, setLastServerIndex] = useState<number | null>(null);
  const autoReqRef = useRef<number | null>(null);

  const [servers, setServers] = useState<string[]>(["8080", "8081", "8082"]);
  const [isAddingServer, setIsAddingServer] = useState(false);
  const colors = ["#8b5cf6", "#3b82f6", "#10b981", "#f59e0b", "#ec4899", "#14b8a6", "#84cc16", "#06b6d4"];

  const sendRequest = async () => {
    try {
      setError(null);
      const start = Date.now();
      const res = await fetch("http://localhost:3000");
      if (!res.ok) throw new Error("Load balancer responded with error");
      const data = await res.json();
      
      const serverStr = data.server.toString();
      setRequests(prev => [...prev.slice(-49), { 
        id: Math.random().toString(36).substr(2, 9),
        server: serverStr, 
        time: new Date() 
      }]);
      setLastServerIndex(servers.indexOf(serverStr));
    } catch (err: any) {
      setError(err.message || "Failed to reach load balancer");
    }
  };

  useEffect(() => {
    if (isAutoRequesting) {
      autoReqRef.current = window.setInterval(() => {
        sendRequest();
      }, 500);
    } else if (autoReqRef.current) {
      clearInterval(autoReqRef.current);
    }
    return () => {
      if (autoReqRef.current) clearInterval(autoReqRef.current);
    };
  }, [isAutoRequesting, servers]);

  const addServer = async () => {
    if (isAddingServer) return;
    setIsAddingServer(true);
    try {
      const nextPort = Math.max(...servers.map(Number)) + 1;
      const res = await fetch("http://localhost:3000/admin/add-server", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ port: nextPort })
      });
      if (!res.ok) throw new Error("Failed to add server");
      setServers(prev => [...prev, nextPort.toString()]);
    } catch (err: any) {
      setError(err.message || "Failed to add server");
    } finally {
      setIsAddingServer(false);
    }
  };

  const stats = servers.map(s => ({
    name: `Port ${s}`,
    count: requests.filter(r => r.server === s).length,
    server: s
  }));

  return (
    <div className="app-container">
      <div className="background-gradient"></div>
      
      <header className="header">
        <div className="logo">
          <Globe className="icon-pulse" size={32} color="#8b5cf6" />
          <h1>Nexus Load Balancer</h1>
        </div>
        <div className="controls">
          <button 
            className="btn btn-primary"
            onClick={addServer}
            disabled={isAddingServer}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#8b5cf6' }}
          >
            <Plus size={18} /> Add Server
          </button>
          <button 
            className="btn btn-primary"
            onClick={sendRequest}
            disabled={isAutoRequesting}
          >
            Send Request
          </button>
          <button 
            className={`btn ${isAutoRequesting ? 'btn-danger' : 'btn-success'}`}
            onClick={() => setIsAutoRequesting(!isAutoRequesting)}
          >
            {isAutoRequesting ? 'Stop Auto-Traffic' : 'Start Auto-Traffic'}
          </button>
        </div>
      </header>

      {error && (
        <div className="error-banner">
          <ServerCrash size={20} />
          <span>{error} - Make sure your load balancer and servers are running!</span>
        </div>
      )}

      <main className="dashboard">
        <section className="architecture-panel glass-panel">
          <h2 className="panel-title"><Activity size={20} /> Real-time Routing</h2>
          <div className="architecture-diagram">
            
            <div className="client-node">
              <Cpu size={32} />
              <span>Client</span>
            </div>

            <div className="connections">
              <ArrowRight className="animated-arrow" />
            </div>

            <div className="load-balancer">
              <Globe size={40} />
              <span>Load Balancer</span>
              <span className="port">Port 3000</span>
            </div>

            <div className="connections diverging">
              {servers.map((server, idx) => (
                <div key={`line-${server}`} className={`line ${lastServerIndex === idx ? 'active' : ''}`}></div>
              ))}
            </div>

            <div className="server-cluster">
              {servers.map((server, idx) => {
                const isActive = lastServerIndex === idx;
                const count = stats.find(s => s.server === server)?.count || 0;
                return (
                  <div key={server} className={`server-node ${isActive ? 'active-pulse' : ''}`} style={{ borderColor: isActive ? colors[idx] : 'var(--border-color)' }}>
                    <Server size={28} color={colors[idx]} />
                    <h3>Server {server}</h3>
                    <div className="metric">
                      <span className="metric-value">{count}</span>
                      <span className="metric-label">requests</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <div className="bottom-row">
          <section className="chart-panel glass-panel">
            <h2 className="panel-title">Traffic Distribution</h2>
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats}>
                  <XAxis dataKey="name" stroke="#a1a1aa" />
                  <YAxis allowDecimals={false} stroke="#a1a1aa" />
                  <Tooltip 
                    cursor={{fill: 'rgba(255,255,255,0.05)'}}
                    contentStyle={{ backgroundColor: '#18181b', border: '1px solid #27272a', borderRadius: '8px' }}
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {stats.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="log-panel glass-panel">
            <h2 className="panel-title">Recent Requests</h2>
            <div className="log-list">
              {requests.length === 0 ? (
                <div className="empty-state">No requests sent yet</div>
              ) : (
                requests.slice().reverse().map((req, i) => (
                  <div key={req.id} className="log-item fade-in">
                    <span className="log-time">{req.time.toLocaleTimeString()}</span>
                    <span className="log-action">Routed to</span>
                    <span className="log-server" style={{ color: colors[servers.indexOf(req.server)] }}>
                      Port {req.server}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

export default App;
