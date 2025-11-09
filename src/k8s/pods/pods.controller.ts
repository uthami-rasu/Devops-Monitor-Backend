import {
  Controller,
  Get,
  Delete,
  Post,
  Param,
  Query,
  Res,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { PodsService } from './pods.service';

@Controller('k8s/pods')
export class PodsController {
  constructor(private readonly podsService: PodsService) {}

  /**
   * List all pods in a namespace
   * GET /k8s/pods/namespace/:namespace
   * Query params: labelSelector (optional)
   */
  @Get('namespace/:namespace')
  async listPods(
    @Param('namespace') namespace: string,
    @Query('labelSelector') labelSelector?: string,
  ) {
    return this.podsService.listPods(namespace, labelSelector);
  }

  /**
   * Get detailed information about a specific pod
   * GET /k8s/pods/namespace/:namespace/pod/:name
   */
  @Get('namespace/:namespace/pod/:name')
  async getPodDetails(
    @Param('namespace') namespace: string,
    @Param('name') name: string,
  ) {
    return this.podsService.getPodDetails(namespace, name);
  }

  /**
   * Get events related to a specific pod
   * GET /k8s/pods/namespace/:namespace/pod/:name/events
   */
  @Get('namespace/:namespace/pod/:name/events')
  async getPodEvents(
    @Param('namespace') namespace: string,
    @Param('name') name: string,
  ) {
    return this.podsService.getPodEvents(namespace, name);
  }

  /**
   * Get pod logs
   * GET /k8s/pods/namespace/:namespace/pod/:name/logs
   * Query params:
   *   - container: container name (optional)
   *   - tail: number of lines (default: 100)
   *   - sinceSeconds: seconds to look back (optional)
   *   - timestamps: include timestamps (default: false)
   */
  @Get('namespace/:namespace/pod/:name/logs')
  async getPodLogs(
    @Param('namespace') namespace: string,
    @Param('name') name: string,
    @Query('container') container?: string,
    @Query('tail') tail?: string,
    @Query('sinceSeconds') sinceSeconds?: string,
    @Query('timestamps') timestamps?: string,
  ) {
    return this.podsService.getPodLogs(
      namespace,
      name,
      container,
      tail ? parseInt(tail) : undefined,
      sinceSeconds ? parseInt(sinceSeconds) : undefined,
      timestamps === 'true',
    );
  }

  /**
   * Stream pod logs in real-time
   * GET /k8s/pods/namespace/:namespace/pod/:name/logs/stream
   * Query params:
   *   - container: container name (optional)
   *   - tail: number of lines (default: 100)
   */
  @Get('namespace/:namespace/pod/:name/logs/stream')
  async streamPodLogs(
    @Param('namespace') namespace: string,
    @Param('name') name: string,
    @Res() res: Response,
    @Query('container') container?: string,
    @Query('tail') tail?: string,
  ) {
    try {
      const stream = await this.podsService.streamPodLogs(
        namespace,
        name,
        container,
        tail ? parseInt(tail) : undefined,
      );

      // Set headers for Server-Sent Events
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      // Pipe the stream to response
      stream.on('data', (chunk: Buffer) => {
        res.write(`data: ${chunk.toString()}\n\n`);
      });

      stream.on('end', () => {
        res.end();
      });

      stream.on('error', (error: Error) => {
        res.write(`data: Error: ${error.message}\n\n`);
        res.end();
      });
    } catch (error) {
      res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
        error: 'Failed to stream logs',
        message: error.message,
      });
    }
  }

  /**
   * Get pod YAML manifest
   * GET /k8s/pods/namespace/:namespace/pod/:name/yaml
   */
  @Get('namespace/:namespace/pod/:name/yaml')
  async getPodYaml(
    @Param('namespace') namespace: string,
    @Param('name') name: string,
  ) {
    return this.podsService.getPodYaml(namespace, name);
  }

  /**
   * Get all containers in a pod
   * GET /k8s/pods/namespace/:namespace/pod/:name/containers
   */
  @Get('namespace/:namespace/pod/:name/containers')
  async getPodContainers(
    @Param('namespace') namespace: string,
    @Param('name') name: string,
  ) {
    return this.podsService.getPodContainers(namespace, name);
  }

  /**
   * Get pod resource usage (CPU, memory)
   * GET /k8s/pods/namespace/:namespace/pod/:name/metrics
   */
  @Get('namespace/:namespace/pod/:name/metrics')
  async getPodResourceUsage(
    @Param('namespace') namespace: string,
    @Param('name') name: string,
  ) {
    return this.podsService.getPodResourceUsage(namespace, name);
  }

  /**
   * Delete a pod (will restart if managed by a controller)
   * DELETE /k8s/pods/namespace/:namespace/pod/:name
   */
  @Delete('namespace/:namespace/pod/:name')
  async deletePod(
    @Param('namespace') namespace: string,
    @Param('name') name: string,
  ) {
    return this.podsService.deletePod(namespace, name);
  }

  /**
   * Restart a deployment (rollout restart)
   * POST /k8s/pods/namespace/:namespace/deployment/:name/restart
   */
  @Post('namespace/:namespace/deployment/:name/restart')
  async restartDeployment(
    @Param('namespace') namespace: string,
    @Param('name') name: string,
  ) {
    return this.podsService.restartDeployment(namespace, name);
  }
}
