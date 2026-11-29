(function () {
  "use strict";

  const API = "https://tenacious-payments.hildaocran3.workers.dev";
  const SESSION_KEY = "tenaciousCustomerSession";
  const POLL_INTERVAL = 5000;
  const MAX_MESSAGE_LENGTH = 2000;
  const app = document.getElementById("messages-app");
  const signInPrompt = document.getElementById("sign-in-prompt");
  const token = sessionStorage.getItem(SESSION_KEY);
  let customer = null;
  let membersData = {};
  let communityData = {};
  let acceptedFriends = [];
  let activeFriend = null;
  let pollingTimer = null;
  let threadLoading = false;
  let lastThreadFingerprint = "";
  let currentView = "friends";
  let communityJoined = false;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function value(object, keys) {
    for (const key of keys) {
      if (object && object[key] !== undefined && object[key] !== null && object[key] !== "") return object[key];
    }
    return null;
  }

  function asArray(object, keys) {
    for (const key of keys) if (object && Array.isArray(object[key])) return object[key];
    return [];
  }

  function dataOf(body) {
    return body && body.data && typeof body.data === "object" ? body.data : body;
  }

  function setStatus(id, message, kind) {
    const target = document.getElementById(id);
    target.textContent = message || "";
    target.className = "status" + (kind ? " " + kind : "");
  }

  function displayName(person) {
    return String(value(person, ["display_name", "displayName", "name", "full_name"]) || "Member");
  }

  function personId(person) {
    return value(person, ["customer_id", "member_id", "user_id", "id"]);
  }

  function requestId(request) {
    return value(request, ["request_id", "id"]);
  }

  function requestPerson(request, side) {
    const nestedKeys = side === "incoming"
      ? ["sender", "requester", "from", "member", "customer"]
      : ["recipient", "target", "to", "member", "customer"];
    for (const key of nestedKeys) {
      if (request && request[key] && typeof request[key] === "object") return request[key];
    }
    const idKeys = side === "incoming"
      ? ["sender_id", "requester_id", "from_id", "customer_id", "member_id"]
      : ["recipient_id", "target_id", "to_id", "customer_id", "member_id"];
    return {
      id: value(request, idKeys),
      display_name: value(request, ["display_name", "name", "full_name"])
    };
  }

  function collection(keys) {
    return asArray(membersData, keys);
  }

  function emptyState(host, title, description) {
    const state = element("div", "empty");
    state.append(element("strong", "", title), element("span", "", description));
    host.appendChild(state);
  }

  function actionButton(label, action, id, style) {
    const button = element("button", "button " + (style || "secondary"), label);
    button.type = "button";
    button.dataset.action = action;
    if (id !== null && id !== undefined) button.dataset.id = String(id);
    return button;
  }

  function showSignIn(message) {
    stopPolling();
    app.hidden = true;
    signInPrompt.hidden = false;
    document.getElementById("sign-in-message").textContent = message;
  }

  async function api(path, options) {
    const requestOptions = Object.assign({}, options || {});
    requestOptions.headers = Object.assign({}, requestOptions.headers || {}, {
      Authorization: "Bearer " + token
    });
    const response = await fetch(API + path, requestOptions);
    let body;
    try {
      body = await response.json();
    } catch {
      body = {};
    }
    if (!response.ok) {
      const error = new Error(body.error || body.message || "The request could not be completed.");
      error.status = response.status;
      if (response.status === 401) {
        sessionStorage.removeItem(SESSION_KEY);
        showSignIn("Your session has expired. Please sign in again to continue.");
      }
      throw error;
    }
    return dataOf(body);
  }

  function post(path, body) {
    return api(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
  }

  function renderMembers(filter) {
    const host = document.getElementById("member-results");
    host.replaceChildren();
    const excluded = new Set([
      ...acceptedFriends.map(personId),
      ...collection(["outgoing_requests", "outgoing", "pending_outgoing"]).map(item => personId(requestPerson(item, "outgoing"))),
      customer && personId(customer)
    ].filter(id => id !== null && id !== undefined).map(String));
    const query = String(filter || "").trim().toLocaleLowerCase();
    const list = collection(["discoverable_members", "discoverable", "members", "users"])
      .filter(member => {
        const id = personId(member);
        return id !== null && id !== undefined && !excluded.has(String(id)) &&
          displayName(member).toLocaleLowerCase().includes(query);
      });
    if (!list.length) {
      emptyState(host, query ? "No members found" : "No discoverable members yet", query
        ? "Try another display name."
        : "Members who choose to be discoverable will appear here.");
      return;
    }
    list.forEach(member => {
      const row = element("div", "row-card");
      row.appendChild(element("strong", "", displayName(member)));
      const actions = element("div", "actions");
      actions.append(
        actionButton("Send request", "request", personId(member)),
        actionButton("Block", "block-member", personId(member), "danger"),
        actionButton("Report", "report-member", personId(member), "quiet")
      );
      row.appendChild(actions);
      host.appendChild(row);
    });
  }

  function renderRequests(hostId, list, side) {
    const host = document.getElementById(hostId);
    host.replaceChildren();
    if (!list.length) {
      emptyState(host, side === "incoming" ? "No incoming requests" : "No pending requests", side === "incoming"
        ? "Friend requests you receive will appear here."
        : "Friend requests you send will appear here.");
      return;
    }
    list.forEach(request => {
      const person = requestPerson(request, side);
      const row = element("div", "row-card");
      row.appendChild(element("strong", "", displayName(person)));
      const actions = element("div", "actions");
      if (side === "incoming") {
        actions.append(actionButton("Accept", "respond-accept", requestId(request)),
          actionButton("Decline", "respond-decline", requestId(request), "quiet"),
          actionButton("Block", "block-member", personId(person), "danger"),
          actionButton("Report", "report-member", personId(person), "quiet"));
      } else {
        actions.appendChild(element("span", "muted", "Awaiting response"));
      }
      row.appendChild(actions);
      host.appendChild(row);
    });
  }

  function renderFriends() {
    const host = document.getElementById("friends-list");
    host.replaceChildren();
    acceptedFriends = collection(["friends", "accepted_friends", "accepted"]);
    if (!acceptedFriends.length) {
      emptyState(host, "No friends yet", "Accepted friends will appear here. You can message them privately once a request is accepted.");
      return;
    }
    acceptedFriends.forEach(friend => {
      const row = element("div", "row-card");
      row.appendChild(element("strong", "", displayName(friend)));
      const actions = element("div", "actions");
      actions.append(
        actionButton("Message", "open-thread", personId(friend)),
        actionButton("Remove", "remove-friend", personId(friend), "quiet"),
        actionButton("Block", "block-member", personId(friend), "danger"),
        actionButton("Report", "report-member", personId(friend), "quiet")
      );
      row.appendChild(actions);
      host.appendChild(row);
    });
  }

  function renderMembersAndRequests() {
    renderMembers(document.getElementById("member-search").value);
    renderRequests("incoming-requests", collection(["incoming_requests", "incoming", "pending_incoming"]), "incoming");
    renderRequests("outgoing-requests", collection(["outgoing_requests", "outgoing", "pending_outgoing"]), "outgoing");
    renderFriends();
  }

  function timestamp(valueToFormat) {
    if (!valueToFormat) return "";
    const date = new Date(valueToFormat);
    return Number.isNaN(date.getTime()) ? String(valueToFormat) : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
  }

  function currentCustomerId() {
    return personId(customer);
  }

  function messageIsMine(message) {
    const explicit = value(message, ["is_mine", "mine", "sent_by_me"]);
    if (typeof explicit === "boolean") return explicit;
    const sender = value(message, ["sender_id", "author_id", "from_id", "customer_id", "user_id"]);
    return currentCustomerId() !== null && sender !== null && String(sender) === String(currentCustomerId());
  }

  function renderThread(data, keepPosition) {
    const host = document.getElementById("chat-history");
    const wasNearBottom = host.scrollHeight - host.scrollTop - host.clientHeight < 60;
    const priorTop = host.scrollTop;
    const messages = asArray(data, ["messages", "thread", "items"]);
    const fingerprint = JSON.stringify(messages);
    if (fingerprint === lastThreadFingerprint) return;
    lastThreadFingerprint = fingerprint;
    host.replaceChildren();
    if (!messages.length) {
      emptyState(host, "A new conversation", "Send a message to begin your private conversation.");
      return;
    }
    messages.forEach(message => {
      const mine = messageIsMine(message);
      const bubble = element("article", "message " + (mine ? "mine" : "theirs"));
      const sender = mine ? "You" : String(value(message, ["sender_name", "display_name", "author_name"]) || displayName(activeFriend));
      const meta = element("div", "message-meta");
      meta.append(element("span", "", sender), element("time", "", timestamp(value(message, ["created_at", "sent_at", "timestamp", "createdAt"]))));
      bubble.append(meta, element("div", "message-body", value(message, ["body", "message", "content", "text"]) || ""));
      host.appendChild(bubble);
    });
    if (!keepPosition || wasNearBottom) host.scrollTop = host.scrollHeight;
    else host.scrollTop = priorTop;
  }

  async function loadThread(isPolling) {
    if (!activeFriend || threadLoading) return;
    threadLoading = true;
    try {
      const data = await api("/customer/messages/thread?with=" + encodeURIComponent(String(personId(activeFriend))));
      renderThread(data, Boolean(isPolling));
      if (!isPolling) setStatus("chat-status", "", "");
    } catch (error) {
      if (error.status !== 401) setStatus("chat-status", error.message || "The conversation could not be loaded.", "error");
    } finally {
      threadLoading = false;
    }
  }

  function stopPolling() {
    if (pollingTimer !== null) window.clearInterval(pollingTimer);
    pollingTimer = null;
  }

  function closeThread() {
    stopPolling();
    activeFriend = null;
    lastThreadFingerprint = "";
    document.getElementById("chat-section").hidden = true;
    document.getElementById("chat-history").replaceChildren();
    setStatus("chat-status", "");
  }

  async function openThread(id) {
    const friend = acceptedFriends.find(item => String(personId(item)) === String(id));
    if (!friend) {
      setStatus("friends-status", "Private conversations are only available with accepted friends.", "error");
      return;
    }
    stopPolling();
    activeFriend = friend;
    lastThreadFingerprint = "";
    const section = document.getElementById("chat-section");
    section.hidden = false;
    document.getElementById("chat-name").textContent = displayName(friend);
    document.getElementById("chat-history").replaceChildren(element("p", "loading", "Loading conversation…"));
    document.getElementById("message-body").value = "";
    updateMessageCount();
    await loadThread(false);
    if (activeFriend === friend && currentView === "friends") {
      pollingTimer = window.setInterval(() => loadThread(true), POLL_INTERVAL);
    }
    section.scrollIntoView({ behavior: "smooth", block: "nearest" });
    document.getElementById("message-body").focus({ preventScroll: true });
  }

  function updateMessageCount() {
    const length = document.getElementById("message-body").value.length;
    document.getElementById("message-count").textContent = length + " / 2,000";
  }

  function jsonOptions(body) {
    return { "Content-Type": "application/json", body: JSON.stringify(body) };
  }

  async function performAction(button, action) {
    const id = button.dataset.id;
    const originalText = button.textContent;
    button.disabled = true;
    setStatus("friends-status", "");
    try {
      if (action === "request") {
        await post("/customer/messages/friends/request", { target_id: id });
        setStatus("friends-status", "Friend request sent.", "success");
      } else if (action === "respond-accept" || action === "respond-decline") {
        await post("/customer/messages/friends/respond", {
          request_id: id,
          accept: action === "respond-accept"
        });
        setStatus("friends-status", action === "respond-accept" ? "Friend request accepted." : "Friend request declined.", "success");
      } else if (action === "remove-friend") {
        if (!window.confirm("Remove this member from your friends? You will no longer be able to privately message them.")) return;
        if (activeFriend && String(personId(activeFriend)) === String(id)) closeThread();
        await post("/customer/messages/friends/remove", { target_id: id });
        setStatus("friends-status", "Friend removed.", "success");
      } else if (action === "block-member") {
        if (!window.confirm("Block this member? Blocking prevents further contact.")) return;
        if (activeFriend && String(personId(activeFriend)) === String(id)) closeThread();
        await post("/customer/messages/block", { target_id: id });
        setStatus("friends-status", "Member blocked.", "success");
      } else if (action === "report-member") {
        await reportMember(id);
        return;
      } else if (action === "open-thread") {
        await openThread(id);
        return;
      }
      await refreshFriends();
    } catch (error) {
      if (error.status !== 401) setStatus("friends-status", error.message || "That action could not be completed.", "error");
    } finally {
      if (button.isConnected) {
        button.disabled = false;
        button.textContent = originalText;
      }
    }
  }

  async function reportMember(targetId, messageId) {
    const reason = window.prompt("Why are you reporting this member or post?");
    if (!reason || !reason.trim()) return;
    const details = window.prompt("Additional details (optional):") || "";
    const body = { target_id: targetId, reason: reason.trim(), details: details.trim() };
    if (messageId !== null && messageId !== undefined) body.message_id = messageId;
    await post("/customer/messages/report", body);
    setStatus(currentView === "community" ? "community-status" : "friends-status", "Report submitted for review.", "success");
  }

  async function refreshFriends() {
    membersData = await api("/customer/messages");
    if (!membersData || typeof membersData !== "object") throw new Error("The member list response was invalid.");
    renderMembersAndRequests();
  }

  function communityMembership(data) {
    const direct = value(data, ["joined", "is_member", "is_joined", "member"]);
    if (typeof direct === "boolean") return direct;
    if (direct && typeof direct === "object") {
      const state = value(direct, ["joined", "active", "is_member"]);
      if (typeof state === "boolean") return state;
    }
    const membership = value(data, ["membership", "status"]);
    if (typeof membership === "string") return ["joined", "active", "member"].includes(membership.toLowerCase());
    if (membership && typeof membership === "object") return Boolean(value(membership, ["joined", "active", "is_member"]));
    return false;
  }

  function renderCommunity() {
    const host = document.getElementById("community-content");
    host.replaceChildren();
    communityJoined = communityMembership(communityData);
    if (!communityJoined) {
      const invite = element("div", "panel");
      invite.append(element("h3", "", "Join by choice"), element("p", "muted", "Membership is optional. Community posts are visible to participating members, designated moderators can review and moderate posts, and you may leave whenever you wish."));
      const form = element("form", "stack");
      form.id = "join-community-form";
      const consent = element("label", "consent");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.required = true;
      checkbox.name = "consent";
      const text = element("span", "", "I understand the community terms above and explicitly consent to request membership.");
      consent.append(checkbox, text);
      const button = element("button", "button", "Join the community");
      button.type = "submit";
      form.append(consent, button);
      invite.appendChild(form);
      host.appendChild(invite);
      return;
    }

    const toolbar = element("div", "panel-head");
    toolbar.appendChild(element("p", "muted", "You are a participating member. Share respectfully with the community."));
    const leave = element("button", "button danger", "Leave community");
    leave.type = "button";
    leave.dataset.action = "leave-community";
    toolbar.appendChild(leave);
    host.appendChild(toolbar);

    const postForm = document.createElement("form");
    postForm.id = "community-post-form";
    postForm.className = "subsection";
    postForm.appendChild(element("h3", "", "Share with the community"));
    const label = element("label", "field");
    label.htmlFor = "community-post";
    label.appendChild(element("span", "", "Your post"));
    const textarea = document.createElement("textarea");
    textarea.id = "community-post";
    textarea.name = "body";
    textarea.maxLength = MAX_MESSAGE_LENGTH;
    textarea.required = true;
    textarea.placeholder = "Write a community post…";
    label.appendChild(textarea);
    postForm.append(label);
    const count = element("p", "help", "0 / 2,000");
    count.id = "community-post-count";
    postForm.append(count);
    const publish = element("button", "button", "Publish post");
    publish.type = "submit";
    postForm.appendChild(publish);
    host.appendChild(postForm);

    const posts = asArray(communityData, ["posts", "messages", "items"]);
    const postList = element("div", "stack");
    postList.setAttribute("aria-live", "polite");
    if (!posts.length) {
      emptyState(postList, "A quiet beginning", "There are no community posts yet. You can start the conversation.");
    } else {
      posts.forEach(post => {
        const card = element("article", "post-card");
        const meta = element("div", "post-meta");
        meta.append(element("strong", "", displayName({
          display_name: value(post, ["display_name", "author_name", "sender_name", "name"])
        })), element("time", "", timestamp(value(post, ["created_at", "timestamp", "posted_at"]))));
        const content = element("div", "post-content", value(post, ["body", "content", "message", "text"]) || "");
        content.setAttribute("data-no-translate", "");
        card.append(meta, content);
        const authorId = value(post, ["author_id", "customer_id", "user_id", "sender_id"]);
        const postId = value(post, ["message_id", "post_id", "id"]);
        if (authorId !== null && postId !== null) {
          const actions = element("div", "post-actions");
          const report = actionButton("Report post", "report-post", postId, "quiet");
          report.dataset.targetId = String(authorId);
          actions.appendChild(report);
          card.appendChild(actions);
        }
        postList.appendChild(card);
      });
    }
    host.appendChild(element("div", "subsection", ""));
    host.lastElementChild.append(element("h3", "", "Community posts"), postList);
  }

  async function loadCommunity() {
    communityData = await api("/customer/messages/community");
    if (!communityData || typeof communityData !== "object") throw new Error("The community response was invalid.");
    renderCommunity();
  }

  async function loadProfile(data) {
    const profile = value(data, ["profile", "preferences"]) || data;
    const name = value(profile, ["display_name", "displayName"]);
    if (name !== null) document.getElementById("display-name").value = String(name);
    const discoverable = value(profile, ["discoverable", "is_discoverable"]);
    if (typeof discoverable === "boolean") document.getElementById("discoverable").checked = discoverable;
  }

  function switchView(view) {
    currentView = view;
    document.querySelectorAll(".section-nav [role=tab]").forEach(tab => {
      const selected = tab.dataset.view === view;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    document.querySelectorAll(".content > .panel").forEach(panel => {
      panel.hidden = panel.id !== "panel-" + view;
    });
    if (view !== "friends") stopPolling();
    else if (activeFriend && pollingTimer === null) pollingTimer = window.setInterval(() => loadThread(true), POLL_INTERVAL);
  }

  document.querySelectorAll(".section-nav [role=tab]").forEach(tab => {
    tab.addEventListener("click", () => switchView(tab.dataset.view));
    tab.addEventListener("keydown", event => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const tabs = Array.from(document.querySelectorAll(".section-nav [role=tab]"));
      const index = tabs.indexOf(tab);
      const next = tabs[(index + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
      next.focus();
      next.click();
    });
  });

  document.getElementById("member-search-form").addEventListener("submit", event => {
    event.preventDefault();
    renderMembers(document.getElementById("member-search").value);
  });
  document.getElementById("member-search").addEventListener("input", event => renderMembers(event.target.value));
  document.getElementById("panel-friends").addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");
    if (button) performAction(button, button.dataset.action);
  });
  document.getElementById("close-chat").addEventListener("click", closeThread);
  document.getElementById("message-body").addEventListener("input", updateMessageCount);
  document.getElementById("message-form").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const textarea = document.getElementById("message-body");
    const body = textarea.value.trim();
    const button = document.getElementById("send-message");
    if (!activeFriend || !body || body.length > MAX_MESSAGE_LENGTH || button.disabled) return;
    if (!acceptedFriends.some(friend => String(personId(friend)) === String(personId(activeFriend)))) {
      closeThread();
      setStatus("friends-status", "This member is no longer an accepted friend. Private messaging is unavailable.", "error");
      return;
    }
    button.disabled = true;
    setStatus("chat-status", "Sending…");
    try {
      await post("/customer/messages/thread", {
        recipient_id: String(personId(activeFriend)),
        body
      });
      textarea.value = "";
      updateMessageCount();
      setStatus("chat-status", "Message sent.", "success");
      await loadThread(false);
    } catch (error) {
      if (error.status !== 401) setStatus("chat-status", error.message || "Your message could not be sent.", "error");
    } finally {
      button.disabled = false;
      textarea.focus();
    }
  });

  document.getElementById("profile-form").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const button = document.getElementById("save-profile");
    button.disabled = true;
    setStatus("profile-status", "Saving preferences…");
    try {
      const body = {
        display_name: document.getElementById("display-name").value.trim(),
        discoverable: document.getElementById("discoverable").checked
      };
      if (body.display_name.length < 2 || body.display_name.length > 40) throw new Error("Display names must be between 2 and 40 characters.");
      const result = await post("/customer/messages/profile", body);
      await loadProfile(result);
      setStatus("profile-status", "Your preferences have been saved.", "success");
    } catch (error) {
      if (error.status !== 401) setStatus("profile-status", error.message || "Your preferences could not be saved.", "error");
    } finally {
      button.disabled = false;
    }
  });

  document.getElementById("panel-community").addEventListener("click", async event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    if (button.dataset.action === "report-post") {
      button.disabled = true;
      try {
        await reportMember(button.dataset.targetId, button.dataset.id);
      } catch (error) {
        if (error.status !== 401) setStatus("community-status", error.message || "The report could not be submitted.", "error");
      } finally {
        button.disabled = false;
      }
    } else if (button.dataset.action === "leave-community") {
      if (!window.confirm("Leave the @TENACIOUS Community? You will no longer be able to view or publish community posts.")) return;
      button.disabled = true;
      try {
        await post("/customer/messages/community", { action: "leave" });
        communityJoined = false;
        communityData = Object.assign({}, communityData, { joined: false, is_member: false, posts: [] });
        renderCommunity();
        setStatus("community-status", "You have left the community.", "success");
      } catch (error) {
        if (error.status !== 401) setStatus("community-status", error.message || "You could not leave the community.", "error");
        button.disabled = false;
      }
    }
  });

  document.getElementById("panel-community").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.target;
    if (form.id === "join-community-form") {
      const consent = form.elements.consent;
      if (!consent.checked || !form.reportValidity()) return;
      const button = form.querySelector("button[type=submit]");
      button.disabled = true;
      setStatus("community-status", "Submitting your request…");
      try {
        await post("/customer/messages/community", { action: "join", consent: true });
        await loadCommunity();
        setStatus("community-status", "You have joined the community.", "success");
      } catch (error) {
        if (error.status !== 401) setStatus("community-status", error.message || "Your request to join could not be completed.", "error");
        if (button.isConnected) button.disabled = false;
      }
    } else if (form.id === "community-post-form") {
      if (!communityJoined) {
        renderCommunity();
        setStatus("community-status", "Join the community before publishing a post.", "error");
        return;
      }
      const textarea = form.elements.body;
      const body = textarea.value.trim();
      const button = form.querySelector("button[type=submit]");
      if (!body || body.length > MAX_MESSAGE_LENGTH || button.disabled) return;
      button.disabled = true;
      setStatus("community-status", "Publishing…");
      try {
        await post("/customer/messages/community", { action: "post", body });
        await loadCommunity();
        setStatus("community-status", "Your post has been published.", "success");
      } catch (error) {
        if (error.status !== 401) setStatus("community-status", error.message || "Your post could not be published.", "error");
        button.disabled = false;
      }
    }
  });
  document.getElementById("panel-community").addEventListener("input", event => {
    if (event.target.id === "community-post") {
      document.getElementById("community-post-count").textContent = event.target.value.length + " / 2,000";
    }
  });

  window.addEventListener("pagehide", stopPolling);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopPolling();
    else if (currentView === "friends" && activeFriend && pollingTimer === null) {
      loadThread(true);
      pollingTimer = window.setInterval(() => loadThread(true), POLL_INTERVAL);
    }
  });

  async function initialize() {
    if (!token) {
      showSignIn("Please sign in to access your Messages Center.");
      return;
    }
    app.hidden = false;
    signInPrompt.hidden = true;
    try {
      customer = await api("/customer/me");
      customer = value(customer, ["customer"]) || customer;
      if (!customer || typeof customer !== "object") throw new Error("The customer profile response was invalid.");
      const [memberResult, communityResult] = await Promise.all([
        api("/customer/messages"),
        api("/customer/messages/community")
      ]);
      membersData = memberResult;
      communityData = communityResult;
      if (!membersData || typeof membersData !== "object" || !communityData || typeof communityData !== "object") {
        throw new Error("The Messages Center response was invalid.");
      }
      renderMembersAndRequests();
      renderCommunity();
      await loadProfile(membersData);
    } catch (error) {
      if (error.status === 401) return;
      app.hidden = true;
      const notice = element("div", "notice error", error.message || "The Messages Center could not be loaded. Please try again.");
      signInPrompt.hidden = false;
      signInPrompt.querySelector("p").replaceWith(notice);
    }
  }

  if (!token) showSignIn("Please sign in to access your Messages Center.");
  else initialize();
})();
