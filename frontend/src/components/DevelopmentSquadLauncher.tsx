import type * as ReactNS from "react";
import type { ManagerInfo } from "../api/domains/crd";
import type { TeamRoom } from "../api/domains/teams";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import {
  deployDevelopmentSquad,
  loadSquadManifests,
  type SquadDeploymentResult,
} from "../lib/developmentSquad";
import {
  developmentSquadNameError,
  developmentSquadRepositorySlug,
  type SquadManifest,
} from "../lib/developmentSquadModel";
import { TeamIcon } from "./icons";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

function newRequestId(): string {
  const fn = globalThis.crypto?.randomUUID;
  if (typeof fn === "function") return fn.call(globalThis.crypto);
  return `squad-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function SquadDialog({
  manifest,
  managers,
  rooms,
  onCancel,
  onRequested,
}: {
  manifest: SquadManifest;
  managers?: ManagerInfo[];
  rooms?: TeamRoom[];
  onCancel: () => void;
  onRequested: (result: SquadDeploymentResult) => void;
}) {
  const t = useThemeColors();
  const tr = useT();
  const busy = React.useRef(false);
  const previous = React.useRef<{ inputs: string; id: string } | null>(null);
  const [name, setName] = React.useState(manifest.team.name);
  const [repository, setRepository] = React.useState("");
  const [model, setModel] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState("");
  const nameError = developmentSquadNameError(name.trim());
  const repositorySlug = developmentSquadRepositorySlug(repository);
  const repositoryInvalid = !!repository.trim() && !repositorySlug;
  const invalid = !!nameError || (!!manifest.provider && !repositorySlug);

  const deploy = async () => {
    if (busy.current || invalid) return;
    busy.current = true;
    setPending(true);
    setError("");
    try {
      const team = name.trim();
      const inputs = JSON.stringify([team, repositorySlug, model.trim()]);
      if (previous.current?.inputs !== inputs) {
        previous.current = { inputs, id: newRequestId() };
      }
      const result = await deployDevelopmentSquad(
        {
          name: team,
          repository: repositorySlug ?? undefined,
          model: model.trim() || undefined,
          manifest,
          requestId: previous.current.id,
        },
        managers,
        rooms,
      );
      antd.message.success(tr("部署请求已发送到 Manager"));
      onRequested(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : tr("部署请求未确认"));
    } finally {
      busy.current = false;
      setPending(false);
    }
  };

  return (
    <antd.Modal
      open
      title={
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <TeamIcon size={15} /> {manifest.form.title}
        </span>
      }
      width={620}
      onCancel={() => {
        if (!busy.current) onCancel();
      }}
      footer={[
        <antd.Button key="cancel" disabled={pending} onClick={onCancel}>
          {tr("取消")}
        </antd.Button>,
        <antd.Button
          key="deploy"
          type="primary"
          loading={pending}
          disabled={pending || invalid}
          onClick={() => void deploy()}
        >
          {manifest.form.submitLabel}
        </antd.Button>,
      ]}
    >
      <div style={{ display: "grid", gap: 10 }}>
        <div style={{ fontSize: 12, color: t.textSecondary }}>
          {tr("清单 v{version} · {description}", {
            version: manifest.version,
            description: manifest.form.description,
          })}
        </div>
        <div style={{ display: "grid", gap: 10, gridTemplateColumns: "1fr 1fr" }}>
          {manifest.form.fields.map((field) => (
            <label
              key={field.key}
              style={{
                display: "grid",
                gap: 4,
                gridColumn: field.key === "model" ? "1 / -1" : undefined,
                fontSize: 12,
              }}
            >
              <span style={{ color: t.text, fontWeight: 600 }}>{field.label}</span>
              {field.key === "name" ? (
                <>
                  <antd.Input
                    value={name}
                    maxLength={10}
                    disabled={pending}
                    onChange={(event: ReactNS.ChangeEvent<HTMLInputElement>) =>
                      setName(event.target.value)
                    }
                  />
                  <span style={{ fontSize: 11, color: nameError ? "#cf1322" : t.textSecondary }}>
                    {nameError || tr("用作 Agent 名称前缀。")}
                  </span>
                </>
              ) : field.key === "repository" ? (
                <>
                  <antd.Input
                    value={repository}
                    placeholder="https://github.com/owner/repository"
                    disabled={pending}
                    onChange={(event: ReactNS.ChangeEvent<HTMLInputElement>) =>
                      setRepository(event.target.value)
                    }
                  />
                  <span style={{ fontSize: 11, color: repositoryInvalid ? "#cf1322" : t.textSecondary }}>
                    {repositoryInvalid
                      ? tr("填写 owner/repository，或粘贴 GitHub 仓库链接。")
                      : tr("支持仓库链接或 owner/repository。")}
                  </span>
                </>
              ) : field.options?.length ? (
                <antd.Select
                  value={model}
                  disabled={pending}
                  onChange={setModel}
                  options={[
                    { value: "", label: tr("使用当前集群默认模型") },
                    ...field.options.map((value) => ({ value, label: value })),
                  ]}
                />
              ) : (
                <antd.Input
                  value={model}
                  placeholder={tr("留空使用当前集群默认模型")}
                  disabled={pending}
                  onChange={(event: ReactNS.ChangeEvent<HTMLInputElement>) =>
                    setModel(event.target.value)
                  }
                />
              )}
            </label>
          ))}
        </div>
        {manifest.provider ? (
          <div style={{ fontSize: 11, color: t.textSecondary }}>
            {tr("先发布或复用四份角色技能，再创建成员。四个角色统一使用 Codex，工具审批默认自动通过。")}
          </div>
        ) : null}
        <div style={{ display: "grid", gap: 6, gridTemplateColumns: "1fr 1fr" }}>
          {manifest.agents.map((role) => (
            <div
              key={role.id}
              style={{
                border: `1px solid ${t.border}`,
                borderRadius: 8,
                padding: "6px 8px",
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 600 }}>
                {role.title} · {name.trim()}-{role.id}
              </div>
              <div style={{ fontSize: 11, color: t.textSecondary }}>
                Skill · {role.skillName}
              </div>
            </div>
          ))}
        </div>
        {manifest.provider ? (
          <div style={{ fontSize: 11, color: t.textSecondary, lineHeight: 1.6 }}>
            <div style={{ fontWeight: 600, color: t.text }}>{tr("GitHub 授权")}</div>
            <div>{tr("优先复用已有授权。缺少授权时，请在 Manager 私聊的安全输入卡片中填写令牌。")}</div>
            <div>{tr("按当前助手提醒周期检查新 Issue，等你确认后再创建任务。")}</div>
          </div>
        ) : null}
        {error ? (
          <antd.Alert type="error" showIcon message={error} />
        ) : null}
      </div>
    </antd.Modal>
  );
}

export default function DevelopmentSquadLauncher({
  managers,
  rooms,
  onRequested,
}: {
  managers?: ManagerInfo[];
  rooms?: TeamRoom[];
  onRequested?: (result: SquadDeploymentResult) => void;
}) {
  const [manifests, setManifests] = React.useState<SquadManifest[]>([]);
  const [selected, setSelected] = React.useState<SquadManifest | null>(null);
  React.useEffect(() => {
    let live = true;
    loadSquadManifests()
      .then((items) => {
        if (live) setManifests(items);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  if (manifests.length === 0) return null;
  return (
    <>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", padding: "2px 0 4px" }}>
        {manifests.map((manifest) => (
          <antd.Button
            key={manifest.id}
            size="small"
            icon={<TeamIcon size={12} />}
            onClick={() => setSelected(manifest)}
          >
            {manifest.form.title}
          </antd.Button>
        ))}
      </div>
      {selected ? (
        <SquadDialog
          key={selected.id}
          manifest={selected}
          managers={managers}
          rooms={rooms}
          onCancel={() => setSelected(null)}
          onRequested={(result) => {
            setSelected(null);
            onRequested?.(result);
          }}
        />
      ) : null}
    </>
  );
}
