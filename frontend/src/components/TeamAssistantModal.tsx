/**
 * TeamAssistantModal.tsx — ask the local QwenPaw Agent through the host
 * PawApp chat route (paw.chat). This is the workbench plugin's forward
 * AgentTeams-host linkage entry.
 */
import type * as ReactNS from "react";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";

const host = window.QwenPaw.host;
const pawHost = (window.QwenPaw as typeof window.QwenPaw & {
  paw?: {
    forApp?: (appId: string) => { chat?: (message: string) => Promise<string> };
  };
}).paw;
const React = host.React;
const antd = host.antd;

const APP_ID = "agentteams-qwenpaw-workbench";

export function TeamAssistantModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}): ReactNS.ReactElement {
  const tr = useT();
  const t = useThemeColors();
  const [question, setQuestion] = React.useState("");
  const [answer, setAnswer] = React.useState("");
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const ask = async () => {
    const text = question.trim();
    if (!text || busy) return;
    setBusy(true);
    setError("");
    setAnswer("");
    try {
      const app = pawHost?.forApp?.(APP_ID);
      if (typeof app?.chat !== "function") {
        throw new Error(tr("本机 QwenPaw 未提供 paw.chat（请升级 QwenPaw）"));
      }
      const reply = await app.chat(text);
      setAnswer(reply || "");
    } catch (e) {
      setError(`${tr("请求失败")}: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <antd.Modal
      open={open}
      title={tr("问本机助手")}
      footer={null}
      width={680}
      destroyOnClose
      onCancel={onClose}
    >
      <div style={{ color: t.textSecondary, fontSize: 12, marginBottom: 10 }}>
        {tr("QwenPaw 宿主联动：调用本机 Agent 查询团队/项目/任务状态")}
      </div>
      <antd.Input.TextArea
        data-testid="team-assistant-input"
        value={question}
        onChange={(e: { target: { value: string } }) => setQuestion(e.target.value)}
        rows={3}
        placeholder={tr("输入问题，例如：帮我看看团队进展")}
        disabled={busy}
      />
      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 10 }}>
        <antd.Button
          data-testid="team-assistant-send"
          type="primary"
          loading={busy}
          onClick={ask}
        >
          {tr("发送")}
        </antd.Button>
      </div>
      {answer ? (
        <div
          data-testid="team-assistant-answer"
          style={{
            marginTop: 12,
            padding: 12,
            border: `1px solid ${t.border}`,
            borderRadius: 8,
            background: t.cardBg,
            color: t.text,
            whiteSpace: "pre-wrap",
            lineHeight: 1.5,
          }}
        >
          {answer}
        </div>
      ) : null}
      {error ? (
        <div
          data-testid="team-assistant-error"
          style={{ marginTop: 12, color: t.fail, whiteSpace: "pre-wrap" }}
        >
          {error}
        </div>
      ) : null}
    </antd.Modal>
  );
}

export default TeamAssistantModal;
