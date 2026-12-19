// 平台 MCP 部署目录（Controller GET /api/v1/mcp-servers）：只读，
// 展示服务、接线 Worker 与受信任标记；不读写 MinIO 注册表。
import { controllerRequest } from "../shared";

export interface McpCatalogWorker {
  name: string;
  team?: string;
}

export interface McpCatalogServer {
  name: string;
  source?: string;
  transport?: string;
  url?: string;
  timeout?: number;
  trusted?: boolean;
  workers?: McpCatalogWorker[];
}

export interface McpCatalogResponse {
  servers?: McpCatalogServer[];
}

export async function fetchMcpCatalog(): Promise<McpCatalogResponse> {
  return (await controllerRequest("GET", "mcp-servers")) as McpCatalogResponse;
}
