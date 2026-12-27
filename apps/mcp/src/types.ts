import type { UserProfile } from '@twiggy/shared';

export interface McpToolExecutionResult {
  ok: boolean;
  data?: unknown;
  error?: { code: string; message: string; details?: unknown };
}

export interface McpServiceDeps {
  verifyToken: (bearerToken: string) => Promise<UserProfile>;
  executeTool: (
    user: UserProfile,
    toolName: string,
    args: Record<string, unknown>
  ) => Promise<McpToolExecutionResult>;
}
