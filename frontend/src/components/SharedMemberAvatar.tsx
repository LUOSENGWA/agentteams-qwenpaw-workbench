// 房间成员头像（成员面板 / 标题栏成员条）：Worker/Manager 优先共享存储头像，
// 未设置回落 Matrix 成员头像，再回落首字母——与消息头像同一口径（9.556/9.557/9.562）。
import type * as ReactNS from "react";

import { MxcAvatar } from "../MxcAvatar";
import { useSharedManagerAvatar, useSharedWorkerAvatar } from "../useWorkerAvatar";

const host = window.QwenPaw.host;
const React = host.React;

export default function SharedMemberAvatar(props: {
  name: string;
  avatarUrl?: string;
  workerName?: string;
  managerName?: string;
  size: number;
  style?: ReactNS.CSSProperties;
  children?: ReactNS.ReactNode;
}) {
  const worker = useSharedWorkerAvatar(props.workerName);
  const manager = useSharedManagerAvatar(props.managerName);
  return (
    <MxcAvatar
      url={worker || manager || props.avatarUrl}
      size={props.size}
      style={props.style}
    >
      {props.children}
    </MxcAvatar>
  );
}
