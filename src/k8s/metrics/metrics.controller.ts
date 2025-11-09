import { Controller, Get, Param } from '@nestjs/common';
import { MetricsService } from './metrics.service';

@Controller('k8s/metrics')
export class MetricsController {
  constructor(private readonly metricsService: MetricsService) {}

  // Get cluster overview
  @Get('cluster/overview')
  getClusterOverview() {
    return this.metricsService.getClusterOverview();
  }

  // Get node metrics
  @Get('nodes')
  getNodeMetrics() {
    return this.metricsService.getNodeMetrics();
  }

  // Get pod metrics for a namespace
  @Get('namespace/:namespace/pods')
  getPodMetrics(@Param('namespace') namespace: string) {
    return this.metricsService.getPodMetrics(namespace);
  }

  // Get resource quotas for a namespace
  @Get('namespace/:namespace/quotas')
  getResourceQuotas(@Param('namespace') namespace: string) {
    return this.metricsService.getResourceQuotas(namespace);
  }

  // Get PVC status for a namespace
  @Get('namespace/:namespace/pvcs')
  getNamespacePVCStatus(@Param('namespace') namespace: string) {
    return this.metricsService.getNamespacePVCStatus(namespace);
  }

  // Get all PV and PVC status
  @Get('storage')
  getPVStatus() {
    return this.metricsService.getPVStatus();
  }
}
