(() => {
  const $ = id => document.getElementById(id);
  const database = window.database;
  const sharedBase = "shared";
  const withdrawRef = database.ref(`${sharedBase}/withdraw/tugas`);
  const deletedWithdrawRef = database.ref(`${sharedBase}/withdraw/riwayatHapus`);
  let withdrawInputTimer = null;
  let lastQueuedText = "";

  function message(text, isError=false) {
    window.appMessage("withdrawStatus", text, isError);
  }

  async function cleanupOldWithdrawHistory(data) {
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const updates = {};
    Object.entries(data || {}).forEach(([id, task]) => {
      const deletedAt = Number(task && task.deletedAt);
      if (Number.isFinite(deletedAt) && deletedAt > 0 && deletedAt < cutoff) {
        updates[`${sharedBase}/withdraw/riwayatHapus/${id}`] = null;
      }
    });
    if (!Object.keys(updates).length) return;
    try {
      await database.ref().update(updates);
    } catch (err) {
      message("Gagal membersihkan riwayat lebih dari 7 hari: " + err.message, true);
    }
  }

  async function addWithdrawLines(rawText) {
    const lines = rawText.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    if (!lines.length) return;
    try {
      const updates = {};
      lines.forEach(text => {
        const id = withdrawRef.push().key;
        updates[id] = {text, createdAt: firebase.database.ServerValue.TIMESTAMP};
      });
      await withdrawRef.update(updates);
      message(lines.length + " tugas berhasil ditambahkan dan disinkronkan.");
      return true;
    } catch (err) {
      message("Gagal menambahkan tugas: " + err.message, true);
      return false;
    }
  }

  const withdrawInput = $("withdrawWA");
  withdrawInput.addEventListener("input", () => {
    clearTimeout(withdrawInputTimer);
    const current = withdrawInput.value;
    if (!current.trim()) return;
    withdrawInputTimer = setTimeout(async () => {
      const value = withdrawInput.value;
      if (!value.trim() || value === lastQueuedText) return;
      lastQueuedText = value;
      const added = await addWithdrawLines(value);
      if (added && withdrawInput.value === value) withdrawInput.value = "";
      lastQueuedText = "";
    }, 900);
  });

  function renderWithdrawTasks(data) {
    const list = $("withdrawTasks");
    const tasks = Object.entries(data || {}).map(([id, task]) => ({id, ...task}));
    tasks.sort((a,b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
    list.innerHTML = "";
    const remaining = $("withdrawRemaining");
    if (remaining) remaining.textContent = `Sisa tugas Withdraw: ${tasks.length}`;
    if (!tasks.length) {
      list.innerHTML = '<div class="empty">Belum ada tugas Withdraw.</div>';
      return;
    }
    tasks.forEach((task, index) => {
      const row = document.createElement("article");
      row.className = "withdrawTask";
      const number = document.createElement("span");
      number.className = "withdrawTaskNumber";
      number.textContent = String(index + 1);
      const text = document.createElement("div");
      text.className = "withdrawTaskText";
      text.textContent = task.text || "";

      const copy = document.createElement("button");
      copy.className = "withdrawCopy";
      copy.type = "button";
      copy.setAttribute("aria-label", "Salin tugas Withdraw");
      copy.title = "Salin";
      copy.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2"></rect><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h3"></path></svg>';
      copy.addEventListener("click", async () => {
        if (await window.copyText(task.text || "")) message("Tugas berhasil disalin.");
        else message("Tidak dapat menyalin tugas.", true);
      });

      const del = document.createElement("button");
      del.className = "withdrawDelete";
      del.type = "button";
      del.setAttribute("aria-label", "Hapus tugas Withdraw");
      del.title = "Hapus";
      del.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v7m6-7v7"/></svg>';
      del.addEventListener("click", async () => {
        try {
          const archived = {...task, deletedAt: firebase.database.ServerValue.TIMESTAMP};
          const updates = {};
          updates[`shared/withdraw/riwayatHapus/${task.id}`] = archived;
          updates[`shared/withdraw/tugas/${task.id}`] = null;
          await database.ref().update(updates);
          message("Tugas dipindahkan ke Riwayat Hapus.");
        } catch (err) {
          message("Gagal memindahkan tugas: " + err.message, true);
        }
      });
      row.append(number, text, copy, del);
      list.appendChild(row);
    });
  }

  function renderDeletedWithdrawTasks(data) {
    const list = $("withdrawHistoryList");
    const tasks = Object.entries(data || {}).map(([id, task]) => ({id, ...task}));
    tasks.sort((a,b) => Number(b.deletedAt || 0) - Number(a.deletedAt || 0));
    list.innerHTML = "";
    if (!tasks.length) {
      list.innerHTML = '<div class="empty">Belum ada riwayat tugas yang dihapus.</div>';
      return;
    }
    tasks.forEach(task => {
      const item = document.createElement("div");
      item.className = "withdrawHistoryEntry";
      const title = document.createElement("strong");
      title.textContent = task.text || "";
      item.appendChild(title);

      const date = document.createElement("small");
      date.textContent = task.deletedAt ? new Date(task.deletedAt).toLocaleString("id-ID") : "";

      const restore = document.createElement("button");
      restore.className = "withdrawRestore";
      restore.type = "button";
      restore.setAttribute("aria-label", "Pulihkan tugas Withdraw");
      restore.title = "Restore tugas";
      restore.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8m0-5v5h5M3 12h8m-3-3 3 3-3 3"/></svg>';
      restore.addEventListener("click", async () => {
        try {
          const restored = {...task};
          delete restored.deletedAt;
          const updates = {};
          updates[`shared/withdraw/tugas/${task.id}`] = restored;
          updates[`shared/withdraw/riwayatHapus/${task.id}`] = null;
          await database.ref().update(updates);
          message("Tugas berhasil dipulihkan ke Tugas Withdraw.");
        } catch (err) {
          message("Gagal memulihkan tugas: " + err.message, true);
        }
      });

      const deleteHistory = document.createElement("button");
      deleteHistory.className = "withdrawHistoryDelete";
      deleteHistory.type = "button";
      deleteHistory.setAttribute("aria-label", "Hapus riwayat tugas");
      deleteHistory.title = "Hapus dari riwayat";
      deleteHistory.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"/></svg>';
      deleteHistory.addEventListener("click", async () => {
        try {
          await database.ref(`shared/withdraw/riwayatHapus/${task.id}`).remove();
          message("Riwayat tugas berhasil dihapus.");
        } catch (err) {
          message("Gagal menghapus riwayat: " + err.message, true);
        }
      });
      item.append(title, date, restore, deleteHistory);
      list.appendChild(item);
    });
  }

  withdrawRef.on("value", snap => renderWithdrawTasks(snap.val() || {}),
    err => message("Gagal memuat tugas: " + err.message, true));
  deletedWithdrawRef.on("value", snap => {
    const history = snap.val() || {};
    renderDeletedWithdrawTasks(history);
    cleanupOldWithdrawHistory(history);
  }, err => message("Gagal memuat riwayat hapus: " + err.message, true));

  $("toggleWithdrawHistory").addEventListener("click", () => {
    const panel = $("withdrawHistoryPanel");
    const opening = panel.classList.contains("hidden");
    panel.classList.toggle("hidden", !opening);
    $("toggleWithdrawHistory").setAttribute("aria-expanded", String(opening));
  });

  database.ref(".info/connected").on("value", snap => {
    message(snap.val() === true ? "Terhubung ke Firebase dan sinkron." : "Menghubungkan ke Firebase...");
  });
})();