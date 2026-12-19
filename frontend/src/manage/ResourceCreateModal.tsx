// ResourceCreateModal — resource creation entry shared by Team/People
// management. The old standalone CRD section is retired; team/worker creation
// lives under Team management and human creation under People management.
//
// The modal body is mounted only while open so each creation flow starts from
// its existing hook state (useTeamCrd/useHumanCrd).

import type * as ReactNS from "react";

import { useThemeColors } from "../theme";
import { useT } from "../i18n";
import { useModelCatalog } from "../crdmanage/useModelCatalog";
import { useHumanCrd } from "../crdmanage/useHumanCrd";
import { useTeamCrd } from "../crdmanage/useTeamCrd";
import CrdHumanForm from "../crdmanage/CrdHumanForm";
import CrdTeamForm from "../crdmanage/CrdTeamForm";
import CrdCheckPanel from "../crdmanage/CrdCheckPanel";
import CrdWorkerForm from "../crdmanage/CrdWorkerForm";
import { useMillforgeCreate } from "../millforge/useMillforgeCreate";
import type { ManageData } from "./types";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

export type ResourceCreateKind = "human" | "team" | "worker";

interface ResourceCreateModalProps {
  open: boolean;
  kind: ResourceCreateKind | null;
  data: ManageData;
  onClose: () => void;
}

export default function ResourceCreateModal({
  open,
  kind,
  data,
  onClose,
}: ResourceCreateModalProps) {
  const t = useThemeColors();
  const tr = useT();
  if (!open || !kind) return null;
  const title =
    kind === "human"
      ? tr("新建用户")
      : kind === "team"
        ? tr("创建团队")
        : tr("新建 Worker");
  return (
    <antd.Modal
      open
      title={title}
      footer={null}
      width={960}
      style={{ maxWidth: "92vw" }}
      styles={{ body: { maxHeight: "74vh", overflowY: "auto" } }}
      onCancel={onClose}
    >
      {kind === "human" ? (
        <HumanCreateBody data={data} t={t} tr={tr} />
      ) : (
        <TeamWorkerCreateBody kind={kind} data={data} t={t} tr={tr} />
      )}
    </antd.Modal>
  );
}

function HumanCreateBody({
  data,
  t,
  tr,
}: {
  data: ManageData;
  t: ReturnType<typeof useThemeColors>;
  tr: (s: string, v?: Record<string, string | number>) => string;
}) {
  const onRefresh = data.onRefreshAdmin ?? (() => undefined);
  const human = useHumanCrd({ onRefresh, tr });
  if (!data.admin) {
    return (
      <div style={{ padding: 12, textAlign: "center" }}>
        <antd.Spin spinning>
          <span style={{ color: t.textSecondary, fontSize: 12 }}>
            {tr("管理数据加载中…")}
          </span>
        </antd.Spin>
      </div>
    );
  }
  const teamNames = data.admin.teams.map((team) => team.name);
  const workerNames = data.admin.workers.map((worker) => worker.name);
  return (
    <>
      <CrdHumanForm
        hForm={human.hForm}
        setHForm={human.setHForm}
        hBusy={human.hBusy}
        doCreateHuman={human.doCreateHuman}
        teamNames={teamNames}
        workerNames={workerNames}
        tr={tr}
      />
      {human.created ? (
        <antd.Modal
          open
          title={tr("入职成功——初始密码")}
          onCancel={() => human.setCreated(null)}
          footer={
            <antd.Space>
              <antd.Button onClick={human.copyPassword}>{tr("复制")}</antd.Button>
              <antd.Button type="primary" onClick={() => human.setCreated(null)}>
                {tr("我已保存")}
              </antd.Button>
            </antd.Space>
          }
        >
          <div style={{ fontSize: 12, color: t.textSecondary, marginBottom: 10 }}>
            {tr("此密码只显示一次，关闭后无法找回。请让用户首次 Matrix 登录后立即修改。")}
          </div>
          <antd.Input
            readOnly
            value={`${human.created.name} / ${human.created.password}`}
            style={{ fontFamily: "monospace" }}
          />
        </antd.Modal>
      ) : null}
    </>
  );
}

function TeamWorkerCreateBody({
  kind,
  data,
  t,
  tr,
}: {
  kind: "team" | "worker";
  data: ManageData;
  t: ReturnType<typeof useThemeColors>;
  tr: (s: string, v?: Record<string, string | number>) => string;
}) {
  const teams = data.admin?.teams ?? [];
  const workers = data.admin?.workers ?? [];
  const onRefresh = data.onRefreshAdmin ?? (() => undefined);
  const catalog = useModelCatalog({ workers, tr });
  const mf = useMillforgeCreate(tr, workers);
  const mfPreRef = React.useRef(mf.preCreate);
  mfPreRef.current = mf.preCreate;
  const mfPostRef = React.useRef(mf.postCreate);
  mfPostRef.current = mf.postCreate;
  const mfPre = React.useCallback((name: string) => mfPreRef.current(name), []);
  const mfPost = React.useCallback((): string | null => mfPostRef.current(), []);
  const team = useTeamCrd({
    teams,
    workers,
    onRefresh,
    tr,
    catalog,
    millforgePreCreate: mfPre,
    millforgePostCreate: mfPost,
  });
  if (!data.admin) {
    return (
      <div style={{ padding: 12, textAlign: "center" }}>
        <antd.Spin spinning>
          <span style={{ color: t.textSecondary, fontSize: 12 }}>
            {tr("管理数据加载中…")}
          </span>
        </antd.Spin>
      </div>
    );
  }
  const workerNames = workers.map((worker) => worker.name);
  const humanNames = data.admin.humans.map((human) => human.name);
  if (kind === "worker") {
    return (
      <CrdWorkerForm
        nw={team.nw}
        setNw={team.setNw}
        doCreateWorker={team.doCreateWorker}
        modelOptions={catalog.modelOptions}
        modelCandidates={catalog.modelCandidates}
        loadSoulFile={catalog.loadSoulFile}
        tr={tr}
        t={t}
      />
    );
  }
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ flex: 1 }} />
        <antd.Button
          size="small"
          loading={team.exporting}
          onClick={() => void team.doExportCrd()}
        >
          {tr("导出 JSON")}
        </antd.Button>
      </div>
      <CrdTeamForm
        tForm={team.tForm}
        setTForm={team.setTForm}
        workerRows={team.workerRows}
        updateRow={team.updateRow}
        removeRow={team.removeRow}
        addRow={team.addRow}
        doCreateTeam={team.doCreateTeam}
        tBusy={team.tBusy}
        workers={workers}
        humanNames={humanNames}
        workerNames={workerNames}
        modelOptions={catalog.modelOptions}
        modelCandidates={catalog.modelCandidates}
        modelOf={catalog.modelOf}
        loadSoulFile={catalog.loadSoulFile}
        millforge={mf}
        tr={tr}
        t={t}
      />
      <CrdCheckPanel tCheck={team.tCheck} startTeamCheck={team.startTeamCheck} tr={tr} t={t} />
    </div>
  );
}
