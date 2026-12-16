// KB 图谱共享类型（GraphCard / layout2d 等唯一消费方）。
// 统一 Knowledge API 切流后，旧文件视图的 KbState/SelectedFile/DirChild
// 类型已随 RemoteKbView 退役，这里只保留图卡需要的节点形状。

export interface GraphNodeLike {
  id: string;
  name: string;
  virtual?: boolean;
  category?: string;
  /** false=未解析引用（文件不存在，不可点开）。 */
  resolved?: boolean;
  /** 聚合图谱节点归属 Agent（agent::path 前缀）。 */
  agent?: string;
  /** 节点所属 scope（聚合视图保留；内容打开按它定位来源 scope）。 */
  scope?: string;
  path?: string;
  description?: string;
}
