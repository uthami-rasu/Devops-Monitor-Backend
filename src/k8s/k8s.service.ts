import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class K8sService {
  private readonly logger = new Logger(K8sService.name);
  private k8sCore: any;
  private k8sApps: any;
  private k8sNetworking: any;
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
        const k8sModule: any = await import('@kubernetes/client-node');
        this.k8sCore = kc.makeApiClient(k8sModule.CoreV1Api);
        this.k8sApps = kc.makeApiClient(k8sModule.AppsV1Api);
        this.k8sNetworking = kc.makeApiClient(k8sModule.NetworkingV1Api);
      } catch (err) {
        this.logger.error('Failed to initialize Kubernetes client', err);
        throw err;
      }
    })();
  }

  // List all namespaces
  async listNamespaces() {
    await this.initPromise;
    if (!this.k8sCore) throw new Error('Kubernetes client not initialized');
    const nsList = await this.k8sCore.listNamespace();
    const items = nsList.body?.items || nsList.items || [];
    const namespaces = items
      .map((n: any) => n.metadata?.name)
      .filter(Boolean);
    return { namespaces };
  }

  // Get resources for a specific namespace
  async getNamespaceResources(namespace: string) {
    await this.initPromise;
    if (!this.k8sCore || !this.k8sApps || !this.k8sNetworking) {
      throw new Error('Kubernetes client not initialized');
    }

    try {
      // List deployments with details
      const deploymentsResp =
        await this.k8sApps.listNamespacedDeployment({ namespace });
      const deploymentItems = deploymentsResp.body?.items || deploymentsResp.items || [];
      const deployments = deploymentItems.map((d: any) => ({
        name: d.metadata?.name,
        namespace: d.metadata?.namespace,
        replicas: d.spec?.replicas,
        availableReplicas: d.status?.availableReplicas,
        readyReplicas: d.status?.readyReplicas,
        updatedReplicas: d.status?.updatedReplicas,
        labels: d.metadata?.labels,
        creationTimestamp: d.metadata?.creationTimestamp,
        containers: d.spec?.template?.spec?.containers?.map((c: any) => ({
          name: c.name,
          image: c.image,
          ports: c.ports,
        })),
        selector: d.spec?.selector,
      }));

      // List services with details
      const servicesResp = await this.k8sCore.listNamespacedService({ namespace });
      const serviceItems = servicesResp.body?.items || servicesResp.items || [];
      const services = serviceItems.map((s: any) => ({
        name: s.metadata?.name,
        namespace: s.metadata?.namespace,
        type: s.spec?.type,
        clusterIP: s.spec?.clusterIP,
        externalIPs: s.spec?.externalIPs,
        ports: s.spec?.ports?.map((p: any) => ({
          name: p.name,
          port: p.port,
          targetPort: p.targetPort,
          protocol: p.protocol,
          nodePort: p.nodePort,
        })),
        selector: s.spec?.selector,
        labels: s.metadata?.labels,
        creationTimestamp: s.metadata?.creationTimestamp,
      }));

      // List ingresses with details
      const ingressesResp =
        await this.k8sNetworking.listNamespacedIngress({ namespace });
      const ingressItems = ingressesResp.body?.items || ingressesResp.items || [];
      const ingresses = ingressItems.map((i: any) => ({
        name: i.metadata?.name,
        namespace: i.metadata?.namespace,
        ingressClassName: i.spec?.ingressClassName,
        rules: i.spec?.rules?.map((r: any) => ({
          host: r.host,
          paths: r.http?.paths?.map((p: any) => ({
            path: p.path,
            pathType: p.pathType,
            backend: {
              serviceName: p.backend?.service?.name,
              servicePort:
                p.backend?.service?.port?.number ||
                p.backend?.service?.port?.name,
            },
          })),
        })),
        tls: i.spec?.tls,
        labels: i.metadata?.labels,
        creationTimestamp: i.metadata?.creationTimestamp,
      }));

      // List pods with details
      const podsResp = await this.k8sCore.listNamespacedPod({ namespace });
      const podItems = podsResp.body?.items || podsResp.items || [];
      const pods = podItems.map((p: any) => ({
        name: p.metadata?.name,
        namespace: p.metadata?.namespace,
        status: p.status?.phase,
        podIP: p.status?.podIP,
        hostIP: p.status?.hostIP,
        nodeName: p.spec?.nodeName,
        startTime: p.status?.startTime,
        containers: p.spec?.containers?.map((c: any) => ({
          name: c.name,
          image: c.image,
          ports: c.ports,
        })),
        containerStatuses: p.status?.containerStatuses?.map((cs: any) => ({
          name: cs.name,
          ready: cs.ready,
          restartCount: cs.restartCount,
          state: cs.state,
        })),
        labels: p.metadata?.labels,
        creationTimestamp: p.metadata?.creationTimestamp,
      }));

      return { namespace, deployments, services, ingresses, pods };
    } catch (error) {
      this.logger.error(`Failed to get resources for namespace ${namespace}:`, error);
      throw error;
    }
  }

  // Delete a deployment
  async deleteDeployment(namespace: string, name: string) {
    await this.initPromise;
    return this.k8sApps.deleteNamespacedDeployment({ name, namespace });
  }

  // Delete a service
  async deleteService(namespace: string, name: string) {
    await this.initPromise;
    return this.k8sCore.deleteNamespacedService({ name, namespace });
  }

  // Delete an ingress
  async deleteIngress(namespace: string, name: string) {
    await this.initPromise;
    return this.k8sNetworking.deleteNamespacedIngress({ name, namespace });
  }

  // Update (patch) a deployment
  async updateDeployment(namespace: string, name: string, patch: object) {
    await this.initPromise;
    return this.k8sApps.patchNamespacedDeployment({
      name,
      namespace,
      body: patch,
      headers: { 'Content-Type': 'application/merge-patch+json' },
    });
  }
}
