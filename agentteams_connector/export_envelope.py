# -*- coding: utf-8 -*-
"""完整配置备份的 v4 自包含密文信封（与 AgentTeams 鸿蒙 App 同格式）。

每次导出单独设密码（≥8 位，不落盘）：
  {v:4, alg:"AES-256-GCM", salt, iter, wrappedKey, iv, ct}
  - PBKDF2-SHA256(password, salt, iter) → KEK（32B）
  - wrappedKey = iv(12B) || AES-256-GCM(KEK, CEK, aad="agentteams-export-gate-v4")
  - iv / ct = AES-256-GCM(CEK, 完整配置 JSON, aad="agentteams-export-v4")
导入必须输入导出时设置的密码；密码错/被篡改 → 解密失败（不返回半截明文）。
"""
from __future__ import annotations

import hashlib
import json
import secrets
from typing import Any, Dict

EXPORT_ENVELOPE_V = 4
EXPORT_ALG = "AES-256-GCM"
EXPORT_AAD = b"agentteams-export-v4"
GATE_AAD = b"agentteams-export-gate-v4"
PBKDF2_ITER = 100000
MIN_ITER = 100000
MAX_ITER = 2000000
EXPORT_PW_MIN_LEN = 8
SALT_BYTES = 16
KEY_BYTES = 32
IV_BYTES = 12
TAG_BYTES = 16


class ExportEnvelopeError(ValueError):
    """信封错误（消息可直接展示给用户）。"""


def _aesgcm() -> Any:
    try:
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    except Exception as exc:  # noqa: BLE001 - 缺依赖时给出可读错误
        raise ExportEnvelopeError(
            "完整备份加解密不可用：缺少 cryptography 依赖"
        ) from exc
    return AESGCM


def _derive_key(password: str, salt: bytes, iterations: int) -> bytes:
    return hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, iterations, dklen=KEY_BYTES
    )


def _hex_bytes(value: Any, where: str, exact_len: int | None = None) -> bytes:
    if not isinstance(value, str) or len(value) % 2 or not value:
        raise ExportEnvelopeError(f"导出文件格式损坏：{where}")
    try:
        raw = bytes.fromhex(value)
    except ValueError as exc:
        raise ExportEnvelopeError(f"导出文件格式损坏：{where}") from exc
    if exact_len is not None and len(raw) != exact_len:
        raise ExportEnvelopeError(f"导出文件格式损坏：{where}")
    return raw


def build_envelope(password: str, plaintext: str) -> Dict[str, Any]:
    """构建 v4 自包含信封；密码过短 → ExportEnvelopeError。"""
    if not isinstance(password, str) or len(password) < EXPORT_PW_MIN_LEN:
        raise ExportEnvelopeError(f"导出密码至少 {EXPORT_PW_MIN_LEN} 位")
    AESGCM = _aesgcm()
    salt = secrets.token_bytes(SALT_BYTES)
    cek = secrets.token_bytes(KEY_BYTES)
    kek = _derive_key(password, salt, PBKDF2_ITER)
    w_iv = secrets.token_bytes(IV_BYTES)
    wrapped = w_iv + AESGCM(kek).encrypt(w_iv, cek, GATE_AAD)
    iv = secrets.token_bytes(IV_BYTES)
    ct = AESGCM(cek).encrypt(iv, plaintext.encode("utf-8"), EXPORT_AAD)
    return {
        "v": EXPORT_ENVELOPE_V,
        "alg": EXPORT_ALG,
        "salt": salt.hex(),
        "iter": PBKDF2_ITER,
        "wrappedKey": wrapped.hex(),
        "iv": iv.hex(),
        "ct": ct.hex(),
    }


def _parse_envelope(envelope: Any) -> Dict[str, Any]:
    """接受 dict 或 JSON 文本（可再包一层 JSON 字符串）。"""
    if isinstance(envelope, str):
        text = envelope.strip()
        try:
            parsed = json.loads(text)
        except Exception as exc:  # noqa: BLE001
            raise ExportEnvelopeError("导出文件格式损坏：不是合法 JSON") from exc
        if isinstance(parsed, str):
            try:
                parsed = json.loads(parsed)
            except Exception as exc:  # noqa: BLE001
                raise ExportEnvelopeError("导出文件格式损坏：不是合法 JSON") from exc
        envelope = parsed
    if not isinstance(envelope, dict):
        raise ExportEnvelopeError(
            "导出文件不是 v4 密文信封（旧版明文导出不再支持；请用新版重新导出）"
        )
    if envelope.get("v") != EXPORT_ENVELOPE_V:
        raise ExportEnvelopeError(
            "导出文件不是 v4 密文信封（旧版明文导出不再支持；请用新版重新导出）"
        )
    if envelope.get("alg") != EXPORT_ALG:
        raise ExportEnvelopeError("导出文件格式损坏：不支持的加密算法")
    return envelope


def decrypt_envelope(password: str, envelope: Any) -> str:
    """解密 v4 信封 → 配置 JSON 明文串；错密码/篡改 → ExportEnvelopeError。"""
    record = _parse_envelope(envelope)
    salt = _hex_bytes(record.get("salt"), "salt", SALT_BYTES)
    iterations = record.get("iter")
    if (
        not isinstance(iterations, int)
        or isinstance(iterations, bool)
        or iterations < MIN_ITER
        or iterations > MAX_ITER
    ):
        raise ExportEnvelopeError("导出文件格式损坏：iter")
    wrapped = _hex_bytes(record.get("wrappedKey"), "wrappedKey", IV_BYTES + KEY_BYTES + TAG_BYTES)
    iv = _hex_bytes(record.get("iv"), "iv", IV_BYTES)
    ct = _hex_bytes(record.get("ct"), "ct")
    if len(ct) < TAG_BYTES + 1:
        raise ExportEnvelopeError("导出文件格式损坏：ct")
    if not isinstance(password, str) or not password:
        raise ExportEnvelopeError("请输入导出时设置的密码")
    AESGCM = _aesgcm()
    try:
        kek = _derive_key(password, salt, iterations)
        cek = AESGCM(kek).decrypt(wrapped[:IV_BYTES], wrapped[IV_BYTES:], GATE_AAD)
        plain = AESGCM(cek).decrypt(iv, ct, EXPORT_AAD)
    except ExportEnvelopeError:
        raise
    except Exception as exc:  # noqa: BLE001 - 密码错/被篡改统一可读错
        raise ExportEnvelopeError("解密失败：密码错误或文件已损坏") from exc
    if len(cek) != KEY_BYTES:
        raise ExportEnvelopeError("解密失败：密码错误或文件已损坏")
    try:
        return plain.decode("utf-8")
    except UnicodeDecodeError as exc:
        raise ExportEnvelopeError("解密失败：密码错误或文件已损坏") from exc
