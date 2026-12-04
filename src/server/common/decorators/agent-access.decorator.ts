import { SetMetadata } from '@nestjs/common';

export const STUDIO_AGENT_ACCESS = Symbol('studio-agent-access');

export const StudioAgentAccess = (access: 'read' | 'write') =>
  SetMetadata(STUDIO_AGENT_ACCESS, access);
