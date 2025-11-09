import { Controller, Get, Param, Delete, Patch, Body } from '@nestjs/common';
import { K8sService } from './k8s.service';

@Controller('k8s')
export class K8sController {
  constructor(private readonly k8sService: K8sService) {}

  @Get('namespaces')
  listNamespaces() {
    return this.k8sService.listNamespaces();
  }

  @Get('namespace/:name/resources')
  getResources(@Param('name') namespace: string) {
    return this.k8sService.getNamespaceResources(namespace);
  }

  @Delete('namespace/:namespace/deployment/:name')
  deleteDeployment(@Param('namespace') ns: string, @Param('name') name: string) {
    return this.k8sService.deleteDeployment(ns, name);
  }

  @Delete('namespace/:namespace/service/:name')
  deleteService(@Param('namespace') ns: string, @Param('name') name: string) {
    return this.k8sService.deleteService(ns, name);
  }

  @Delete('namespace/:namespace/ingress/:name')
  deleteIngress(@Param('namespace') ns: string, @Param('name') name: string) {
    return this.k8sService.deleteIngress(ns, name);
  }

  @Patch('namespace/:namespace/deployment/:name')
  updateDeployment(
    @Param('namespace') ns: string,
    @Param('name') name: string,
    @Body() patch: object,
  ) {
    return this.k8sService.updateDeployment(ns, name, patch);
  }
}
