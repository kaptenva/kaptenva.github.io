(() => {
  const $ = id => document.getElementById(id);
  const database = window.database;
  const sharedBase = "shared";
  const vaRefs = {};
  const saveTimers = { va1: null, va2: null };
  const deletedNoticeTimers = { va1: null, va2: null };

  function message(text, isError=false) {
    window.appMessage("appStatus", text, isError);
  }

  function showDeletedNotice(slot, deletedAt) {
    const input = $(slot === "va1" ? "input1" : "input2");
    if (!input) return;
    if (deletedNoticeTimers[slot]) clearTimeout(deletedNoticeTimers[slot]);
    const originalPlaceholder = input.dataset.originalPlaceholder || "";
    const elapsed = Date.now() - Number(deletedAt || 0);
    const duration = Math.max(0, 1800 - elapsed);
    if (!deletedAt || duration <= 0) {
      input.placeholder = originalPlaceholder;
      input.classList.remove("deletedNotice");
      return;
    }
    input.value = "";
    input.placeholder = "Teks Dihapus";
    input.classList.add("deletedNotice");
    deletedNoticeTimers[slot] = window.setTimeout(() => {
      if (input.value === "" && input.classList.contains("deletedNotice")) {
        input.placeholder = input.dataset.originalPlaceholder || "";
        input.classList.remove("deletedNotice");
      }
      deletedNoticeTimers[slot] = null;
    }, duration);
  }

  function setInput(slot, value, animate=false, deletedAt=null) {
    const isOne = slot === "va1";
    const input = $(isOne ? "input1" : "input2");
    const hint = $(isOne ? "sync1" : "sync2");
    if (!input) return;
    if (value) {
      if (deletedNoticeTimers[slot]) clearTimeout(deletedNoticeTimers[slot]);
      deletedNoticeTimers[slot] = null;
      input.classList.remove("deletedNotice");
      input.placeholder = input.dataset.originalPlaceholder || "";
    }
    input.value = value || "";
    if (!value && deletedAt) showDeletedNotice(slot, deletedAt);
    if (!hint) return;
    if (animate && value && value !== "__VA_COPY_CLEAR_SIGNAL__") {
      hint.innerHTML = '<span class="waveDots"><i></i><i></i><i></i><i></i><i></i></span>';
      setTimeout(() => { hint.textContent = ""; }, 900);
    } else {
      hint.textContent = "";
    }
  }

  async function writeVa(slot, value, wasCopied=false) {
    if (!vaRefs[slot]) return;
    try {
      await vaRefs[slot].set({
        text: value,
        updatedAt: firebase.database.ServerValue.TIMESTAMP,
        deletedAt: wasCopied ? firebase.database.ServerValue.TIMESTAMP : null
      });
    } catch (err) {
      message("Gagal menyimpan " + slot.toUpperCase() + ": " + err.message, true);
    }
  }

  async function copyVa(slot) {
    const input = $(slot === "va1" ? "input1" : "input2");
    const content = input.value.trim();
    if (!content) { message("Kolom masih kosong.", true); return; }
    if (!(await window.copyText(content))) {
      message("Gagal menyalin. Coba tekan tombol Salin lagi.", true);
      return;
    }
    input.value = "";
    input.dataset.originalPlaceholder = input.placeholder;
    await writeVa(slot, "", true);
    message("Teks berhasil disalin.");
  }

  async function pasteClipboard(slot, inputId) {
    const input = $(inputId);
    if (!navigator.clipboard || !navigator.clipboard.readText) return;
    try {
      const text = await navigator.clipboard.readText();
      if (!text || !text.trim()) return;
      input.value = text;
      await writeVa(slot, text);
    } catch (_) {
      // Pengguna tetap dapat memakai menu Tempel Android jika akses clipboard ditolak.
    }
  }

  [["va1","input1"],["va2","input2"]].forEach(([slot,id]) => {
    const input = $(id);
    input.addEventListener("click", () => pasteClipboard(slot,id));
    input.addEventListener("input", () => {
      clearTimeout(saveTimers[slot]);
      saveTimers[slot] = setTimeout(() => writeVa(slot, input.value), 450);
    });
  });

  [["va1","input1"],["va2","input2"]].forEach(([slot,id]) => {
    const ref = database.ref(`${sharedBase}/${slot}`);
    vaRefs[slot] = ref;
    ref.on("value", snap => {
      const data = snap.val();
      const text = data && typeof data === "object" ? (data.text || "") : "";
      const deletedAt = data && typeof data === "object" ? data.deletedAt : null;
      setInput(slot, text === "__VA_COPY_CLEAR_SIGNAL__" ? "" : text, true, deletedAt);
    }, err => message("Sinkronisasi " + slot.toUpperCase() + " gagal: " + err.message, true));
  });

  database.ref(".info/connected").on("value", snap => {
    message(snap.val() === true ? "Terhubung ke Firebase dan sinkron." : "Menghubungkan ke Firebase...");
  });
  $("copy1").addEventListener("click", () => copyVa("va1"));
  $("copy2").addEventListener("click", () => copyVa("va2"));
})();