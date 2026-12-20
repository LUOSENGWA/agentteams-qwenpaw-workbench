// CrdManage 拆分（QC-196 方案 §5.2）· 员工入职卡（Human CRD 创建表单）——
// 原主组件 JSX R4a 逐字搬移；props = 原闭包变量名（零改写）。

import type * as ReactNS from "react";

import type { HumanForm, TrFn } from "./types";
import LevelHelp from "./LevelHelp";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

interface CrdHumanFormProps {
  hForm: HumanForm;
  setHForm: ReactNS.Dispatch<ReactNS.SetStateAction<HumanForm>>;
  hBusy: boolean;
  doCreateHuman: () => void | Promise<void>;
  teamNames: string[];
  workerNames: string[];
  tr: TrFn;
}

export default function CrdHumanForm({
  hForm,
  setHForm,
  hBusy,
  doCreateHuman,
  teamNames,
  workerNames,
  tr,
}: CrdHumanFormProps) {
  return (
      <antd.Card
        size="small"
        title={tr("员工入职（Human CRD）")}
        styles={{ body: { padding: 10 } }}
      >
        <div style={{ display: "grid", gap: 8 }}>
          <style>{".wb-l2-limit { height: 30px !important; } .wb-l2-limit input { text-align: center !important; height: 30px !important; line-height: 30px !important; padding-top: 0 !important; padding-bottom: 0 !important; box-sizing: border-box; }"}</style>
          <antd.Input
            size="small"
            aria-label={tr("账号名（Matrix localpart，如 alice）")}
            placeholder={tr("账号名（Matrix localpart，如 alice）")}
            value={hForm.name}
            onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
              setHForm({ ...hForm, name: e.target.value })
            }
          />
          <antd.Input
            size="small"
            aria-label={tr("显示名（如 张三）")}
            placeholder={tr("显示名（如 张三）")}
            value={hForm.displayName}
            onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
              setHForm({ ...hForm, displayName: e.target.value })
            }
          />
          <antd.Input
            size="small"
            aria-label={tr("邮箱（可选）")}
            placeholder={tr("邮箱（可选）")}
            value={hForm.email}
            onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
              setHForm({ ...hForm, email: e.target.value })
            }
          />
          {/* 15.36 D：label 精简为 L1/L2/L3 短档名，完整说明进 LevelHelp ? tooltip */}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <antd.Select
              size="small"
              aria-label={tr("权限级别")}
              style={{ flex: 1, minWidth: 0 }}
              value={hForm.permissionLevel}
              onChange={(v: number) =>
                setHForm({ ...hForm, permissionLevel: v })
              }
              options={[
                { value: 1, label: tr("L1 · 管理员") },
                { value: 2, label: tr("L2 · 团队成员") },
                { value: 3, label: tr("L3 · Worker") },
              ]}
            />
            <LevelHelp level={hForm.permissionLevel} tr={tr} />
          </div>
          <antd.Select
            size="small"
            aria-label={tr("可访问团队（可选）")}
            mode="multiple"
            allowClear
            style={{ width: "100%" }}
            placeholder={tr("可访问团队（可选）")}
            value={hForm.accessibleTeams}
            onChange={(v: string[]) =>
              setHForm({ ...hForm, accessibleTeams: v })
            }
            options={teamNames.map((n) => ({ value: n, label: n }))}
          />
          <antd.Select
            size="small"
            aria-label={tr("可访问 Worker（可选）")}
            mode="multiple"
            allowClear
            style={{ width: "100%" }}
            placeholder={tr("可访问 Worker（可选）")}
            value={hForm.accessibleWorkers}
            onChange={(v: string[]) =>
              setHForm({ ...hForm, accessibleWorkers: v })
            }
            options={workerNames.map((n) => ({ value: n, label: n }))}
          />
          {hForm.permissionLevel === 2 ? (
            <div style={{ display: "grid", gap: 6, padding: "6px 8px", border: "1px solid #f0f0f0", borderRadius: 6 }}>
              <div style={{ fontSize: 12, fontWeight: 600 }}>{tr("L2 创建权限（L1 控制）")}</div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <antd.Checkbox
                  checked={hForm.canCreateTeams}
                  onChange={(e: { target: { checked: boolean } }) => setHForm({ ...hForm, canCreateTeams: e.target.checked })}
                >{tr("可新建团队")}</antd.Checkbox>
                <antd.InputNumber
                  size="small" min={0} style={{ flex: 1, minWidth: 80 }}
                  className="wb-l2-limit"
                  aria-label={tr("可新建团队上限（0=不限）")}
                  value={hForm.maxTeams}
                  onChange={(v: number | string | null) => setHForm({ ...hForm, maxTeams: Number(v) || 0 })}
                  placeholder={tr("上限（0=不限）")}
                />
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <antd.Checkbox
                  checked={hForm.canCreateWorkers}
                  onChange={(e: { target: { checked: boolean } }) => setHForm({ ...hForm, canCreateWorkers: e.target.checked })}
                >{tr("可新建 Worker")}</antd.Checkbox>
                <antd.InputNumber
                  size="small" min={0} style={{ flex: 1, minWidth: 80 }}
                  className="wb-l2-limit"
                  aria-label={tr("可新建 Worker 上限（0=不限）")}
                  value={hForm.maxWorkers}
                  onChange={(v: number | string | null) => setHForm({ ...hForm, maxWorkers: Number(v) || 0 })}
                  placeholder={tr("上限（0=不限）")}
                />
              </div>
            </div>
          ) : null}
          <antd.Input
            size="small"
            aria-label={tr("备注（可选）")}
            placeholder={tr("备注（可选）")}
            value={hForm.note}
            onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) => setHForm({ ...hForm, note: e.target.value })}
          />
          <antd.Button
            size="small"
            type="primary"
            loading={hBusy}
            onClick={() => void doCreateHuman()}
          >
            {tr("确认入职")}
          </antd.Button>
        </div>
      </antd.Card>
  );
}
