# Kubernetes Monitor - API Endpoints

## Resource Management APIs

### Namespaces
- **GET** `/k8s/namespaces` - List all namespaces
- **GET** `/k8s/namespace/:name/resources` - Get all resources in a namespace (deployments, services, ingresses, pods)

### Deployments
- **DELETE** `/k8s/namespace/:namespace/deployment/:name` - Delete a deployment
- **PATCH** `/k8s/namespace/:namespace/deployment/:name` - Update/patch a deployment

### Services
- **DELETE** `/k8s/namespace/:namespace/service/:name` - Delete a service

### Ingresses
- **DELETE** `/k8s/namespace/:namespace/ingress/:name` - Delete an ingress

---

## Pod Management APIs 🆕

### List & Details
- **GET** `/k8s/pods/namespace/:namespace` - List all pods in namespace
  - Query: `labelSelector` - Filter by labels
- **GET** `/k8s/pods/namespace/:namespace/pod/:name` - Get detailed pod information

### Monitoring
- **GET** `/k8s/pods/namespace/:namespace/pod/:name/events` - Get pod-related events
- **GET** `/k8s/pods/namespace/:namespace/pod/:name/metrics` - Get CPU/memory usage

### Logs
- **GET** `/k8s/pods/namespace/:namespace/pod/:name/logs` - Get pod logs
  - Query: `container`, `tail`, `sinceSeconds`, `timestamps`
- **GET** `/k8s/pods/namespace/:namespace/pod/:name/logs/stream` - Stream logs in real-time (SSE)
  - Query: `container`, `tail`

### Utilities
- **GET** `/k8s/pods/namespace/:namespace/pod/:name/containers` - List all containers in pod
- **GET** `/k8s/pods/namespace/:namespace/pod/:name/yaml` - Get pod YAML manifest

### Actions
- **DELETE** `/k8s/pods/namespace/:namespace/pod/:name` - Delete/restart a pod
- **POST** `/k8s/pods/namespace/:namespace/deployment/:name/restart` - Rollout restart deployment

---

## Metrics & Monitoring APIs

### Cluster Overview
- **GET** `/k8s/metrics/cluster/overview`
  - Returns: Total counts, pod status distribution, deployment health, node health
  - Use case: Dashboard overview, health monitoring

### Node Metrics
- **GET** `/k8s/metrics/nodes`
  - Returns: Node status, capacity, allocatable resources, system info
  - Use case: Capacity planning, node health monitoring

### Pod Metrics
- **GET** `/k8s/metrics/namespace/:namespace/pods`
  - Returns: Pod details, restart counts, container statuses
  - Use case: Application health, debugging restarts

### Resource Quotas
- **GET** `/k8s/metrics/namespace/:namespace/quotas`
  - Returns: Resource quotas, limit ranges, usage percentages
  - Use case: Cost management, capacity planning

### Storage
- **GET** `/k8s/metrics/storage`
  - Returns: All PVs, PVCs, and Storage Classes
  - Use case: Storage capacity planning, claim management

- **GET** `/k8s/metrics/namespace/:namespace/pvcs`
  - Returns: PVCs for specific namespace
  - Use case: Namespace-level storage monitoring

---

## Quick Test Commands

```bash
# Resource Management
curl http://localhost:3000/k8s/namespaces | jq .
curl http://localhost:3000/k8s/namespace/erpnext/resources | jq .

# Pod Management
curl http://localhost:3000/k8s/pods/namespace/erpnext | jq .
curl http://localhost:3000/k8s/pods/namespace/erpnext/pod/POD_NAME | jq .
curl http://localhost:3000/k8s/pods/namespace/erpnext/pod/POD_NAME/events | jq .
curl http://localhost:3000/k8s/pods/namespace/erpnext/pod/POD_NAME/logs?tail=50 | jq .
curl -N http://localhost:3000/k8s/pods/namespace/erpnext/pod/POD_NAME/logs/stream
curl http://localhost:3000/k8s/pods/namespace/erpnext/pod/POD_NAME/containers | jq .
curl http://localhost:3000/k8s/pods/namespace/erpnext/pod/POD_NAME/metrics | jq .

# Metrics
curl http://localhost:3000/k8s/metrics/cluster/overview | jq .
curl http://localhost:3000/k8s/metrics/nodes | jq .
curl http://localhost:3000/k8s/metrics/namespace/erpnext/pods | jq .
curl http://localhost:3000/k8s/metrics/namespace/erpnext/quotas | jq .
curl http://localhost:3000/k8s/metrics/storage | jq .
curl http://localhost:3000/k8s/metrics/namespace/erpnext/pvcs | jq .
```

---

## Response Examples

### Cluster Overview
```json
{
  "cluster": {
    "namespaceCount": 10,
    "nodeCount": 1,
    "podCount": 10,
    "deploymentCount": 5,
    "serviceCount": 7
  },
  "podStatus": {
    "Running": 9,
    "Pending": 0,
    "Succeeded": 1,
    "Failed": 0,
    "Unknown": 0
  },
  "deploymentHealth": {
    "healthy": 5,
    "degraded": 0,
    "unavailable": 0,
    "total": 5
  },
  "nodeHealth": {
    "ready": 1,
    "notReady": 0,
    "total": 1
  }
}
```

### Node Metrics
```json
{
  "nodeCount": 1,
  "nodes": [
    {
      "name": "dev",
      "status": "Ready",
      "capacity": {
        "cpu": "8",
        "memory": "32083360Ki",
        "pods": "110"
      },
      "nodeInfo": {
        "osImage": "Ubuntu 25.10",
        "kubeletVersion": "v1.29.15"
      }
    }
  ]
}
```

### Storage
```json
{
  "persistentVolumes": {
    "count": 9,
    "volumes": [...]
  },
  "persistentVolumeClaims": {
    "count": 9,
    "claims": [
      {
        "name": "data-frappe-bench-mariadb-0",
        "namespace": "erpnext",
        "status": "Bound",
        "requestedStorage": "8Gi",
        "allocatedStorage": "8Gi"
      }
    ]
  },
  "storageClasses": {
    "count": 2,
    "classes": [...]
  }
}
```

---

## Feature Checklist

✅ **Resource Metrics**
- ✅ Pod metrics - restart counts, status, container details
- ✅ Node metrics - health, capacity, allocatable resources
- ✅ Cluster overview - total counts across namespaces
- ✅ Resource quotas - namespace limits and usage
- ✅ PV/PVC status - storage usage and claims

✅ **Resource Management**
- ✅ List namespaces
- ✅ Get namespace resources (deployments, services, ingresses, pods)
- ✅ Delete deployments, services, ingresses
- ✅ Update/patch deployments

✅ **Pod Management** 🆕
- ✅ List pods with filtering (by labels)
- ✅ Detailed pod information (spec, status, metadata)
- ✅ Pod events (warnings, errors, scheduling issues)
- ✅ Pod logs (with tail, timestamps, time range)
- ✅ Real-time log streaming (Server-Sent Events)
- ✅ Container list and details
- ✅ Pod resource usage (CPU/memory via metrics-server)
- ✅ Pod restart/delete operations
- ✅ Deployment rollout restart
- ✅ Export pod YAML

🔄 **Coming Soon**
- Scale deployments
- ConfigMap/Secret management
- Exec into pods (WebSocket terminal)
- Port forwarding
- Pod file browser

---

## Architecture

```
src/k8s/
├── k8s.controller.ts       # Resource management endpoints
├── k8s.service.ts          # Core K8s operations
├── k8s.module.ts           # Main module
├── metrics/
│   ├── metrics.controller.ts  # Metrics endpoints
│   ├── metrics.service.ts     # Metrics logic
│   ├── metrics.module.ts      # Metrics module
│   └── README.md              # Detailed metrics docs
└── pods/                   # 🆕 Pod management module
    ├── pods.controller.ts     # Pod endpoints (10 APIs)
    ├── pods.service.ts        # Pod operations (~500 lines)
    ├── pods.module.ts         # Pod module
    └── README.md              # Pod API docs + frontend examples
```

---

## Notes

- All endpoints return timestamps for data freshness tracking
- Error handling includes detailed logging
- Supports both in-cluster and external kubeconfig access
- Response structures include fallbacks for different K8s API versions
- Metrics server integration is optional (graceful degradation)
