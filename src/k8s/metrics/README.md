# Kubernetes Metrics Module

This module provides comprehensive metrics and monitoring capabilities for your Kubernetes cluster.

## Features

### 1. **Cluster Overview**
Get a high-level overview of your entire cluster.

**Endpoint:** `GET /k8s/metrics/cluster/overview`

**Returns:**
- Total counts: namespaces, nodes, pods, deployments, services
- Pod status distribution (Running, Pending, Failed, etc.)
- Deployment health (healthy, degraded, unavailable)
- Node health (ready, not ready)
- List of all namespaces

**Example Response:**
```json
{
  "cluster": {
    "namespaceCount": 10,
    "nodeCount": 3,
    "podCount": 45,
    "deploymentCount": 15,
    "serviceCount": 20
  },
  "podStatus": {
    "Running": 40,
    "Pending": 2,
    "Succeeded": 3,
    "Failed": 0,
    "Unknown": 0
  },
  "deploymentHealth": {
    "healthy": 12,
    "degraded": 2,
    "unavailable": 1,
    "total": 15
  },
  "nodeHealth": {
    "ready": 3,
    "notReady": 0,
    "total": 3
  },
  "namespaces": [...]
}
```

---

### 2. **Node Metrics**
Get detailed information about all nodes in the cluster.

**Endpoint:** `GET /k8s/metrics/nodes`

**Returns:**
- Node status (Ready/NotReady)
- Node roles
- Conditions (disk pressure, memory pressure, etc.)
- Capacity (CPU, memory, pods, storage)
- Allocatable resources
- Node info (OS, kernel, runtime, kubelet version)
- IP addresses

**Example Response:**
```json
{
  "nodeCount": 3,
  "nodes": [
    {
      "name": "node-1",
      "status": "Ready",
      "roles": ["master", "control-plane"],
      "conditions": [...],
      "capacity": {
        "cpu": "4",
        "memory": "16Gi",
        "pods": "110",
        "ephemeralStorage": "100Gi"
      },
      "allocatable": {
        "cpu": "3800m",
        "memory": "14Gi",
        "pods": "110",
        "ephemeralStorage": "90Gi"
      },
      "nodeInfo": {
        "osImage": "Ubuntu 22.04.3 LTS",
        "kernelVersion": "5.15.0-91-generic",
        "containerRuntime": "containerd://1.7.2",
        "kubeletVersion": "v1.28.0"
      }
    }
  ]
}
```

---

### 3. **Pod Metrics**
Get pod-level metrics for a specific namespace.

**Endpoint:** `GET /k8s/metrics/namespace/:namespace/pods`

**Returns:**
- Pod count
- Pod details (name, status, restart counts)
- Container metrics per pod
- Pod IP, node assignment
- Start time
- Metrics-server data (if available)

**Example Response:**
```json
{
  "namespace": "production",
  "podCount": 12,
  "pods": [
    {
      "name": "app-deployment-abc123",
      "namespace": "production",
      "status": "Running",
      "totalRestarts": 2,
      "containers": [
        {
          "name": "app",
          "restartCount": 2,
          "ready": true,
          "state": {
            "running": {
              "startedAt": "2025-11-09T10:30:00Z"
            }
          }
        }
      ],
      "startTime": "2025-11-08T15:20:00Z",
      "podIP": "10.244.0.15",
      "nodeName": "node-1"
    }
  ],
  "metricsServerAvailable": false
}
```

---

### 4. **Resource Quotas**
Get resource quota and limit ranges for a namespace.

**Endpoint:** `GET /k8s/metrics/namespace/:namespace/quotas`

**Returns:**
- Resource quotas (hard limits, current usage, percentage)
- Limit ranges
- Applies to: CPU, memory, storage, pods, services, etc.

**Example Response:**
```json
{
  "namespace": "production",
  "quotas": [
    {
      "name": "compute-quota",
      "namespace": "production",
      "resources": [
        {
          "name": "requests.cpu",
          "hard": "10",
          "used": "6",
          "percentUsed": 60
        },
        {
          "name": "requests.memory",
          "hard": "20Gi",
          "used": "12Gi",
          "percentUsed": 60
        },
        {
          "name": "persistentvolumeclaims",
          "hard": "10",
          "used": "5",
          "percentUsed": 50
        }
      ]
    }
  ],
  "limitRanges": [
    {
      "name": "mem-limit-range",
      "namespace": "production",
      "limits": [
        {
          "type": "Container",
          "max": { "memory": "2Gi" },
          "min": { "memory": "100Mi" },
          "default": { "memory": "512Mi" }
        }
      ]
    }
  ]
}
```

---

### 5. **Persistent Volume Status**
Get storage information including PVs, PVCs, and Storage Classes.

**Endpoint:** `GET /k8s/metrics/storage`

**Returns:**
- All Persistent Volumes
- All Persistent Volume Claims (across all namespaces)
- Storage Classes
- Capacity, access modes, reclaim policies

**Example Response:**
```json
{
  "persistentVolumes": {
    "count": 15,
    "volumes": [
      {
        "name": "pv-mysql-data",
        "capacity": "50Gi",
        "storageClass": "standard",
        "accessModes": ["ReadWriteOnce"],
        "status": "Bound",
        "claimRef": {
          "namespace": "databases",
          "name": "mysql-pvc"
        },
        "reclaimPolicy": "Retain"
      }
    ]
  },
  "persistentVolumeClaims": {
    "count": 12,
    "claims": [
      {
        "name": "mysql-pvc",
        "namespace": "databases",
        "status": "Bound",
        "volumeName": "pv-mysql-data",
        "storageClass": "standard",
        "requestedStorage": "50Gi",
        "allocatedStorage": "50Gi"
      }
    ]
  },
  "storageClasses": {
    "count": 3,
    "classes": [
      {
        "name": "standard",
        "provisioner": "kubernetes.io/hostpath",
        "reclaimPolicy": "Delete",
        "volumeBindingMode": "Immediate",
        "allowVolumeExpansion": true
      }
    ]
  }
}
```

---

### 6. **Namespace PVC Status**
Get PVC information for a specific namespace.

**Endpoint:** `GET /k8s/metrics/namespace/:namespace/pvcs`

**Returns:**
- PVC count
- Detailed PVC information for the namespace

---

## Usage Examples

### Using cURL

```bash
# Get cluster overview
curl http://localhost:3000/k8s/metrics/cluster/overview | jq .

# Get node metrics
curl http://localhost:3000/k8s/metrics/nodes | jq .

# Get pod metrics for namespace
curl http://localhost:3000/k8s/metrics/namespace/production/pods | jq .

# Get resource quotas
curl http://localhost:3000/k8s/metrics/namespace/production/quotas | jq .

# Get storage overview
curl http://localhost:3000/k8s/metrics/storage | jq .

# Get namespace PVCs
curl http://localhost:3000/k8s/metrics/namespace/databases/pvcs | jq .
```

---

## Notes

- **Metrics Server**: CPU and memory usage metrics require the Kubernetes Metrics Server to be installed. If not available, basic pod information is still returned.
- **Permissions**: Ensure your kubeconfig has sufficient permissions to read cluster resources.
- **Performance**: The cluster overview endpoint queries multiple resources and may take a few seconds on large clusters.

---

## Future Enhancements

- Real-time CPU/memory usage from metrics-server
- Historical metrics storage
- Alerting based on thresholds
- Custom metric aggregations
- Resource usage trends over time
