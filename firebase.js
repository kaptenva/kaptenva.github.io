(() => {
  const firebaseConfig = {
    apiKey: "AIzaSyCOoI0-por0PN1T-ZS4AXK-olhYPMqd9eQ",
    authDomain: "kaptenva.firebaseapp.com",
    databaseURL: "https://kaptenva-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "kaptenva",
    storageBucket: "kaptenva.firebasestorage.app",
    messagingSenderId: "312532383405",
    appId: "1:312532383405:web:36cee8afc06572f8487824"
  };

  if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
  window.database = firebase.database();

  window.appMessage = function(id, text, isError=false) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = text;
    el.style.color = isError ? "#b91c1c" : "#64748b";
  };

  window.copyText = async function(content) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(content);
        return true;
      }
    } catch (_) {}
    const temp = document.createElement("textarea");
    temp.value = content;
    temp.style.position = "fixed";
    temp.style.opacity = "0";
    temp.style.left = "-9999px";
    document.body.appendChild(temp);
    temp.focus(); temp.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (_) {}
    temp.remove();
    return ok;
  };
})();