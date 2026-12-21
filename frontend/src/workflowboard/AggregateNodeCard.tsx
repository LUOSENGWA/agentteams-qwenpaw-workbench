// Shared node card for the aggregate topology (Home, team scope, project page).
// Presentation only: callers own layout, selection and expansion. The card
// keeps kind (shape icon) and state (left bar + word) separate so colour is
// never the only signal and raw IDs never reach the glance layer.
import type * as ReactNS from "react";
import type { ThemeColors } from "../theme";
import type { AggNode } from "./aggregateModel";
import { BoxIcon, CommentIcon, ListIcon, TreeIcon } from "../components/icons";
import { shortActor } from "./helpers";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;

const KIND_ICON = {
  project: BoxIcon,
  subproject: TreeIcon,
  room: CommentIcon,
  workflow: ListIcon,
} as const;

export type AggregateNodeCardProps = {
  node: AggNode;
  width: number;
  height: number;
  left: number;
  top: number;
  status: { label: string; color: string };
  kindLabel: string;
  compact: boolean;
  selected: boolean;
  hovered: boolean;
  entering: boolean;
  reduceMotion: boolean;
  childrenVisible?: boolean;
  t: ThemeColors;
  tr: (key: string, vars?: Record<string, string | number>) => string;
  onActivate: (event: ReactNS.MouseEvent<HTMLButtonElement>) => void;
  onDoubleClick: () => void;
  onHover: (id: string | null) => void;
  onFocusVisible: (el: HTMLButtonElement) => void;
};

function childCountLabel(
  kind: AggNode["kind"],
  count: number,
  tr: AggregateNodeCardProps["tr"],
): string {
  if (count <= 0) return "";
  if (count === 1) return kind === "project" ? tr("1 个任务组") : tr("1 个任务");
  if (kind === "project") return tr("{n} 个任务组", { n: count });
  return tr("{n} 个任务", { n: count });
}

export function AggregateNodeCard({
  node,
  width,
  height,
  left,
  top,
  status,
  kindLabel,
  compact,
  selected,
  hovered,
  entering,
  reduceMotion,
  childrenVisible,
  t,
  tr,
  onActivate,
  onDoubleClick,
  onHover,
  onFocusVisible,
}: AggregateNodeCardProps) {
  const Icon = KIND_ICON[node.kind];
  const childCount = node.children.length;
  const shownCount =
    node.kind === "project" ? childCount : node.taskCount ?? childCount;
  const countText = compact ? "" : childCountLabel(node.kind, shownCount, tr);
  const execution = node.kind === "workflow" && (node.taskKind || "").toLowerCase() === "execution";
  const actor = shortActor(node.assignedTo);
  const actorText = !compact && !shownCount && actor ? actor : "";
  const kindStatus = kindLabel === status.label ? kindLabel : `${kindLabel} · ${status.label}`;
  const fullTitle = `${node.label} · ${kindStatus}` +
    (shownCount ? ` · ${childCountLabel(node.kind, shownCount, tr)}` : "");
  return (
    <button
      type="button"
      className={"agg-node" + (entering && !reduceMotion ? " wb-topo-in" : "")}
      data-node-id={node.id}
      data-node-kind={node.kind}
      aria-label={fullTitle}
      aria-expanded={childrenVisible}
      aria-pressed={selected}
      onClick={onActivate}
      onDoubleClick={onDoubleClick}
      onMouseEnter={() => onHover(node.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={(e) => onFocusVisible(e.currentTarget)}
      style={{
        position: "absolute",
        left,
        top,
        height,
        width,
        borderRadius: 9,
        border: "1px solid " + (selected ? "#FF7F16" : hovered ? t.textSecondary : t.border),
        background: selected ? t.accentBg : t.popoverBg,
        color: t.text,
        cursor: "pointer",
        textAlign: "left",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 2,
        appearance: "none",
        fontFamily: "inherit",
        padding: "4px 8px 4px 12px",
        overflow: "hidden",
        transition: reduceMotion
          ? undefined
          : "left 180ms ease, top 180ms ease, opacity 180ms ease",
        boxShadow: selected
          ? "0 0 0 2px rgba(255,127,22,0.25)"
          : hovered
            ? "0 2px 8px rgba(0,0,0,0.16)"
            : "none",
        userSelect: "none",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: 4,
          background: status.color,
          borderTopLeftRadius: 9,
          borderBottomLeftRadius: 9,
        }}
      />
      <div style={{ display: "flex", alignItems: "flex-start", gap: 4, minWidth: 0 }}>
        <Icon
          size={14}
          style={{ color: selected ? t.text : t.textSecondary, flexShrink: 0, opacity: 1, marginTop: 1 }}
        />
        <span
          style={{
            flex: 1,
            minWidth: 0,
            overflow: "hidden",
            ...(compact
              ? {
                  display: "-webkit-box",
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: "vertical",
                  whiteSpace: "normal",
                  maxHeight: 32,
                }
              : { textOverflow: "ellipsis", whiteSpace: "nowrap" }),
            fontSize: compact ? 12.5 : 13,
            lineHeight: compact ? "15.5px" : "17px",
            fontWeight: node.kind === "project" ? 700 : node.kind === "subproject" ? 600 : 500,
          }}
        >
          {execution ? "↳ " : ""}{node.label}
        </span>
        {childrenVisible !== undefined ? (
          <span
            aria-hidden="true"
            style={{ display: "inline-flex", alignItems: "baseline", gap: 2, fontSize: 9, color: t.textSecondary, flexShrink: 0, lineHeight: "10px" }}
          >
            {compact && shownCount > 0 ? shownCount : null}
            {childrenVisible ? "▾" : "▸"}
          </span>
        ) : null}
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 4,
          minWidth: 0,
          fontSize: 11,
          lineHeight: "14px",
          color: t.textSecondary,
        }}
      >
        <span style={{ color: status.color, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0, flex: 1 }}>
          {status.label}
        </span>
        {countText ? (
          <span style={{ flexShrink: 0, whiteSpace: "nowrap" }}>{countText}</span>
        ) : actorText ? (
          <span style={{ flexShrink: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 56 }}>
            @{actorText}
          </span>
        ) : null}
      </div>
    </button>
  );
}
