(function () {
  "use strict";

  const API = "https://api.maisontenacious.com";
  const SESSION_KEY = "tenaciousCustomerSession";
  const signInButton = document.getElementById("passkey-signin");
  const registerButton = document.getElementById("passkey-register");
  const authStatus = document.getElementById("auth-status");
  const dashboardStatus = document.getElementById("dashboard-status");

  if (!signInButton || !registerButton) return;

  // Private previews must never initiate a real production passkey ceremony.
  if (window.MAISON_PREVIEW_DEMO === true || location.hostname.endsWith(".tenacious-store.pages.dev")) {
    signInButton.hidden = true;
    registerButton.hidden = true;
    return;
  }

  function status(message, kind) {
    const target = document.getElementById(sessionStorage.getItem(SESSION_KEY) ? "dashboard-status" : "auth-status");
    if (!target) return;
    target.textContent = message;
    target.className = "status" + (kind ? " " + kind : "");
  }

  function decodeBase64Url(value) {
    const normalized = String(value || "").replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
    return Uint8Array.from(atob(padded), character => character.charCodeAt(0));
  }

  function encodeBase64Url(value) {
    return btoa(String.fromCharCode(...new Uint8Array(value)))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/g, "");
  }

  function prepareOptions(options) {
    const prepared = { ...options, challenge: decodeBase64Url(options.challenge) };
    if (options.user) prepared.user = { ...options.user, id: decodeBase64Url(options.user.id) };
    if (options.excludeCredentials) {
      prepared.excludeCredentials = options.excludeCredentials.map(item => ({ ...item, id: decodeBase64Url(item.id) }));
    }
    if (options.allowCredentials) {
      prepared.allowCredentials = options.allowCredentials.map(item => ({ ...item, id: decodeBase64Url(item.id) }));
    }
    return prepared;
  }

  function credentialPayload(credential) {
    const response = credential.response;
    const payload = {
      id: credential.id,
      rawId: encodeBase64Url(credential.rawId),
      type: credential.type,
      clientExtensionResults: credential.getClientExtensionResults(),
      authenticatorAttachment: credential.authenticatorAttachment,
      response: { clientDataJSON: encodeBase64Url(response.clientDataJSON) }
    };
    if (response.attestationObject) {
      payload.response.attestationObject = encodeBase64Url(response.attestationObject);
      payload.response.transports = typeof response.getTransports === "function" ? response.getTransports() : [];
    } else {
      payload.response.authenticatorData = encodeBase64Url(response.authenticatorData);
      payload.response.signature = encodeBase64Url(response.signature);
      payload.response.userHandle = response.userHandle ? encodeBase64Url(response.userHandle) : null;
    }
    return payload;
  }

  async function post(path, body, token) {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    const response = await fetch(API + path, {
      method: "POST",
      headers,
      body: JSON.stringify(body || {}),
      cache: "no-store",
      credentials: "omit"
    });
    let data = {};
    try { data = await response.json(); } catch {}
    if (!response.ok) {
      const error = new Error(data.error || data.message || ("Request failed (HTTP " + response.status + ")."));
      error.status = response.status;
      throw error;
    }
    return data;
  }

  function friendlyError(error) {
    if (error && error.message === "passkey_not_found") {
      return "No passkey was found for this account on this device. Sign in with your email link instead.";
    }
    if (error && error.message === "rate_limited") {
      return "Too many passkey attempts. Please wait a little and try again.";
    }
    if (error && error.message === "challenge_expired_or_invalid") {
      return "That passkey request expired. Please try again.";
    }
    return error && error.message ? error.message : "The passkey request could not be completed.";
  }

  async function serviceAvailable() {
    if (!window.PublicKeyCredential || !navigator.credentials) return false;
    try {
      const response = await fetch(API + "/health", { cache: "no-store", credentials: "omit" });
      if (!response.ok) return false;
      const data = await response.json();
      return data.status === "ok" && data.service === "passkeys";
    } catch {
      return false;
    }
  }

  function browserSupportsPasskeys() {
    return !!window.PublicKeyCredential && !!navigator.credentials &&
      typeof navigator.credentials.get === "function" && typeof navigator.credentials.create === "function";
  }

  function requirePasskeySupport() {
    if (browserSupportsPasskeys()) return true;
    status("Passkeys are not supported in this browser. Open Maison Tenacious in Chrome or another supported browser, or use the email sign-in link.", "error");
    return false;
  }

  signInButton.addEventListener("click", async function () {
    if (!requirePasskeySupport()) return;
    signInButton.disabled = true;
    status("Preparing secure passkey sign-in…");
    try {
      const issued = await post("/customer/passkeys/authenticate/options", {});
      if (!issued.options) throw new Error("The passkey service returned invalid sign-in options.");
      const credential = await navigator.credentials.get({ publicKey: prepareOptions(issued.options) });
      if (!credential) throw new Error("Passkey sign-in was cancelled.");
      status("Verifying your passkey…");
      const verified = await post("/customer/passkeys/authenticate/verify", { response: credentialPayload(credential) });
      if (!verified.token) throw new Error("Passkey verification succeeded without a customer session.");
      sessionStorage.setItem(SESSION_KEY, verified.token);
      location.reload();
    } catch (error) {
      status(friendlyError(error), "error");
      signInButton.disabled = false;
    }
  });

  registerButton.addEventListener("click", async function () {
    if (!requirePasskeySupport()) return;
    const token = sessionStorage.getItem(SESSION_KEY);
    if (!token) {
      status("Please sign in with your email link before adding a passkey.", "error");
      return;
    }
    registerButton.disabled = true;
    status("Preparing passkey registration…");
    try {
      const issued = await post("/customer/passkeys/register/options", {}, token);
      if (!issued.options) throw new Error("The passkey service returned invalid registration options.");
      const credential = await navigator.credentials.create({ publicKey: prepareOptions(issued.options) });
      if (!credential) throw new Error("Passkey registration was cancelled.");
      status("Securing your passkey…");
      await post("/customer/passkeys/register/verify", {
        response: credentialPayload(credential),
        name: "Maison Tenacious passkey"
      }, token);
      status("Your passkey has been registered on this device.", "success");
    } catch (error) {
      if (error.status === 403 && error.message === "recent_authentication_required") {
        status("For security, sign out and sign in again with your email link. Then add your passkey within 10 minutes.", "error");
      } else {
        status(friendlyError(error), "error");
      }
    } finally {
      registerButton.disabled = false;
    }
  });

  // Keep both actions hidden until the browser and first-party service are ready.
  // Email-link sign-in remains available whenever passkeys are unavailable.
  signInButton.hidden = true;
  registerButton.hidden = true;
  serviceAvailable().then(available => {
    if (!available) return;
    signInButton.hidden = false;
    registerButton.hidden = false;
  });
})();