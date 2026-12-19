"use strict";
// This drawer only copies static commands. No game files or progress are read here.
(() => {
  const panel = document.getElementById("syncDiagnostics");
  if (!panel) return;
  const notice = document.getElementById("diagNotice");
  let timer;
  function reset() {
    clearTimeout(timer);
    notice.textContent = "";
    for (const button of panel.querySelectorAll("[data-command]")) button.textContent = "Copy";
  }
  function show() {
    if (!panel.isConnected || panel.open) return;
    reset();
    panel.showModal();
    panel.scrollTop = 0;
  }
  for (const id of ["diagnosticsOpen", "diagnosticsHelp"])
    document.getElementById(id).addEventListener("click", show);
  document.getElementById("diagnosticsClose").addEventListener("click", () => panel.close());
  panel.addEventListener("click", (event) => {
    if (event.target !== panel) return;
    const rect = panel.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right) panel.close();
  });
  panel.addEventListener("close", () => {
    reset();
    const url = new URL(location.href);
    if (url.searchParams.get("panel") === "diagnostics") {
      url.searchParams.delete("panel");
      history.replaceState(history.state, "", url);
    }
  });
  for (const button of panel.querySelectorAll("[data-command]")) {
    const source = document.getElementById(button.dataset.command);
    button.addEventListener("click", async () => {
      reset();
      try {
        await navigator.clipboard.writeText(source.textContent);
        if (!panel.open) return;
        button.textContent = "Copied";
        notice.textContent = "Copied. Paste into WoW chat and press Enter.";
        timer = setTimeout(reset, 3000);
      } catch {
        if (!panel.open) return;
        // A browser may disable clipboard writes. Leave the exact command selected.
        source.focus({ preventScroll: true });
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(source);
        selection.removeAllRanges();
        selection.addRange(range);
        notice.textContent = "Command selected. Press Ctrl+C or use your device’s Copy action.";
      }
    });
  }
  if (new URLSearchParams(location.search).get("panel") === "diagnostics") show();
})();
