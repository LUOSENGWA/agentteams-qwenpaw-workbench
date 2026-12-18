/**
 * WorkerDshSkillsPanel.tsx — DSH 运行时「技能」只读面板。
 *
 * DSH 的技能不是配置面：controller surface v3 不声明 skills face（Controller
 * /workers/{n}/skills 仅支持 qwenpaw worker），技能由 TeamHarness 适配器每 turn
 * 按角色从 plugin.yaml 投影到 <worker home>/runtime/dsh-skills/<dir>/SKILL.md，
 * cordis.patch.yml 的 skill-filesystem 插件 customSkillDirs 指向该目录。
 * 本面板只读展示该技能根（经 connector docker exec 读 SKILL.md front-matter）。
 *
 * 纪律：React/antd 取宿主（window.QwenPaw.host）；i18n 键全量注册 en。
 */
import type * as ReactNS from "react";

import { fetchWorkerDshSkills, type WorkerDshSkillEntry } from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { BrainIcon } from "./icons";
import { WorkerCollapseCard } from "./WorkerPanelsShared";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

export default function WorkerDshSkillsPanel(props: {
  name: string;
  sheet?: boolean;
}): JSX.Element {
  const { name, sheet } = props;
  const tr = useT();
  const t = useThemeColors();
  const [open, setOpen] = React.useState(sheet === true);
  const [loading, setLoading] = React.useState(true);
  const [skills, setSkills] = React.useState<WorkerDshSkillEntry[]>([]);
  const [root, setRoot] = React.useState("");
  const [err, setErr] = React.useState("");

  const load = React.useCallback(async () => {
    setLoading(true);
    setErr("");
    try {
      const res = await fetchWorkerDshSkills(name);
      setSkills(res.skills ?? []);
      setRoot(res.root ?? "");
    } catch (e) {
      setSkills([]);
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [name]);

  React.useEffect(() => {
    void load();
  }, [load]);

  return (
    <WorkerCollapseCard
      open={open}
      sheet={sheet}
      icon={<BrainIcon size={13} />}
      title={tr("技能（DSH 角色投影 · 只读）")}
      titleExtra={
        <antd.Tag style={{ marginInlineEnd: 0, fontSize: 10 }}>
          {skills.length}
        </antd.Tag>
      }
      headerExtra={
        <>
          <div style={{ flex: 1 }} />
          <antd.Button size="small" loading={loading} onClick={() => void load()}>
            {tr("重新读取")}
          </antd.Button>
        </>
      }
      onExpand={() => setOpen(true)}
      onCollapse={() => setOpen(false)}
    >
      <div style={{ display: "grid", gap: 10 }}>
        <antd.Alert
          type="info"
          showIcon
          message={tr(
            "DSH 的技能不是配置面：TeamHarness 适配器每 turn 按角色从 plugin.yaml 投影到 runtime/dsh-skills（cordis.patch.yml 的 skill-filesystem 指向该目录）。此处只读展示。",
          )}
        />
        {err ? (
          <antd.Alert
            type="error"
            showIcon
            message={tr("读取 Worker 技能失败")}
            description={err}
          />
        ) : null}
        {!loading && !err && skills.length === 0 ? (
          <div style={{ fontSize: 12, color: t.textSecondary, padding: 8 }}>
            {tr("该 Worker 暂无投影技能")}
          </div>
        ) : null}
        <div style={{ display: "grid", gap: 6 }}>
          {skills.map((s) => (
            <div
              key={s.dir}
              style={{
                border: `1px solid ${t.border}`,
                borderRadius: 8,
                padding: "6px 8px",
                background: t.cardBg,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 600 }}>
                {s.name || s.dir}
                <span style={{ fontSize: 10.5, color: t.textSecondary, marginLeft: 6 }}>
                  {s.dir}
                </span>
              </div>
              <div style={{ fontSize: 11, color: t.textSecondary, whiteSpace: "pre-wrap" }}>
                {s.description}
              </div>
            </div>
          ))}
        </div>
        {root ? (
          <div style={{ fontSize: 10.5, color: t.textSecondary }}>
            {tr("技能根")}：{root}
          </div>
        ) : null}
      </div>
    </WorkerCollapseCard>
  );
}