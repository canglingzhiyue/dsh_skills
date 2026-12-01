"""对 `uvx --with ida-nexus==0.13.0 ida-mcp stdio` 做一次真实 MCP 握手探测。

用法：uv run --no-project probe_mcp.py
输出：initialize 与 tools/list 的原始响应；打印 OK/FAIL 结论行。
限制：只读 —— 只发 initialize + tools/list，不调用任何工具（不碰 IDA 数据库）。
"""

import json
import os
import queue
import subprocess
import sys
import threading
import time

UVX = r"C:\Users\y\.local\bin\uvx.exe"
ARGS = [UVX, "--with", "ida-nexus==0.13.0", "ida-mcp", "stdio", "--agent=dsh-probe"]


def _reader(stream, q):
    """把子进程 stdout 的每一行塞进队列；None 表示流结束。"""
    for line in iter(stream.readline, ""):
        q.put(line)
    q.put(None)


def _send(proc, payload):
    """按 MCP stdio 规范写一行 JSON。"""
    proc.stdin.write((json.dumps(payload) + "\n").encode("utf-8"))
    proc.stdin.flush()


def _wait(q, timeout, label):
    """等一行响应，超时返回 (None, collected)。"""
    collected = []
    end = time.time() + timeout
    while time.time() < end:
        try:
            line = q.get(timeout=max(0.1, end - time.time()))
        except queue.Empty:
            break
        if line is None:
            break
        line = line.strip()
        if not line:
            continue
        collected.append(line)
        try:
            obj = json.loads(line)
        except json.JSONDecodeError:
            continue
        if isinstance(obj, dict) and ("result" in obj or "error" in obj) and obj.get("id") == _wait.expected_id:
            return obj, collected
    print(f"[{label}] 超时，收到 {len(collected)} 行")
    return None, collected


_wait.expected_id = None


def main():
    env = dict(os.environ)
    env["PYTHONUTF8"] = "1"
    env["PYTHONIOENCODING"] = "utf-8"
    proc = subprocess.Popen(ARGS, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE, env=env)
    q = queue.Queue()
    threading.Thread(target=_reader, args=(proc.stdout, q), daemon=True).start()
    err_q = queue.Queue()
    threading.Thread(target=_reader, args=(proc.stderr, err_q), daemon=True).start()

    try:
        _wait.expected_id = 1
        _send(proc, {"jsonrpc": "2.0", "id": 1, "method": "initialize",
                     "params": {"protocolVersion": "2025-06-18", "capabilities": {},
                                "clientInfo": {"name": "dsh-probe", "version": "0"}}})
        init, raw = _wait(q, 90, "initialize")
        if init is None:
            print("[initialize] FAIL 原始输出：")
            for r in raw[:20]:
                print("   ", r[:300])
            return 1
        print(f"[initialize] OK -> {json.dumps(init.get('result', {}).get('serverInfo', {}), ensure_ascii=False)}")

        _send(proc, {"jsonrpc": "2.0", "method": "notifications/initialized", "params": {}})
        _wait.expected_id = 2
        _send(proc, {"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}})
        tools, _ = _wait(q, 60, "tools/list")
        if tools is None or "result" not in tools:
            print("[tools/list] FAIL")
            return 1
        names = [t["name"] for t in tools["result"].get("tools", [])]
        print(f"[tools/list] OK 工具数={len(names)}")
        print("   前 12 个:", ", ".join(names[:12]))
        print("结论行: OK MCP stdio 链路可调用（nexus 0.13.0 / PROTOCOL 9）")
        return 0
    finally:
        proc.kill()
        errs = []
        while True:
            try:
                line = err_q.get_nowait()
            except queue.Empty:
                break
            if line is None:
                break
            errs.append(line.strip())
        if errs:
            print("[stderr]", " | ".join(errs[:6])[:800])


if __name__ == "__main__":
    sys.exit(main())
