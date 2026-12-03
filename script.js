const input = document.querySelector("#proxy-input");
const protocolSelect = document.querySelector("#protocol");
const output = document.querySelector("#proxy-output");
const message = document.querySelector("#output-message");
const validCount = document.querySelector("#valid-count");
const duplicateCount = document.querySelector("#duplicate-count");
const invalidCount = document.querySelector("#invalid-count");
const lineCount = document.querySelector("#line-count");
const copyButton = document.querySelector("#copy-button");
const downloadButton = document.querySelector("#download-button");

function updateLineCount() {
  const count = input.value.split(/\r?\n/).filter((line) => line.trim() && !line.trim().startsWith("#")).length;
  lineCount.textContent = `${count} سطر`;
}

function parseEndpoint(rawLine) {
  let value = rawLine.trim();
  if (!value || value.startsWith("#")) return { ignored: true };

  value = value.replace(/^(https?|socks5h?):\/\//i, "");
  if (/[\s/@?#]/.test(value) || value.includes("://")) return { error: true };

  const match = value.match(/^(\[[0-9a-fA-F:.]+\]|[^:\[\]]+):(\d{1,5})$/);
  if (!match) return { error: true };

  const host = match[1];
  const port = Number(match[2]);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return { error: true };

  if (host.startsWith("[")) {
    try {
      new URL(`http://${host}:${port}`);
    } catch {
      return { error: true };
    }
  } else {
    const parts = host.split(".");
    const looksLikeIpv4 = parts.length === 4 && parts.every((part) => /^\d+$/.test(part));
    if (looksLikeIpv4 && parts.some((part) => Number(part) > 255)) return { error: true };
    if (!looksLikeIpv4) {
      const validDomain = host.length <= 253 && parts.every((part) =>
        part.length >= 1 && part.length <= 63 && /^[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/.test(part)
      );
      if (!validDomain) return { error: true };
    }
  }

  return { host, port, key: `${host.toLowerCase()}:${port}` };
}

function generateList() {
  const protocol = protocolSelect.value;
  const lines = input.value.split(/\r?\n/);
  const seen = new Set();
  const generated = [];
  let invalid = 0;
  let duplicate = 0;

  for (const line of lines) {
    const endpoint = parseEndpoint(line);
    if (endpoint.ignored) continue;
    if (endpoint.error) {
      invalid += 1;
      continue;
    }
    if (seen.has(endpoint.key)) {
      duplicate += 1;
      continue;
    }
    seen.add(endpoint.key);
    generated.push(`${protocol}://${endpoint.host}:${endpoint.port}`);
  }

  output.value = generated.join("\n");
  validCount.textContent = generated.length;
  duplicateCount.textContent = duplicate;
  invalidCount.textContent = invalid;
  document.querySelector("#output-protocol").textContent = protocol.toUpperCase();
  copyButton.disabled = generated.length === 0;
  downloadButton.disabled = generated.length === 0;

  message.className = "output-message";
  if (generated.length === 0) {
    message.textContent = "ما لقينا عناوين صالحة. راجع صيغة host:port وحاول مرة ثانية.";
    message.classList.add("error");
  } else {
    message.textContent = `تم إنشاء ${generated.length} عنوان. تم تجاهل ${duplicate} مكرر و${invalid} غير صالح.`;
    message.classList.add("success");
  }
}

input.addEventListener("input", updateLineCount);
protocolSelect.addEventListener("change", () => {
  document.querySelector("#output-protocol").textContent = protocolSelect.value.toUpperCase();
});
document.querySelector("#generate-button").addEventListener("click", generateList);

document.querySelector("#sample-button").addEventListener("click", () => {
  input.value = "proxy.example.com:8080\n192.0.2.25:1080\nproxy.demo.net:3128\nproxy.example.com:8080\ninvalid-address";
  protocolSelect.value = "http";
  updateLineCount();
  generateList();
});

document.querySelector("#clear-button").addEventListener("click", () => {
  input.value = "";
  output.value = "";
  validCount.textContent = "0";
  duplicateCount.textContent = "0";
  invalidCount.textContent = "0";
  copyButton.disabled = true;
  downloadButton.disabled = true;
  message.className = "output-message";
  message.textContent = "بانتظار العناوين التي تدخلها.";
  updateLineCount();
});

copyButton.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(output.value);
    message.className = "output-message success";
    message.textContent = "تم نسخ القائمة.";
  } catch {
    output.focus();
    output.select();
    const copied = document.execCommand("copy");
    message.className = `output-message ${copied ? "success" : "error"}`;
    message.textContent = copied ? "تم نسخ القائمة." : "تعذر النسخ تلقائيًا؛ حدد النص وانسخه يدويًا.";
  }
});

downloadButton.addEventListener("click", () => {
  const file = new Blob([output.value], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = "proxy-list.txt";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
});

updateLineCount();
