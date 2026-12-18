import type * as ReactNS from "react";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { ShieldIcon } from "./icons";
import {
  cancelSecureInput,
  getSecureInput,
  submitSecureInput,
  type SecureInputRequest,
} from "../api/domains/secureInput";
import { httpErrorStatus } from "../api/shared";
import { sealSecureInput } from "../lib/secureInput";
import type { AddressedSend } from "../lib/runtimeHitl";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

interface SecureInputCardProps {
  id: string;
  sender: string;
  eventId: string;
  myUserId: string;
  onSendAddressed?: AddressedSend;
}

/** 一次性凭据卡片：凭据只在浏览器内加密后 POST 给 Controller，聊天里只回执。 */
export function SecureInputCard({
  id,
  sender,
  eventId,
  myUserId,
  onSendAddressed,
}: SecureInputCardProps) {
  const tr = useT();
  const t = useThemeColors();
  const [data, setData] = React.useState<SecureInputRequest | null>(null);
  const [error, setError] = React.useState("");
  const [notice, setNotice] = React.useState("");
  const [secret, setSecret] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const load = React.useCallback(async () => {
    try {
      const next = await getSecureInput(id);
      if (
        next.id !== id ||
        next.recipient !== myUserId ||
        !next.endpoint ||
        !next.name
      ) {
        throw new Error(tr("当前账号无权填写。"));
      }
      setData(next);
      setError("");
    } catch (e) {
      const status = httpErrorStatus(e);
      if (status === 410) {
        setError(tr("申请已过期，请让平台助手重新发起。"));
      } else if (status === 403) {
        setError(tr("当前账号无权填写。"));
      } else {
        setError(tr("暂时无法读取安全申请，请检查登录和服务版本。"));
      }
    }
  }, [id, myUserId, tr]);

  React.useEffect(() => {
    void load();
  }, [load]);

  React.useEffect(() => {
    if (!data || !["pending", "processing"].includes(data.status)) return;
    const timer = window.setInterval(() => void load(), 5000);
    return () => window.clearInterval(timer);
  }, [data, load]);

  const reportResult = async (result: SecureInputRequest) => {
    const conflict =
      result.provider === "mcp"
        ? tr("连接已变化，请重新发起。")
        : tr("同名连接已存在。");
    const resultText =
      result.status === "saved"
        ? tr("已保存，请验证连接。")
        : result.status === "cancelled"
          ? tr("已取消。")
          : result.status === "conflict"
            ? `${conflict}${tr("凭证未保存。")}`
            : tr("未完成，请检查配置。");
    const receipt = tr("安全输入 · {name} · {result}", {
      name: result.name || data?.name || "",
      result: resultText,
    });
    if (!onSendAddressed) {
      setNotice(tr("未能通知平台助手，请在会话中告知处理结果。"));
      return;
    }
    const ok = await Promise.resolve(
      onSendAddressed(sender, receipt, undefined, {
        event_id: eventId,
        sender,
        body: data?.name || "",
      }),
    );
    if (ok === false) {
      setNotice(tr("未能通知平台助手，请在会话中告知处理结果。"));
    }
  };

  const finish = async (
    action: "submit" | "cancel",
    value = "",
  ): Promise<void> => {
    if (!data || busy) return;
    if (action === "submit" && !data.publicKey) {
      setNotice(tr("请使用 HTTPS 或本机地址打开。"));
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      let result: SecureInputRequest;
      if (action === "submit") {
        const envelope = await sealSecureInput(id, data.publicKey || "", value);
        result = await submitSecureInput(id, envelope);
      } else {
        result = await cancelSecureInput(id);
      }
      setData(result);
      setSecret("");
      await reportResult(result);
    } catch {
      setNotice(tr("未确认提交结果，已重新查询。请勿在聊天中粘贴密钥。"));
      await load();
    } finally {
      setBusy(false);
    }
  };

  if (!myUserId || !sender) {
    return (
      <div role="status" style={{ fontSize: 12, color: t.textSecondary }}>
        {tr("请先登录会话。")}
      </div>
    );
  }
  if (error) {
    return (
      <div role="status" style={{ fontSize: 12, color: t.textSecondary }}>
        {error}
        <antd.Button
          size="small"
          type="link"
          style={{ paddingInline: 6 }}
          onClick={() => {
            setError("");
            void load();
          }}
        >
          {tr("刷新")}
        </antd.Button>
      </div>
    );
  }
  if (!data) {
    return (
      <div role="status" style={{ fontSize: 12, color: t.textSecondary }}>
        {tr("正在读取安全申请…")}
      </div>
    );
  }

  const display = data.display;
  const label = display?.label || tr("凭据");
  const isMCPUpdate = data.provider === "mcp";
  const isPassword = isMCPUpdate && data.credentialType === "basic";
  const purpose =
    display?.description?.trim() ||
    (data.provider === "github"
      ? tr("用于授权 GitHub 连接。")
      : data.provider === "openai" || data.provider === "bailian"
        ? tr("用于配置模型连接。")
        : isMCPUpdate
          ? tr("用于更新此 MCP 连接的后端认证。")
          : tr("用于授权此连接。"));
  const statusLabel =
    data.status === "processing"
      ? tr("正在保存…")
      : data.status === "saved"
        ? tr("已保存")
        : data.status === "cancelled"
          ? tr("已取消")
          : data.status === "conflict"
            ? isMCPUpdate
              ? tr("连接已变化，请重新发起。")
              : tr("同名资源已存在，未覆盖")
            : data.status === "failed"
              ? tr("未完成，请检查处理结果")
              : "";

  return (
    <section
      style={{
        border: `1px solid ${t.border}`,
        borderRadius: 12,
        padding: "10px 12px",
        background: t.cardBg,
        maxWidth: 440,
        minWidth: 0,
        fontSize: 13,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 6,
          fontWeight: 600,
        }}
      >
        <ShieldIcon size={14} />
        <span style={{ wordBreak: "break-word" }}>
          {display?.title || tr("安全输入")}
        </span>
        {statusLabel ? (
          <span
            role="status"
            style={{ fontSize: 12, fontWeight: 400, color: t.textSecondary }}
          >
            {statusLabel}
          </span>
        ) : null}
      </div>
      {data.status === "pending" ? (
        <form
          style={{ marginTop: 8, display: "grid", gap: 8 }}
          onSubmit={(event) => {
            event.preventDefault();
            const normalized = isPassword ? secret : secret.trim();
            if (normalized) void finish("submit", normalized);
          }}
        >
          <div>{purpose}</div>
          <div style={{ fontSize: 12, color: t.textSecondary }}>
            <div>
              {tr("目标连接")} · <bdi>{data.target || data.name}</bdi>
            </div>
            <div
              dir="ltr"
              style={{ wordBreak: "break-all", fontFamily: "ui-monospace, monospace" }}
            >
              {data.endpoint}
            </div>
          </div>
          {globalThis.crypto?.subtle && data.publicKey ? (
            <>
              <label style={{ display: "grid", gap: 4, fontSize: 12 }}>
                <span>{label}</span>
                <antd.Input
                  type="password"
                  value={secret}
                  placeholder={display?.placeholder || tr("请输入凭证")}
                  autoComplete="off"
                  maxLength={4096}
                  disabled={busy}
                  onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
                    setSecret(e.target.value)
                  }
                />
              </label>
              <div style={{ fontSize: 11, color: t.textSecondary }}>
                {tr("凭证加密提交，不会发到聊天，也不会作为模型输入。")}
              </div>
            </>
          ) : (
            <div role="alert" style={{ fontSize: 12, color: "#d4380d" }}>
              {tr("请使用 HTTPS 或本机地址打开。")}
            </div>
          )}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <antd.Button
              size="small"
              disabled={busy}
              onClick={() => void finish("cancel")}
            >
              {tr("取消")}
            </antd.Button>
            <antd.Button
              size="small"
              type="primary"
              htmlType="submit"
              disabled={
                busy ||
                !secret ||
                !globalThis.crypto?.subtle ||
                !data.publicKey
              }
            >
              {display?.submitLabel || tr("确认提交")}
            </antd.Button>
          </div>
        </form>
      ) : null}
      {notice ? (
        <div
          role="status"
          style={{ marginTop: 6, fontSize: 11, color: t.textSecondary }}
        >
          {notice}
        </div>
      ) : null}
    </section>
  );
}
