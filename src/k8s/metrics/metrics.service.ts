import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';

@Injectable()
export class MetricsService {
  private readonly logger = new Logger(MetricsService.name);
  private k8sCore: any;
  private k8sApps: any;
  private k8sStorage: any;
  private k8sMetrics: any;
  private initPromise: Promise<void>;

  constructor() {
    this.initPromise = (async () => {
      try {
        const k8s = await import('@kubernetes/client-node');
        const kc = new k8s.KubeConfig();

        if (process.env.KUBERNETES_SERVICE_HOST) {
          kc.loadFromCluster();
          this.logger.log('Running inside Kubernetes cluster');
        } else {
          const kubeconfigPath =
            '/home/arffy/playground/arffy-monitor/src/conf/kubeconfig.yaml';

          if (!fs.existsSync(kubeconfigPath)) {
            throw new Error(`Kubeconfig file not found at ${kubeconfigPath}`);
          }
          kc.loadFromFile(kubeconfigPath);
          this.logger.log(`Loaded kubeconfig from ${kubeconfigPath}`);
        }

        // Initialize APIs
        this.k8sCore = kc.makeApiClient(k8s.CoreV1Api);
        this.k8sApps = kc.makeApiClient(k8s.AppsV1Api);
        this.k8sStorage = kc.makeApiClient(k8s.StorageV1Api);
        // Metrics API requires metrics-server to be installed
        this.k8sMetrics = new k8s.Metrics(kc);
      } catch (err) {
        this.logger.error('Failed to initialize Kubernetes client', err);
        throw err;
      }
    })();
  }

  // Get pod metrics for a namespace
  async getPodMetrics(namespace: string) {
    await this.initPromise;
    try {
      // Get pods to calculate restart counts
      const podsResp = await this.k8sCore.listNamespacedPod({ namespace });
      const pods = (podsResp.body?.items || podsResp.items || []);

      const podMetrics = pods.map((pod: any) => {
        const containerStatuses = pod.status?.containerStatuses || [];
        const totalRestarts = containerStatuses.reduce(
          (sum: number, cs: any) => sum + (cs.restartCount || 0),
          0,
        );

        const containerMetrics = containerStatuses.map((cs: any) => ({
          name: cs.name,
          restartCount: cs.restartCount || 0,
          ready: cs.ready || false,
          state: cs.state,
        }));

        return {
          name: pod.metadata?.name,
          namespace: pod.metadata?.namespace,
          status: pod.status?.phase,
          totalRestarts,
          containers: containerMetrics,
          startTime: pod.status?.startTime,
          podIP: pod.status?.podIP,
          nodeName: pod.spec?.nodeName,
        };
      });

      // Try to get metrics-server data if available
      let metricsData = null;
      try {
        const metricsResp = await this.k8sMetrics.getPodMetrics(namespace);
        metricsData = metricsResp;
      } catch (error) {
        this.logger.warn(
          'Metrics server not available or metrics not accessible',
        );
      }

      return {
        namespace,
        podCount: podMetrics.length,
        pods: podMetrics,
        metricsServerAvailable: !!metricsData,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error(`Failed to get pod metrics for ${namespace}:`, error);
      throw error;
    }
  }

  // Get node metrics
  async getNodeMetrics() {
    await this.initPromise;
    try {
      const nodesResp = await this.k8sCore.listNode();
      const nodes = (nodesResp.body?.items || nodesResp.items || []);

      const nodeMetrics = nodes.map((node: any) => {
        const conditions = node.status?.conditions || [];
        const readyCondition = conditions.find((c: any) => c.type === 'Ready');

        const capacity = node.status?.capacity || {};
        const allocatable = node.status?.allocatable || {};

        return {
          name: node.metadata?.name,
          status: readyCondition?.status === 'True' ? 'Ready' : 'NotReady',
          roles: this.getNodeRoles(node),
          conditions: conditions.map((c: any) => ({
            type: c.type,
            status: c.status,
            reason: c.reason,
            message: c.message,
          })),
          capacity: {
            cpu: capacity.cpu,
            memory: capacity.memory,
            pods: capacity.pods,
            ephemeralStorage: capacity['ephemeral-storage'],
          },
          allocatable: {
            cpu: allocatable.cpu,
            memory: allocatable.memory,
            pods: allocatable.pods,
            ephemeralStorage: allocatable['ephemeral-storage'],
          },
          nodeInfo: {
            osImage: node.status?.nodeInfo?.osImage,
            kernelVersion: node.status?.nodeInfo?.kernelVersion,
            containerRuntime: node.status?.nodeInfo?.containerRuntimeVersion,
            kubeletVersion: node.status?.nodeInfo?.kubeletVersion,
          },
          addresses: node.status?.addresses,
          creationTimestamp: node.metadata?.creationTimestamp,
        };
      });

      return {
        nodeCount: nodeMetrics.length,
        nodes: nodeMetrics,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error('Failed to get node metrics:', error);
      throw error;
    }
  }

  // Get cluster overview
  async getClusterOverview() {
    await this.initPromise;
    try {
      // Get all namespaces
      const namespacesResp = await this.k8sCore.listNamespace();
      const namespaces = (namespacesResp.body?.items || namespacesResp.items || []);

      // Get all pods
      const allPodsResp = await this.k8sCore.listPodForAllNamespaces();
      const allPods = (allPodsResp.body?.items || allPodsResp.items || []);

      // Get all deployments
      const allDeploymentsResp = await this.k8sApps.listDeploymentForAllNamespaces();
      const allDeployments = (allDeploymentsResp.body?.items || allDeploymentsResp.items || []);

      // Get all services
      const allServicesResp = await this.k8sCore.listServiceForAllNamespaces();
      const allServices = (allServicesResp.body?.items || allServicesResp.items || []);

      // Get all nodes
      const nodesResp = await this.k8sCore.listNode();
      const nodes = (nodesResp.body?.items || nodesResp.items || []);

      // Calculate pod status distribution
      const podStatusCounts = this.calculatePodStatusCounts(allPods);

      // Calculate deployment health
      const deploymentHealth = this.calculateDeploymentHealth(allDeployments);

      // Calculate node health
      const nodeHealth = this.calculateNodeHealth(nodes);

      return {
        cluster: {
          namespaceCount: namespaces.length,
          nodeCount: nodes.length,
          podCount: allPods.length,
          deploymentCount: allDeployments.length,
          serviceCount: allServices.length,
        },
        podStatus: podStatusCounts,
        deploymentHealth,
        nodeHealth,
        namespaces: namespaces.map((ns: any) => ({
          name: ns.metadata?.name,
          status: ns.status?.phase,
          creationTimestamp: ns.metadata?.creationTimestamp,
        })),
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error('Failed to get cluster overview:', error);
      throw error;
    }
  }

  // Get resource quotas for a namespace
  async getResourceQuotas(namespace: string) {
    await this.initPromise;
    try {
      const quotasResp = await this.k8sCore.listNamespacedResourceQuota({ namespace });
      const quotas = (quotasResp.body?.items || quotasResp.items || []);

      const quotaDetails = quotas.map((quota: any) => {
        const hard = quota.status?.hard || {};
        const used = quota.status?.used || {};

        const resources = Object.keys(hard).map((resourceName) => {
          const hardValue = hard[resourceName];
          const usedValue = used[resourceName] || '0';
          
          return {
            name: resourceName,
            hard: hardValue,
            used: usedValue,
            percentUsed: this.calculatePercentage(usedValue, hardValue),
          };
        });

        return {
          name: quota.metadata?.name,
          namespace: quota.metadata?.namespace,
          resources,
          creationTimestamp: quota.metadata?.creationTimestamp,
        };
      });

      // Also get LimitRanges
      const limitRangesResp = await this.k8sCore.listNamespacedLimitRange({ namespace });
      const limitRanges = (limitRangesResp.body?.items || limitRangesResp.items || []);

      const limitRangeDetails = limitRanges.map((lr: any) => ({
        name: lr.metadata?.name,
        namespace: lr.metadata?.namespace,
        limits: lr.spec?.limits || [],
      }));

      return {
        namespace,
        quotas: quotaDetails,
        limitRanges: limitRangeDetails,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error(`Failed to get resource quotas for ${namespace}:`, error);
      throw error;
    }
  }

  // Get Persistent Volume and PVC status
  async getPVStatus() {
    await this.initPromise;
    try {
      // Get all PersistentVolumes
      const pvsResp = await this.k8sCore.listPersistentVolume();
      const pvs = (pvsResp.body?.items || pvsResp.items || []);

      const pvDetails = pvs.map((pv: any) => ({
        name: pv.metadata?.name,
        capacity: pv.spec?.capacity?.storage,
        storageClass: pv.spec?.storageClassName,
        accessModes: pv.spec?.accessModes,
        status: pv.status?.phase,
        claimRef: pv.spec?.claimRef,
        volumeMode: pv.spec?.volumeMode,
        reclaimPolicy: pv.spec?.persistentVolumeReclaimPolicy,
        creationTimestamp: pv.metadata?.creationTimestamp,
      }));

      // Get all PersistentVolumeClaims across all namespaces
      const pvcsResp = await this.k8sCore.listPersistentVolumeClaimForAllNamespaces();
      const pvcs = (pvcsResp.body?.items || pvcsResp.items || []);

      const pvcDetails = pvcs.map((pvc: any) => ({
        name: pvc.metadata?.name,
        namespace: pvc.metadata?.namespace,
        status: pvc.status?.phase,
        volumeName: pvc.spec?.volumeName,
        storageClass: pvc.spec?.storageClassName,
        accessModes: pvc.spec?.accessModes,
        requestedStorage: pvc.spec?.resources?.requests?.storage,
        allocatedStorage: pvc.status?.capacity?.storage,
        volumeMode: pvc.spec?.volumeMode,
        creationTimestamp: pvc.metadata?.creationTimestamp,
      }));

      // Get StorageClasses
      const storageClassesResp = await this.k8sStorage.listStorageClass();
      const storageClasses = (storageClassesResp.body?.items || storageClassesResp.items || []);

      const scDetails = storageClasses.map((sc: any) => ({
        name: sc.metadata?.name,
        provisioner: sc.provisioner,
        reclaimPolicy: sc.reclaimPolicy,
        volumeBindingMode: sc.volumeBindingMode,
        allowVolumeExpansion: sc.allowVolumeExpansion,
      }));

      return {
        persistentVolumes: {
          count: pvDetails.length,
          volumes: pvDetails,
        },
        persistentVolumeClaims: {
          count: pvcDetails.length,
          claims: pvcDetails,
        },
        storageClasses: {
          count: scDetails.length,
          classes: scDetails,
        },
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error('Failed to get PV/PVC status:', error);
      throw error;
    }
  }

  // Get PVC status for a specific namespace
  async getNamespacePVCStatus(namespace: string) {
    await this.initPromise;
    try {
      const pvcsResp = await this.k8sCore.listNamespacedPersistentVolumeClaim({ namespace });
      const pvcs = (pvcsResp.body?.items || pvcsResp.items || []);

      const pvcDetails = pvcs.map((pvc: any) => ({
        name: pvc.metadata?.name,
        namespace: pvc.metadata?.namespace,
        status: pvc.status?.phase,
        volumeName: pvc.spec?.volumeName,
        storageClass: pvc.spec?.storageClassName,
        accessModes: pvc.spec?.accessModes,
        requestedStorage: pvc.spec?.resources?.requests?.storage,
        allocatedStorage: pvc.status?.capacity?.storage,
        volumeMode: pvc.spec?.volumeMode,
        creationTimestamp: pvc.metadata?.creationTimestamp,
      }));

      return {
        namespace,
        pvcCount: pvcDetails.length,
        pvcs: pvcDetails,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error(`Failed to get PVC status for ${namespace}:`, error);
      throw error;
    }
  }

  // Helper methods
  private getNodeRoles(node: any): string[] {
    const labels = node.metadata?.labels || {};
    const roles: string[] = [];

    Object.keys(labels).forEach((label) => {
      if (label.startsWith('node-role.kubernetes.io/')) {
        roles.push(label.replace('node-role.kubernetes.io/', ''));
      }
    });

    return roles.length > 0 ? roles : ['<none>'];
  }

  private calculatePodStatusCounts(pods: any[]) {
    const counts = {
      Running: 0,
      Pending: 0,
      Succeeded: 0,
      Failed: 0,
      Unknown: 0,
    };

    pods.forEach((pod: any) => {
      const phase = pod.status?.phase || 'Unknown';
      if (counts[phase] !== undefined) {
        counts[phase]++;
      } else {
        counts.Unknown++;
      }
    });

    return counts;
  }

  private calculateDeploymentHealth(deployments: any[]) {
    let healthy = 0;
    let degraded = 0;
    let unavailable = 0;

    deployments.forEach((deployment: any) => {
      const desired = deployment.spec?.replicas || 0;
      const available = deployment.status?.availableReplicas || 0;

      if (available === desired && desired > 0) {
        healthy++;
      } else if (available > 0) {
        degraded++;
      } else {
        unavailable++;
      }
    });

    return { healthy, degraded, unavailable, total: deployments.length };
  }

  private calculateNodeHealth(nodes: any[]) {
    let ready = 0;
    let notReady = 0;

    nodes.forEach((node: any) => {
      const conditions = node.status?.conditions || [];
      const readyCondition = conditions.find((c: any) => c.type === 'Ready');

      if (readyCondition?.status === 'True') {
        ready++;
      } else {
        notReady++;
      }
    });

    return { ready, notReady, total: nodes.length };
  }

  private calculatePercentage(used: string, hard: string): number {
    const usedNum = this.parseResourceValue(used);
    const hardNum = this.parseResourceValue(hard);

    if (hardNum === 0) return 0;
    return Math.round((usedNum / hardNum) * 100);
  }

  private parseResourceValue(value: string): number {
    if (!value) return 0;
    
    // Handle memory units (Ki, Mi, Gi, etc.)
    const match = value.match(/^(\d+(?:\.\d+)?)(Ki|Mi|Gi|Ti|Pi|Ei|m|k|M|G|T|P|E)?$/);
    if (!match) return parseFloat(value) || 0;

    const num = parseFloat(match[1]);
    const unit = match[2];

    const multipliers: { [key: string]: number } = {
      Ki: 1024,
      Mi: 1024 ** 2,
      Gi: 1024 ** 3,
      Ti: 1024 ** 4,
      Pi: 1024 ** 5,
      Ei: 1024 ** 6,
      k: 1000,
      M: 1000 ** 2,
      G: 1000 ** 3,
      T: 1000 ** 4,
      P: 1000 ** 5,
      E: 1000 ** 6,
      m: 0.001, // milli-units (for CPU)
    };

    return unit ? num * (multipliers[unit] || 1) : num;
  }
}
