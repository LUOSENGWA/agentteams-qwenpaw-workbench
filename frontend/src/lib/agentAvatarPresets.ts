// Agent 头像预设：对齐 Dashboard PR #275 的八个「模型娘」Worker 头像。
// 图片是 Dashboard public/avatars/model-girl-*.png 的 160×160 WebP 派生版，
// 随 bundle 内联；许可与署名见 ../assets/avatars/README.md 与
// THIRD-PARTY-NOTICES。预设 id 与 Dashboard 一致；Controller 只存最终
// 图片字节，不依赖 id。

import model_girl_deepseek from "../assets/avatars/model-girl-deepseek.webp?inline";
import model_girl_gpt from "../assets/avatars/model-girl-gpt.webp?inline";
import model_girl_qwen from "../assets/avatars/model-girl-qwen.webp?inline";
import model_girl_claude from "../assets/avatars/model-girl-claude.webp?inline";
import model_girl_kimi from "../assets/avatars/model-girl-kimi.webp?inline";
import model_girl_glm from "../assets/avatars/model-girl-glm.webp?inline";
import model_girl_gemini from "../assets/avatars/model-girl-gemini.webp?inline";
import model_girl_grok from "../assets/avatars/model-girl-grok.webp?inline";

export interface AgentAvatarSeries { id: string; label: string; }
export interface AgentAvatarPreset { id: string; series: string; label: string; src: string; }

export const AGENT_AVATAR_SERIES: AgentAvatarSeries[] = [
  { id: "model-girl", label: "模型娘" },
];

export const AGENT_AVATAR_PRESETS: AgentAvatarPreset[] = [
  { id: "model-girl-deepseek", series: "model-girl", label: "DeepSeek", src: model_girl_deepseek },
  { id: "model-girl-gpt", series: "model-girl", label: "GPT", src: model_girl_gpt },
  { id: "model-girl-qwen", series: "model-girl", label: "千问", src: model_girl_qwen },
  { id: "model-girl-claude", series: "model-girl", label: "Claude", src: model_girl_claude },
  { id: "model-girl-kimi", series: "model-girl", label: "Kimi", src: model_girl_kimi },
  { id: "model-girl-glm", series: "model-girl", label: "GLM", src: model_girl_glm },
  { id: "model-girl-gemini", series: "model-girl", label: "Gemini", src: model_girl_gemini },
  { id: "model-girl-grok", series: "model-girl", label: "Grok", src: model_girl_grok },
];

export function agentAvatarPresetsForSeries(seriesId: string): AgentAvatarPreset[] {
  return AGENT_AVATAR_PRESETS.filter((preset) => preset.series === seriesId);
}
