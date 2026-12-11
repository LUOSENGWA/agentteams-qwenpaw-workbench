// entry.tsx — 先 setup（jsdom + host），后 test-body（面板模块顶层读 host）。
import "./ui-setup";
import "./test-body";