# Kubernetes Pods Module

Comprehensive pod management and monitoring APIs for your DevOps dashboard.

## 📋 Available APIs

### 1. **List Pods in Namespace**
```
GET /k8s/pods/namespace/:namespace
Query params: labelSelector (optional)
```

**Use Case:** Pod overview page, filtered lists

**Response:**
```json
{
  "namespace": "production",
  "count": 12,
  "pods": [
    {
      "name": "app-deployment-abc123",
      "namespace": "production",
      "status": "Running",
      "ready": "2/2",
      "restarts": 3,
      "age": "5d12h",
      "ip": "10.244.0.15",
      "node": "node-1"
    }
  ]
}
```

**Frontend Example:**
```jsx
// List all pods
const { data } = useQuery(['pods', namespace], () =>
  fetch(`/k8s/pods/namespace/${namespace}`).then(r => r.json())
);

// Filter by label
const { data } = useQuery(['pods', namespace, 'app'], () =>
  fetch(`/k8s/pods/namespace/${namespace}?labelSelector=app=myapp`).then(r => r.json())
);
```

---

### 2. **Get Pod Details**
```
GET /k8s/pods/namespace/:namespace/pod/:name
```

**Use Case:** Pod detail modal, resource inspection

**Response:**
```json
{
  "metadata": {
    "name": "app-pod",
    "namespace": "production",
    "labels": {...},
    "annotations": {...}
  },
  "spec": {
    "containers": [
      {
        "name": "app",
        "image": "myapp:1.2.3",
        "ports": [...],
        "env": [...],
        "resources": {
          "requests": {"cpu": "100m", "memory": "128Mi"},
          "limits": {"cpu": "500m", "memory": "512Mi"}
        }
      }
    ],
    "volumes": [...]
  },
  "status": {
    "phase": "Running",
    "podIP": "10.244.0.15",
    "containerStatuses": [...]
  },
  "metrics": {
    "totalRestarts": 3,
    "containerCount": 2,
    "readyContainers": 2,
    "resourceRequests": {...},
    "resourceLimits": {...}
  }
}
```

---

### 3. **Get Pod Events**
```
GET /k8s/pods/namespace/:namespace/pod/:name/events
```

**Use Case:** Troubleshooting, debugging crashes

**Response:**
```json
{
  "namespace": "production",
  "podName": "app-pod",
  "eventCount": 5,
  "events": [
    {
      "type": "Warning",
      "reason": "BackOff",
      "message": "Back-off restarting failed container",
      "count": 3,
      "firstTimestamp": "2025-11-09T10:00:00Z",
      "lastTimestamp": "2025-11-09T10:05:00Z",
      "source": "kubelet"
    }
  ]
}
```

**Frontend Example:**
```jsx
const EventTimeline = ({ namespace, podName }) => {
  const { data } = useQuery(['events', namespace, podName], () =>
    fetch(`/k8s/pods/namespace/${namespace}/pod/${podName}/events`).then(r => r.json())
  );

  return (
    <Timeline>
      {data?.events.map(event => (
        <TimelineItem key={event.lastTimestamp} type={event.type}>
          <strong>{event.reason}</strong>: {event.message}
          <span>{formatTime(event.lastTimestamp)}</span>
        </TimelineItem>
      ))}
    </Timeline>
  );
};
```

---

### 4. **Get Pod Logs**
```
GET /k8s/pods/namespace/:namespace/pod/:name/logs
Query params:
  - container: container name (optional)
  - tail: number of lines (default: 100)
  - sinceSeconds: seconds to look back
  - timestamps: true/false
```

**Use Case:** Log viewer, debugging

**Response:**
```json
{
  "namespace": "production",
  "podName": "app-pod",
  "container": "app",
  "logs": "2025-11-09 10:00:00 Starting application...\n2025-11-09 10:00:01 Listening on port 8080\n",
  "lineCount": 2
}
```

**Frontend Example:**
```jsx
const LogViewer = ({ namespace, podName, container }) => {
  const [tail, setTail] = useState(100);
  const [timestamps, setTimestamps] = useState(true);

  const { data } = useQuery(
    ['logs', namespace, podName, container, tail, timestamps],
    () => fetch(
      `/k8s/pods/namespace/${namespace}/pod/${podName}/logs?` +
      `container=${container}&tail=${tail}&timestamps=${timestamps}`
    ).then(r => r.json())
  );

  return (
    <pre className="log-viewer">
      {data?.logs}
    </pre>
  );
};
```

---

### 5. **Stream Pod Logs (Real-time)** 🔥
```
GET /k8s/pods/namespace/:namespace/pod/:name/logs/stream
Query params:
  - container: container name (optional)
  - tail: number of lines to start with
```

**Use Case:** Live log monitoring, real-time debugging

**Returns:** Server-Sent Events (SSE) stream

**Frontend Example:**
```jsx
const LiveLogs = ({ namespace, podName, container }) => {
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    const eventSource = new EventSource(
      `/k8s/pods/namespace/${namespace}/pod/${podName}/logs/stream?container=${container}&tail=50`
    );

    eventSource.onmessage = (event) => {
      setLogs(prev => [...prev, event.data]);
    };

    eventSource.onerror = () => {
      eventSource.close();
    };

    return () => eventSource.close();
  }, [namespace, podName, container]);

  return (
    <div className="live-logs">
      {logs.map((log, i) => <div key={i}>{log}</div>)}
    </div>
  );
};
```

---

### 6. **Get Pod YAML**
```
GET /k8s/pods/namespace/:namespace/pod/:name/yaml
```

**Use Case:** Export, inspection, documentation

**Response:** Full pod manifest in JSON format (convert to YAML in frontend)

---

### 7. **Get Pod Containers**
```
GET /k8s/pods/namespace/:namespace/pod/:name/containers
```

**Use Case:** Container selector, multi-container pods

**Response:**
```json
{
  "namespace": "production",
  "podName": "app-pod",
  "containers": [
    {
      "name": "init-db",
      "image": "mysql:8.0",
      "type": "init-container"
    },
    {
      "name": "app",
      "image": "myapp:1.2.3",
      "type": "container"
    },
    {
      "name": "sidecar",
      "image": "logging:latest",
      "type": "container"
    }
  ]
}
```

---

### 8. **Get Pod Resource Usage (CPU/Memory)**
```
GET /k8s/pods/namespace/:namespace/pod/:name/metrics
```

**Use Case:** Resource monitoring, capacity planning

**Requirements:** Metrics-server must be installed

**Response:**
```json
{
  "namespace": "production",
  "podName": "app-pod",
  "metricsAvailable": true,
  "containers": [
    {
      "name": "app",
      "usage": {
        "cpu": "150m",
        "memory": "256Mi"
      }
    }
  ],
  "timestamp": "2025-11-09T10:00:00Z"
}
```

---

### 9. **Delete Pod (Restart)**
```
DELETE /k8s/pods/namespace/:namespace/pod/:name
```

**Use Case:** Force restart, kill hung pod

**Behavior:** If pod is managed by a controller (Deployment, StatefulSet, etc.), it will be recreated automatically.

**Response:**
```json
{
  "success": true,
  "message": "Pod app-pod deleted successfully",
  "namespace": "production",
  "podName": "app-pod"
}
```

**Frontend Example:**
```jsx
const RestartPodButton = ({ namespace, podName }) => {
  const queryClient = useQueryClient();

  const restartMutation = useMutation(
    () => fetch(`/k8s/pods/namespace/${namespace}/pod/${podName}`, {
      method: 'DELETE'
    }),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['pods', namespace]);
        toast.success('Pod restarted successfully');
      }
    }
  );

  return (
    <button 
      onClick={() => {
        if (confirm('Restart this pod?')) {
          restartMutation.mutate();
        }
      }}
    >
      Restart Pod
    </button>
  );
};
```

---

### 10. **Restart Deployment (Rollout Restart)**
```
POST /k8s/pods/namespace/:namespace/deployment/:name/restart
```

**Use Case:** Graceful rolling restart of all pods

**Behavior:** Performs a rolling restart of the deployment

**Response:**
```json
{
  "success": true,
  "message": "Deployment app-deployment restart initiated",
  "namespace": "production",
  "deploymentName": "app-deployment"
}
```

---

## 🎨 Complete Frontend Example

### Pod Management Dashboard

```jsx
import { useQuery, useMutation, useQueryClient } from 'react-query';

const PodDashboard = ({ namespace }) => {
  const queryClient = useQueryClient();

  // List pods
  const { data: pods } = useQuery(['pods', namespace], () =>
    fetch(`/k8s/pods/namespace/${namespace}`).then(r => r.json())
  );

  // Selected pod details
  const [selectedPod, setSelectedPod] = useState(null);
  const { data: podDetails } = useQuery(
    ['pod', namespace, selectedPod],
    () => fetch(`/k8s/pods/namespace/${namespace}/pod/${selectedPod}`).then(r => r.json()),
    { enabled: !!selectedPod }
  );

  // Pod events
  const { data: events } = useQuery(
    ['events', namespace, selectedPod],
    () => fetch(`/k8s/pods/namespace/${namespace}/pod/${selectedPod}/events`).then(r => r.json()),
    { enabled: !!selectedPod }
  );

  // Delete pod mutation
  const deletePod = useMutation(
    (podName) => fetch(`/k8s/pods/namespace/${namespace}/pod/${podName}`, {
      method: 'DELETE'
    }),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['pods', namespace]);
        setSelectedPod(null);
      }
    }
  );

  return (
    <div className="grid grid-cols-2 gap-4">
      {/* Pod List */}
      <div className="pod-list">
        <h2>Pods ({pods?.count})</h2>
        {pods?.pods.map(pod => (
          <div
            key={pod.name}
            onClick={() => setSelectedPod(pod.name)}
            className={`pod-item ${pod.status.toLowerCase()}`}
          >
            <div className="pod-name">{pod.name}</div>
            <div className="pod-status">
              <span className="status-badge">{pod.status}</span>
              <span className="ready-badge">{pod.ready}</span>
              <span className="restart-badge">↻ {pod.restarts}</span>
            </div>
            <div className="pod-age">{pod.age}</div>
          </div>
        ))}
      </div>

      {/* Pod Details */}
      {selectedPod && (
        <div className="pod-details">
          <h2>{selectedPod}</h2>

          {/* Actions */}
          <div className="actions">
            <button onClick={() => deletePod.mutate(selectedPod)}>
              Restart Pod
            </button>
          </div>

          {/* Details */}
          <div className="details-section">
            <h3>Containers</h3>
            {podDetails?.spec.containers.map(c => (
              <div key={c.name}>
                <strong>{c.name}</strong>: {c.image}
              </div>
            ))}
          </div>

          {/* Events */}
          <div className="events-section">
            <h3>Recent Events</h3>
            {events?.events.map((event, i) => (
              <div key={i} className={`event ${event.type.toLowerCase()}`}>
                <span className="reason">{event.reason}</span>
                <span className="message">{event.message}</span>
                <span className="time">{formatTime(event.lastTimestamp)}</span>
              </div>
            ))}
          </div>

          {/* Resource Usage */}
          <div className="metrics-section">
            <h3>Resource Usage</h3>
            <div className="metric">
              <label>CPU:</label>
              <div className="bar">
                {/* Usage bar */}
              </div>
            </div>
            <div className="metric">
              <label>Memory:</label>
              <div className="bar">
                {/* Usage bar */}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
```

---

## 🧪 Testing Commands

```bash
# List pods
curl http://localhost:3000/k8s/pods/namespace/erpnext | jq .

# Get pod details
curl http://localhost:3000/k8s/pods/namespace/erpnext/pod/frappe-app-79f779756d-gbj58 | jq .

# Get pod events
curl http://localhost:3000/k8s/pods/namespace/erpnext/pod/frappe-app-79f779756d-gbj58/events | jq .

# Get pod logs (last 50 lines with timestamps)
curl "http://localhost:3000/k8s/pods/namespace/erpnext/pod/frappe-app-79f779756d-gbj58/logs?tail=50&timestamps=true" | jq .

# Stream logs (real-time)
curl -N "http://localhost:3000/k8s/pods/namespace/erpnext/pod/frappe-app-79f779756d-gbj58/logs/stream?tail=10"

# Get containers
curl http://localhost:3000/k8s/pods/namespace/erpnext/pod/frappe-app-79f779756d-gbj58/containers | jq .

# Get resource usage
curl http://localhost:3000/k8s/pods/namespace/erpnext/pod/frappe-app-79f779756d-gbj58/metrics | jq .

# Delete pod (restart)
curl -X DELETE http://localhost:3000/k8s/pods/namespace/erpnext/pod/frappe-app-79f779756d-gbj58 | jq .

# Restart deployment
curl -X POST http://localhost:3000/k8s/pods/namespace/erpnext/deployment/frappe-app/restart | jq .
```

---

## 📊 Summary

| Feature | Endpoint | Frontend Complexity | Usefulness |
|---------|----------|-------------------|------------|
| List Pods | GET | ⭐ Easy | ⭐⭐⭐⭐⭐ |
| Pod Details | GET | ⭐⭐ Easy | ⭐⭐⭐⭐⭐ |
| Pod Events | GET | ⭐⭐ Easy | ⭐⭐⭐⭐⭐ |
| Pod Logs | GET | ⭐⭐ Easy | ⭐⭐⭐⭐⭐ |
| Stream Logs | SSE | ⭐⭐⭐ Medium | ⭐⭐⭐⭐⭐ |
| Get YAML | GET | ⭐ Easy | ⭐⭐⭐ |
| Get Containers | GET | ⭐ Easy | ⭐⭐⭐⭐ |
| Resource Usage | GET | ⭐⭐ Easy | ⭐⭐⭐⭐ |
| Delete Pod | DELETE | ⭐ Easy | ⭐⭐⭐⭐ |
| Restart Deployment | POST | ⭐ Easy | ⭐⭐⭐⭐ |

All APIs are production-ready and optimized for frontend integration! 🚀
