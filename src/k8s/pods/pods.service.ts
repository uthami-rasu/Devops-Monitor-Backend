import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import { Readable, Writable } from 'stream';

@Injectable()
export class PodsService {
  private readonly logger = new Logger(PodsService.name);
  private k8sCore: any;
  private k8sApps: any;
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

        this.k8sCore = kc.makeApiClient(k8s.CoreV1Api);
        this.k8sApps = kc.makeApiClient(k8s.AppsV1Api);
      } catch (err) {
        this.logger.error('Failed to initialize Kubernetes client', err);
        throw err;
      }
    })();
  }

  /**
   * List all pods in a namespace with filtering options
   */
  async listPods(namespace: string, labelSelector?: string) {
    await this.initPromise;
    try {
      const options: any = { namespace };
      if (labelSelector) {
        options.labelSelector = labelSelector;
      }

      const podsResp = await this.k8sCore.listNamespacedPod(options);
      const pods = podsResp.body?.items || podsResp.items || [];

      return {
        namespace,
        count: pods.length,
        pods: pods.map((pod: any) => this.formatPodSummary(pod)),
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error(`Failed to list pods in ${namespace}:`, error);
      throw error;
    }
  }

  /**
   * Get detailed information about a specific pod
   */
  async getPodDetails(namespace: string, name: string) {
    await this.initPromise;
    try {
      const podResp = await this.k8sCore.readNamespacedPod({ name, namespace });
      const pod = podResp.body || podResp;

      return {
        metadata: {
          name: pod.metadata?.name,
          namespace: pod.metadata?.namespace,
          uid: pod.metadata?.uid,
          creationTimestamp: pod.metadata?.creationTimestamp,
          labels: pod.metadata?.labels,
          annotations: pod.metadata?.annotations,
          ownerReferences: pod.metadata?.ownerReferences,
        },
        spec: {
          nodeName: pod.spec?.nodeName,
          serviceAccount: pod.spec?.serviceAccountName,
          restartPolicy: pod.spec?.restartPolicy,
          dnsPolicy: pod.spec?.dnsPolicy,
          containers: pod.spec?.containers?.map((c: any) => ({
            name: c.name,
            image: c.image,
            imagePullPolicy: c.imagePullPolicy,
            ports: c.ports,
            env: c.env,
            resources: c.resources,
            volumeMounts: c.volumeMounts,
            command: c.command,
            args: c.args,
          })),
          initContainers: pod.spec?.initContainers?.map((c: any) => ({
            name: c.name,
            image: c.image,
            command: c.command,
          })),
          volumes: pod.spec?.volumes,
          priorityClassName: pod.spec?.priorityClassName,
          tolerations: pod.spec?.tolerations,
          affinity: pod.spec?.affinity,
        },
        status: {
          phase: pod.status?.phase,
          conditions: pod.status?.conditions,
          hostIP: pod.status?.hostIP,
          podIP: pod.status?.podIP,
          podIPs: pod.status?.podIPs,
          startTime: pod.status?.startTime,
          qosClass: pod.status?.qosClass,
          containerStatuses: pod.status?.containerStatuses?.map((cs: any) => ({
            name: cs.name,
            ready: cs.ready,
            restartCount: cs.restartCount,
            image: cs.image,
            imageID: cs.imageID,
            containerID: cs.containerID,
            started: cs.started,
            state: cs.state,
            lastState: cs.lastState,
          })),
          initContainerStatuses: pod.status?.initContainerStatuses,
        },
        metrics: this.calculatePodMetrics(pod),
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error(`Failed to get pod details for ${namespace}/${name}:`, error);
      throw error;
    }
  }

  /**
   * Get events related to a specific pod
   */
  async getPodEvents(namespace: string, name: string) {
    await this.initPromise;
    try {
      const eventsResp = await this.k8sCore.listNamespacedEvent({ namespace });
      const allEvents = eventsResp.body?.items || eventsResp.items || [];

      // Filter events related to this pod
      const podEvents = allEvents
        .filter((event: any) => event.involvedObject?.name === name)
        .map((event: any) => ({
          type: event.type,
          reason: event.reason,
          message: event.message,
          count: event.count,
          firstTimestamp: event.firstTimestamp,
          lastTimestamp: event.lastTimestamp,
          source: event.source?.component,
        }))
        .sort((a: any, b: any) => 
          new Date(b.lastTimestamp).getTime() - new Date(a.lastTimestamp).getTime()
        );

      return {
        namespace,
        podName: name,
        eventCount: podEvents.length,
        events: podEvents,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error(`Failed to get events for ${namespace}/${name}:`, error);
      throw error;
    }
  }

  /**
   * Get logs from a pod container
   */
  async getPodLogs(
    namespace: string,
    name: string,
    container?: string,
    tail?: number,
    sinceSeconds?: number,
    timestamps?: boolean,
  ) {
    await this.initPromise;
    try {
      // Use the Log class for proper log retrieval
      const k8s = await import('@kubernetes/client-node');
      const kc = new k8s.KubeConfig();
      
      if (process.env.KUBERNETES_SERVICE_HOST) {
        kc.loadFromCluster();
      } else {
        kc.loadFromFile('/home/arffy/playground/arffy-monitor/src/conf/kubeconfig.yaml');
      }

      const log = new k8s.Log(kc);

      // Collect logs into a string using a Writable stream
      return new Promise((resolve, reject) => {
        let logData = '';

        const logStream = new Writable({
          write(chunk: any, encoding: string, callback: Function) {
            logData += chunk.toString();
            callback();
          },
        });

        logStream.on('finish', () => {
          resolve({
            namespace,
            podName: name,
            container: container || 'default',
            logs: logData,
            lineCount: logData ? logData.split('\n').filter(l => l.trim()).length : 0,
            timestamp: new Date().toISOString(),
          });
        });

        logStream.on('error', (err) => {
          this.logger.error('Log stream error:', err);
          reject(err);
        });

        log.log(
          namespace,
          name,
          container || '',
          logStream,
          (err) => {
            if (err) {
              this.logger.error('Log retrieval error:', err);
              reject(err);
            } else {
              logStream.end(); // Close the stream
            }
          },
          {
            follow: false,
            tailLines: tail || 100,
            timestamps: timestamps || false,
            sinceSeconds: sinceSeconds,
          }
        );
      });
    } catch (error) {
      this.logger.error(`Failed to get logs for ${namespace}/${name}:`, error);
      return {
        namespace,
        podName: name,
        container: container || 'default',
        logs: '',
        lineCount: 0,
        error: error.message || 'Failed to retrieve logs',
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Stream pod logs (for real-time log following)
   * Returns a readable stream that can be piped to response
   */
  async streamPodLogs(
    namespace: string,
    name: string,
    container?: string,
    tail?: number,
  ): Promise<any> {
    await this.initPromise;
    try {
      const k8s = await import('@kubernetes/client-node');
      const kc = new k8s.KubeConfig();
      
      if (process.env.KUBERNETES_SERVICE_HOST) {
        kc.loadFromCluster();
      } else {
        kc.loadFromFile('/home/arffy/playground/arffy-monitor/src/conf/kubeconfig.yaml');
      }

      const log = new k8s.Log(kc);
      const stream = new Readable({
        read() {},
      });

      // Log API expects a writable stream
      await log.log(
        namespace,
        name,
        container || '',
        stream as any,
        (err) => {
          if (err) {
            this.logger.error('Log stream error:', err);
            stream.destroy(err);
          }
        },
        { follow: true, tailLines: tail || 100, timestamps: true }
      );

      return stream;
    } catch (error) {
      this.logger.error(`Failed to stream logs for ${namespace}/${name}:`, error);
      throw error;
    }
  }

  /**
   * Delete a pod (restarts it if managed by a controller)
   */
  async deletePod(namespace: string, name: string) {
    await this.initPromise;
    try {
      const result = await this.k8sCore.deleteNamespacedPod({ name, namespace });
      
      return {
        success: true,
        message: `Pod ${name} deleted successfully`,
        namespace,
        podName: name,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error(`Failed to delete pod ${namespace}/${name}:`, error);
      throw error;
    }
  }

  /**
   * Restart a deployment (rollout restart)
   */
  async restartDeployment(namespace: string, name: string) {
    await this.initPromise;
    try {
      // Patch deployment with restart annotation
      const patch = {
        spec: {
          template: {
            metadata: {
              annotations: {
                'kubectl.kubernetes.io/restartedAt': new Date().toISOString(),
              },
            },
          },
        },
      };

      await this.k8sApps.patchNamespacedDeployment({
        name,
        namespace,
        body: patch,
        headers: { 'Content-Type': 'application/strategic-merge-patch+json' },
      });

      return {
        success: true,
        message: `Deployment ${name} restart initiated`,
        namespace,
        deploymentName: name,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error(`Failed to restart deployment ${namespace}/${name}:`, error);
      throw error;
    }
  }

  /**
   * Get pod YAML manifest
   */
  async getPodYaml(namespace: string, name: string) {
    await this.initPromise;
    try {
      const podResp = await this.k8sCore.readNamespacedPod({ name, namespace });
      const pod = podResp.body || podResp;

      // Convert to YAML-like JSON (frontend can convert to YAML)
      return {
        apiVersion: pod.apiVersion,
        kind: pod.kind,
        metadata: pod.metadata,
        spec: pod.spec,
        status: pod.status,
      };
    } catch (error) {
      this.logger.error(`Failed to get YAML for ${namespace}/${name}:`, error);
      throw error;
    }
  }

  /**
   * Get all containers in a pod
   */
  async getPodContainers(namespace: string, name: string) {
    await this.initPromise;
    try {
      const podResp = await this.k8sCore.readNamespacedPod({ name, namespace });
      const pod = podResp.body || podResp;

      const containers = (pod.spec?.containers || []).map((c: any) => ({
        name: c.name,
        image: c.image,
        type: 'container',
      }));

      const initContainers = (pod.spec?.initContainers || []).map((c: any) => ({
        name: c.name,
        image: c.image,
        type: 'init-container',
      }));

      return {
        namespace,
        podName: name,
        containers: [...initContainers, ...containers],
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error(`Failed to get containers for ${namespace}/${name}:`, error);
      throw error;
    }
  }

  /**
   * Get pod resource usage (requires metrics-server)
   */
  async getPodResourceUsage(namespace: string, name: string) {
    await this.initPromise;
    try {
      const k8s = await import('@kubernetes/client-node');
      const kc = new k8s.KubeConfig();
      
      if (process.env.KUBERNETES_SERVICE_HOST) {
        kc.loadFromCluster();
      } else {
        kc.loadFromFile('/home/arffy/playground/arffy-monitor/src/conf/kubeconfig.yaml');
      }

      const metricsApi = new k8s.Metrics(kc);
      const metricsResp = await metricsApi.getPodMetrics(namespace);
      const allMetrics = metricsResp.items || [];
      
      // Find the specific pod metrics
      const podMetrics = allMetrics.find((m: any) => m.metadata?.name === name);

      if (!podMetrics) {
        return {
          namespace,
          podName: name,
          metricsAvailable: false,
          message: 'Pod metrics not found',
        };
      }

      return {
        namespace,
        podName: name,
        metricsAvailable: true,
        containers: podMetrics.containers?.map((c: any) => ({
          name: c.name,
          usage: {
            cpu: c.usage?.cpu,
            memory: c.usage?.memory,
          },
        })),
        timestamp: podMetrics.timestamp,
      };
    } catch (error) {
      this.logger.warn(`Metrics not available for ${namespace}/${name} (metrics-server may not be installed)`);
      return {
        namespace,
        podName: name,
        metricsAvailable: false,
        message: 'Metrics server not available',
      };
    }
  }

  // Helper methods
  private formatPodSummary(pod: any) {
    const containerStatuses = pod.status?.containerStatuses || [];
    const totalRestarts = containerStatuses.reduce(
      (sum: number, cs: any) => sum + (cs.restartCount || 0),
      0,
    );

    const readyContainers = containerStatuses.filter((cs: any) => cs.ready).length;
    const totalContainers = containerStatuses.length;

    return {
      name: pod.metadata?.name,
      namespace: pod.metadata?.namespace,
      status: pod.status?.phase,
      ready: `${readyContainers}/${totalContainers}`,
      restarts: totalRestarts,
      age: this.calculateAge(pod.metadata?.creationTimestamp),
      ip: pod.status?.podIP,
      node: pod.spec?.nodeName,
      labels: pod.metadata?.labels,
      createdAt: pod.metadata?.creationTimestamp,
    };
  }

  private calculateAge(timestamp: string): string {
    if (!timestamp) return 'Unknown';
    
    const now = new Date();
    const created = new Date(timestamp);
    const diffMs = now.getTime() - created.getTime();
    
    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    
    if (days > 0) return `${days}d${hours}h`;
    if (hours > 0) return `${hours}h${minutes}m`;
    return `${minutes}m`;
  }

  private calculatePodMetrics(pod: any) {
    const containerStatuses = pod.status?.containerStatuses || [];
    const containers = pod.spec?.containers || [];

    // Calculate total resource requests and limits
    const totalRequests = { cpu: 0, memory: 0 };
    const totalLimits = { cpu: 0, memory: 0 };

    containers.forEach((container: any) => {
      const requests = container.resources?.requests || {};
      const limits = container.resources?.limits || {};

      if (requests.cpu) {
        totalRequests.cpu += this.parseCPU(requests.cpu);
      }
      if (requests.memory) {
        totalRequests.memory += this.parseMemory(requests.memory);
      }
      if (limits.cpu) {
        totalLimits.cpu += this.parseCPU(limits.cpu);
      }
      if (limits.memory) {
        totalLimits.memory += this.parseMemory(limits.memory);
      }
    });

    return {
      totalRestarts: containerStatuses.reduce(
        (sum: number, cs: any) => sum + (cs.restartCount || 0),
        0,
      ),
      containerCount: containers.length,
      readyContainers: containerStatuses.filter((cs: any) => cs.ready).length,
      resourceRequests: {
        cpu: `${totalRequests.cpu}m`,
        memory: this.formatBytes(totalRequests.memory),
      },
      resourceLimits: {
        cpu: `${totalLimits.cpu}m`,
        memory: this.formatBytes(totalLimits.memory),
      },
    };
  }

  private parseCPU(cpu: string): number {
    if (cpu.endsWith('m')) {
      return parseInt(cpu);
    }
    return parseInt(cpu) * 1000;
  }

  private parseMemory(memory: string): number {
    const units: any = {
      Ki: 1024,
      Mi: 1024 ** 2,
      Gi: 1024 ** 3,
      Ti: 1024 ** 4,
    };

    for (const unit in units) {
      if (memory.endsWith(unit)) {
        return parseInt(memory) * units[unit];
      }
    }
    return parseInt(memory);
  }

  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i)) + sizes[i];
  }
}
