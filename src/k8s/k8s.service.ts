import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class K8sService {
  private readonly logger = new Logger(K8sService.name);
  private k8sCore: any;
  private k8sApps: any;
  private k8sNetworking: any;

  constructor() {
    (async () => {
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
        this.k8sNetworking = kc.makeApiClient(k8s.NetworkingV1Api);
      } catch (err) {
        this.logger.error('Failed to initialize Kubernetes client', err);
      }
    })();
  }

  // List all namespaces
  async listNamespaces() {
    if (!this.k8sCore) throw new Error('Kubernetes client not initialized');
    const nsList = await this.k8sCore.listNamespace();
    const namespaces = nsList.items
      .map((n: any) => n.metadata?.name)
      .filter(Boolean);
    return { namespaces };
  }

  // Get resources for a specific namespace
  async getNamespaceResources(namespace: string) {
    if (!this.k8sCore || !this.k8sApps || !this.k8sNetworking) {
      throw new Error('Kubernetes client not initialized');
    }

    // List deployments
    const deploymentsResp =
      await this.k8sApps.listNamespacedDeployment(namespace);
    const deployments = deploymentsResp.items
      .map((d: any) => d.metadata?.name)
      .filter(Boolean);

    // List services
    const servicesResp = await this.k8sCore.listNamespacedService(namespace);
    const services = servicesResp.items
      .map((s: any) => s.metadata?.name)
      .filter(Boolean);

    // List ingresses
    const ingressesResp =
      await this.k8sNetworking.listNamespacedIngress(namespace);
    const ingresses = ingressesResp.items
      .map((i: any) => i.metadata?.name)
      .filter(Boolean);

    return { namespace, deployments, services, ingresses };
  }

  // Delete a deployment
  async deleteDeployment(namespace: string, name: string) {
    return this.k8sApps.deleteNamespacedDeployment(name, namespace);
  }

  // Delete a service
  async deleteService(namespace: string, name: string) {
    return this.k8sCore.deleteNamespacedService(name, namespace);
  }

  // Delete an ingress
  async deleteIngress(namespace: string, name: string) {
    return this.k8sNetworking.deleteNamespacedIngress(name, namespace);
  }

  // Update (patch) a deployment
  async updateDeployment(namespace: string, name: string, patch: object) {
    return this.k8sApps.patchNamespacedDeployment(
      name,
      namespace,
      patch,
      undefined,
      undefined,
      undefined,
      undefined,
      { headers: { 'Content-Type': 'application/merge-patch+json' } },
    );
  }
}
